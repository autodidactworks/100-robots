// the example programs have to keep their scores: [file, mode, did it, said done]
import { execFile } from 'node:child_process'
const E = [['known-good', 'calm', 100, 100], ['first-try', '', 29, 100], ['second-try', '', 91, 93], ['careful', '', 95, 95]]
const at = p => new URL(p, import.meta.url).pathname
const out = await Promise.all(E.map(([n, mode, ok, said]) => new Promise(r => execFile('node', [at('run.mjs'), at(`../docs/examples/${n}.js`), '0', mode], (e, s) => {
  const good = s.includes(`ok ${ok} said ${said} `); console.log(good ? 'ok  ' : 'FAIL', n, s.split('\n')[0] || e?.message); r(good) }))))
process.exit(out.every(Boolean) ? 0 : 1)
