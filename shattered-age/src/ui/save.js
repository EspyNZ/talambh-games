// Saves: kept in the browser by themselves, and as a piece of text that can be copied anywhere.
import { packSeen } from '../sim/game.js';
const KEY = 'shattered-age:';
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }, un = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
const pipe = async (u, S) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(S)).arrayBuffer());
export async function encode(g) { g.s.seen = packSeen(g); const raw = new TextEncoder().encode(JSON.stringify(g.s)); return typeof CompressionStream === 'undefined' ? 'SA0.' + b64(raw) : 'SA1.' + b64(await pipe(raw, new CompressionStream('deflate-raw'))); }
export async function decode(code) {
  code = code.replace(/\s+/g, ''); const k = code.slice(0, 4); if (k !== 'SA0.' && k !== 'SA1.') throw new Error('This does not look like a save from this game'); let u; try { u = un(code.slice(4)); if (k === 'SA1.') u = await pipe(u, new DecompressionStream('deflate-raw')); } catch { throw new Error('The text is damaged or cut short'); } const s = JSON.parse(new TextDecoder().decode(u)); if (s.v !== 1 || !Array.isArray(s.ks)) throw new Error('This save is from another version'); return clean(s);
}
// A save can come from anybody, so nothing in it may be markup.
function clean(o) { if (typeof o === 'string') return o.replace(/[<>"]/g, ''); if (Array.isArray(o)) return o.map(clean); if (o && typeof o === 'object') { const r = {}; for (const k in o) if (k !== '__proto__') r[k.replace(/[<>"]/g, '')] = clean(o[k]); return r; } return o; }
export const store = (slot, code, info) => { try { localStorage.setItem(KEY + slot, JSON.stringify({ code, info, at: Date.now() })); return true; } catch { return false; } };
export const fetchSlot = slot => { try { return JSON.parse(localStorage.getItem(KEY + slot)); } catch { return null; } };
export const pref = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(KEY + 'pref:' + k)); localStorage.setItem(KEY + 'pref:' + k, JSON.stringify(v)); } catch { return null; } };
