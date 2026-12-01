import ts from 'typescript'
import fs from 'fs'

const configPath = ts.findConfigFile('.', ts.sys.fileExists, 'tsconfig.json')
const configFile = ts.readConfigFile(configPath, ts.sys.readFile)
const parsed = ts.parseJsonConfigFileContent(configFile.config, ts.sys, '.')
const program = ts.createProgram(parsed.fileNames, parsed.options)

const TARGET = new Set([2339, 7053, 7057])
const fileEdits = new Map()
function addEdit(file, pos, text) {
  if (!fileEdits.has(file)) fileEdits.set(file, [])
  fileEdits.get(file).push({ pos, text })
}

let counts = { diag: 0, edited: 0, skip: 0 }

for (const sf of program.getSourceFiles()) {
  if (!sf.fileName.endsWith('.js') || sf.fileName.includes('node_modules')) continue
  const diags = program.getSemanticDiagnostics(sf).filter(d => TARGET.has(d.code))
  if (!diags.length) continue
  counts.diag += diags.length

  for (const d of diags) {
    const pos = d.start
    // find the property/element access whose object expression contains-or-ends-before pos
    let node = sf
    function find(n) {
      if (pos >= n.getStart(sf) && pos < n.getEnd()) {
        node = n
        ts.forEachChild(n, find)
      }
    }
    ts.forEachChild(sf, find)

    // walk up to property or element access
    let acc = node
    while (acc && !ts.isPropertyAccessExpression(acc) && !ts.isElementAccessExpression(acc)) acc = acc.parent
    if (!acc) { counts.skip++; continue }
    const obj = acc.expression
    if (!obj) { counts.skip++; continue }
    // don't double-wrap if already casted: check text immediately before obj start
    const objStart = obj.getStart(sf)
    const before = sf.text.slice(Math.max(0, objStart - 30), objStart)
    if (before.includes('@type {any}')) { counts.skip++; continue }

    // determine if obj is the leftmost token of its statement (ASI hazard)
    let stmt = acc
    while (stmt.parent && !ts.isStatement(stmt)) stmt = stmt.parent
    let prefix = ''
    if (stmt && ts.isStatement(stmt)) {
      const stmtStart = stmt.getStart(sf)
      if (objStart === stmtStart) prefix = ';'
    }
    addEdit(sf.fileName, objStart, `${prefix}/** @type {any} */(`)
    addEdit(sf.fileName, obj.getEnd(), ')')
    counts.edited++
  }
}

let filesTouched = 0
for (const [file, edits] of fileEdits) {
  // order: closes after opens at same position don't occur; sort desc by pos, opens-after-closes at ties
  edits.sort((a, b) => b.pos - a.pos || (a.text === ')' ? -1 : 1))
  let text = fs.readFileSync(file, 'utf8')
  for (const e of edits) {
    text = text.slice(0, e.pos) + e.text + text.slice(e.pos)
  }
  fs.writeFileSync(file, text)
  filesTouched++
}
console.log('diag:', counts.diag, 'edited:', counts.edited, 'skip:', counts.skip, 'files:', filesTouched)
