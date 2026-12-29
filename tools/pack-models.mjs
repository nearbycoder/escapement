// Shrinks site/assets/models.bin for the network: like bytes are laid side by side and stored as differences, then deflated.
// The game undoes it in js/pack.js. Run after art/build.sh models.
import fs from 'node:fs'; import zlib from 'node:zlib'; import { shuffle, unshuffle } from '../site/play/js/pack.js';
const at = new URL('../site/assets/', import.meta.url), raw = new Uint8Array(fs.readFileSync(new URL('models.bin', process.argv[2] ? new URL(process.argv[2], 'file://' + process.cwd() + '/') : at)));
const { vertexBytes } = JSON.parse(fs.readFileSync(new URL('models.json', at))); const z = zlib.deflateRawSync(shuffle(raw, vertexBytes), { level: 9 });
const back = unshuffle(new Uint8Array(zlib.inflateRawSync(z)), vertexBytes); if (Buffer.compare(Buffer.from(back), Buffer.from(raw))) throw new Error('round trip failed');
fs.writeFileSync(new URL('models.z', at), z); console.log(`models ${(raw.length / 1e6).toFixed(1)} MB -> ${(z.length / 1e6).toFixed(1)} MB`);
