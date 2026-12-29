// The recorded run that the page opens with. It was made by tests/recording.mjs with this page's own physics, and nothing is rounded:
// played live, the same program gives the same films. Each value is stored as its difference from a straight continuation of the two before it.
const FRAME = 126

const bytes64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0))
const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer())

export function pack(film) {
  const n = film.length / FRAME, out = new Uint8Array(film.length * 2)
  for (let j = 0, k = 0; j < FRAME; j++) for (let i = 0; i < n; i++, k++) {
    const at = d => i < d ? 0 : film[(i - d) * FRAME + j], v = ((at(0) - (i < 2 ? at(1) : 2 * at(1) - at(2))) << 16) >> 16, z = (v << 1) ^ (v >> 31)
    out[k] = z & 255; out[film.length + k] = z >> 8 & 255 // small numbers first, so the second half is nearly all zeros
  }
  return out
}
export function unpack(bytes) {
  const size = bytes.length / 2, n = size / FRAME, film = new Int16Array(size)
  for (let j = 0, k = 0; j < FRAME; j++) for (let i = 0, a = 0, b = 0; i < n; i++, k++) {
    const z = bytes[k] | bytes[size + k] << 8, v = (z >>> 1) ^ -(z & 1), c = film[i * FRAME + j] = v + (i < 2 ? a : 2 * a - b)
    b = a; a = film[i * FRAME + j]
  }
  return film
}
/** rooms as trial() returns them, to one JSON text. */
export async function write(rooms, encode) {
  const films = rooms.map(r => pack(r.film)), join = list => new Blob(list).arrayBuffer(), zip = async list => encode(await through(await join(list), new CompressionStream('gzip')))
  return JSON.stringify({ rooms: rooms.map(({ film, signal, ...r }) => ({ ...r, frames: film.length / FRAME })), film: await zip(films), signal: await zip(rooms.map(r => new Uint8Array(r.signal.buffer))) })
}
export async function read({ rooms, film, signal }) {
  const [f, s] = await Promise.all([film, signal].map(t => through(bytes64(t), new DecompressionStream('gzip'))))
  let a = 0, b = 0
  return rooms.map(({ frames, ...r }) => ({ ...r, film: unpack(f.subarray(a, a += frames * FRAME * 2)), signal: new Float32Array(s.slice(b, b += frames * 16).buffer) }))
}
