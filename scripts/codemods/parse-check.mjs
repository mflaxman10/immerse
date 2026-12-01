import ts from 'typescript'
import fs from 'fs'
import { execSync } from 'child_process'

const files = execSync('git status --short', { encoding: 'utf8' }).split('\n')
  .map(l => l.slice(3)).filter(f => f.endsWith('.js'))
let bad = 0
for (const f of files) {
  const text = fs.readFileSync(f, 'utf8')
  const sf = ts.createSourceFile(f, text, ts.ScriptTarget.ES2019, true, ts.ScriptKind.JS)
  // parse diagnostics are in parseDiagnostics on the source file object
  const pds = sf.parseDiagnostics || []
  if (pds.length) {
    bad++
    console.log(f, pds[0].messageText, 'at', sf.getLineAndCharacterOfPosition(pds[0].start).line + 1)
  }
}
console.log('files with parse errors:', bad, '/', files.length)
