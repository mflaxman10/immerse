import ts from 'typescript'
import fs from 'fs'
import { execSync } from 'child_process'

const files = execSync('git ls-files src', { encoding: 'utf8' }).split('\n').filter(f => f.endsWith('.js'))
let bad = []
for (const f of files) {
  const text = fs.readFileSync(f, 'utf8')
  const sf = ts.createSourceFile(f, text, ts.ScriptTarget.ES2019, true, ts.ScriptKind.JS)
  function visit(n) {
    // signature: bare return (no expr) immediately followed by arrow/function expression statement
    if (ts.isReturnStatement(n) && !n.expression) {
      const parent = n.parent
      if (parent && ts.isBlock(parent)) {
        const idx = parent.statements.indexOf(n)
        const next = parent.statements[idx + 1]
        if (next && ts.isExpressionStatement(next) &&
            (ts.isArrowFunction(next.expression) || ts.isFunctionExpression(next.expression) || ts.isParenthesizedExpression(next.expression))) {
          bad.push(f + ':' + (sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1))
        }
      }
    }
    ts.forEachChild(n, c => visit(c))
  }
  visit(sf)
}
console.log('ASI-broken return sites:', bad.length)
bad.slice(0, 8).forEach(b => console.log(' ', b))
