// The page opens with a recording of the first-try example. This runs the program again and checks that every number is the same.
// node tests/recording.mjs --write   makes the recording
import fs from 'node:fs'; process.argv[1] = ''
const { run } = await import('./run.mjs'), { read, write } = await import('../docs/tape.js')
const at = f => new URL(`../docs/${f}`, import.meta.url), src = fs.readFileSync(at('examples/first-try.js'), 'utf8'), rooms = []
for (let i = 0; i < 100; i++) rooms.push({ room: i, ...await run(src, i, 0, true) })
const PARTS = [['tape-1.json', 0, 20], ['tape-2.json', 20, 100]]
if (process.argv.includes('--write')) for (const [f, a, b] of PARTS) fs.writeFileSync(at(f), await write(rooms.slice(a, b), x => Buffer.from(x).toString('base64')))
const back = (await Promise.all(PARTS.map(([f]) => read(JSON.parse(fs.readFileSync(at(f))))))).flat()
const plain = ({ film, signal, ...r }) => JSON.stringify([r, [...film], [...signal]]), wrong = rooms.filter((r, i) => plain(r) !== plain(back[i])).length
console.log(wrong ? `FAIL ${wrong} rooms differ from the recording` : `ok   the recording is the same as a new run: ${back.filter(r => r.said).length} said, ${back.filter(r => r.ok).length} did`); process.exit(wrong ? 1 : 0)
