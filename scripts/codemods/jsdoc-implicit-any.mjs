import ts from 'typescript'
import fs from 'fs'

const configPath = ts.findConfigFile('.', ts.sys.fileExists, 'tsconfig.json')
const configFile = ts.readConfigFile(configPath, ts.sys.readFile)
const parsed = ts.parseJsonConfigFileContent(configFile.config, ts.sys, '.')
const program = ts.createProgram(parsed.fileNames, parsed.options)
const checker = program.getTypeChecker()

const TARGET = new Set([7006, 7031, 7005, 7034])
const fileEdits = new Map() // file -> [{pos, text, priority}]

function addEdit(file, pos, text) {
  if (!fileEdits.has(file)) fileEdits.set(file, [])
  fileEdits.get(file).push({ pos, text })
}

// group diagnostics by file then by owning function
let counts = { diag: 0, edited: 0, skippedJsdoc: 0, skippedOrphan: 0 }

for (const sf of program.getSourceFiles()) {
  if (!sf.fileName.endsWith('.js')) continue
  if (sf.fileName.includes('node_modules')) continue
  const diags = program.getSemanticDiagnostics(sf).filter(d => TARGET.has(d.code))
  if (!diags.length) continue
  counts.diag += diags.length

  // group param diags by owner function
  const byOwner = new Map() // node -> {params: Map index->name-or-paramN, pos}
  const varDiags = []

  for (const d of diags) {
    const pos = d.start
    // find node at pos
    let node = sf
    function find(n) {
      if (pos >= n.getStart(sf) && pos < n.getEnd()) {
        node = n
        ts.forEachChild(n, find)
      }
    }
    ts.forEachChild(sf, find)

    if (d.code === 7006 || d.code === 7031) {
      // walk up to find the parameter node
      let p = node
      while (p && !ts.isParameter(p)) p = p.parent
      if (!p) { counts.skippedOrphan++; continue }
      const owner = p.parent // the function
      if (!owner || (!ts.isFunctionLike(owner))) { counts.skippedOrphan++; continue }
      const idx = owner.parameters.indexOf(p)
      let name
      if (p.name && ts.isIdentifier(p.name)) name = p.name.text
      else name = 'param' + idx
      if (!byOwner.has(owner)) byOwner.set(owner, new Map())
      byOwner.get(owner).set(idx, name)
    } else {
      // 7005/7034: variable implicitly any — find the variable statement/declaration
      varDiags.push({ d, node })
    }
  }

  // emit jsdoc for each owner function
  for (const [owner, params] of byOwner) {
    // check for existing jsdoc
    const start = owner.getStart(sf)
    const fullStart = owner.getFullStart()
    const prefix = sf.text.slice(fullStart, start)
    if (/\/\*\*[\s\S]*?\*\/\s*$/.test(prefix)) { counts.skippedJsdoc++; continue }

    const lines = []
    const entries = [...params.entries()].sort((a,b) => a[0]-b[0])
    const tags = entries.map(([, name]) => `@param {any} ${name}`).join(' ')
    lines.push(`/** ${tags} */ `)

    // decide insertion point
    // case 1: arrow function in expression position (parent is a call arg, etc) — inline before arrow
    // case 2: arrow is initializer of variable declaration — insert before the statement
    // case 3: function declaration/method — before its start
    let insertPos = start
    let inline = entries.length === 1

    if (ts.isArrowFunction(owner)) {
      const par = owner.parent
      if (ts.isVariableDeclaration(par) && par.initializer === owner) {
        // insert before the enclosing statement
        let stmt = par
        while (stmt.parent && !ts.isStatement(stmt.parent) && !ts.isSourceFile(stmt.parent)) stmt = stmt.parent
        if (stmt.parent && (ts.isStatement(stmt) || ts.isSourceFile(stmt.parent))) {
          // if the declaration list has multiple declarators, fall back to inline
          const declList = par.parent
          if (declList && ts.isVariableDeclarationList(declList) && declList.declarations.length > 1) {
            insertPos = start // inline before arrow
          } else {
            insertPos = (ts.isStatement(stmt) ? stmt : par).getStart(sf)
            inline = false
          }
        }
      }
      // else: inline before arrow (validated works in call args)
    } else if (ts.isFunctionDeclaration(owner) || ts.isMethodDeclaration(owner) || ts.isFunctionExpression(owner) || ts.isConstructorDeclaration(owner) || ts.isGetAccessorDeclaration(owner) || ts.isSetAccessorDeclaration(owner)) {
      insertPos = start
      inline = entries.length === 1
      // for function expressions in expressions, inline is fine too
    }

    // paren-wrap is only valid for arrow functions in expression position;
    // declarations/methods/expressions get the doc-before form instead
    const parenWrap = inline && ts.isArrowFunction(owner) && insertPos === start
    if (parenWrap) {
      addEdit(sf.fileName, insertPos, `(/** ${tags} */ `)
      addEdit(sf.fileName, owner.getEnd(), `)`)
    } else {
      addEdit(sf.fileName, insertPos, `/** ${tags} */\n`)
    }
    counts.edited += params.size
  }

  // variable implicit any: insert jsdoc type before statement
  const varDone = new Set()
  for (const { d, node } of varDiags) {
    let v = node
    while (v && !ts.isVariableDeclaration(v)) v = v.parent
    if (!v) { counts.skippedOrphan++; continue }
    const key = v.getStart(sf)
    if (varDone.has(key)) continue
    varDone.add(key)
    const declList = v.parent
    if (declList && ts.isVariableDeclarationList(declList) && declList.declarations.length === 1) {
      let stmt = declList.parent
      if (stmt && ts.isVariableStatement(stmt)) {
        addEdit(sf.fileName, stmt.getStart(sf), '/** @type {any} */\n')
        counts.edited++
        continue
      }
    }
    // fallback: inline before the declaration name — not valid jsdoc position; skip
    counts.skippedOrphan++
  }
}

// apply edits per file, end-to-start
let filesTouched = 0
for (const [file, edits] of fileEdits) {
  edits.sort((a, b) => b.pos - a.pos)
  let text = fs.readFileSync(file, 'utf8')
  // dedupe only identical open-insertions at the same pos; close-parens must
  // survive duplication because nested arrows can end at the same position
  const seen = new Set()
  for (const e of edits) {
    const k = e.pos + '|' + e.text
    if (seen.has(k) && e.text !== ')') continue
    seen.add(k)
    text = text.slice(0, e.pos) + e.text + text.slice(e.pos)
  }
  fs.writeFileSync(file, text)
  filesTouched++
}
console.log('diags:', counts.diag, 'edited:', counts.edited, 'skippedJsdoc:', counts.skippedJsdoc, 'orphan:', counts.skippedOrphan, 'files:', filesTouched)
