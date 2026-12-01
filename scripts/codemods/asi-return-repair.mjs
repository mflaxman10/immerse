import ts from 'typescript'
import fs from 'fs'
import { execSync } from 'child_process'

const files = execSync('git status --short', { encoding: 'utf8' }).split('\n')
  .map(l => l.slice(3)).filter(f => f.endsWith('.js') && f)

let total = 0
for (const f of files) {
  const text = fs.readFileSync(f, 'utf8')
  const sf = ts.createSourceFile(f, text, ts.ScriptTarget.ES2019, true, ts.ScriptKind.JS)
  const edits = []
  function visit(n) {
    if (ts.isReturnStatement(n) && n.expression) {
      const expr = n.expression
      if (ts.isArrowFunction(expr) || ts.isFunctionExpression(expr)) {
        const returnEnd = n.getChildren(sf)[0].getEnd() // end of 'return' keyword... safer: n.getStart + 6
        const rEnd = n.getStart(sf) + 6
        const between = text.slice(rEnd, expr.getStart(sf))
        // hazard: comment containing @param plus a newline before the expression
        if (/@param/.test(between) && /\n/.test(between)) {
          edits.push({ pos: rEnd, text: ' (' })
          edits.push({ pos: expr.getEnd(), text: ')' })
        }
      }
    }
    ts.forEachChild(n, c => visit(c))
  }
  visit(sf)
  if (edits.length) {
    edits.sort((a, b) => b.pos - a.pos)
    let t = text
    for (const e of edits) t = t.slice(0, e.pos) + e.text + t.slice(e.pos)
    fs.writeFileSync(f, t)
    total += edits.length / 2
  }
}
console.log('repaired return sites:', total)
