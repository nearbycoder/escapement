#!/usr/bin/env bash
# Bake only the models named, several at a time, and splice them into models.bin and models.json. A full bake is art/export.sh.
# art/bake-some.sh refinery player ark_1
set -euo pipefail
cd "$(dirname "$0")/.."
[ $# -gt 0 ] || { echo "name some models"; exit 1; }
work=.build/out/some; rm -rf "$work"; mkdir -p "$work"
printf '%s\n' "$@" | xargs -P "${JOBS:-6}" -I{} sh -c 'mkdir -p "$1/$2" && nice .build/out/escapement export "$1/$2" "$2" 2> "$1/$2/log" && echo "$2"' _ "$work" {}
python3 - "$work" "$@" <<'P'
import json, os, sys
work, names = sys.argv[1], sys.argv[2:]; A = 'site/assets/'
def load(j, b): d = json.load(open(j)); return d, open(b, 'rb').read()
old, blob = load(A + 'models.json', A + 'models.bin'); fresh = {}
for n in names:
    d, b = load(f'{work}/{n}/models.json.tmp', f'{work}/{n}/models.bin.tmp'); assert n in d['models'], n; fresh[n] = (d, b)
V, I, out, vc, ic = [], [], {}, 0, 0
for n in list(old['models']) + [n for n in names if n not in old['models']]:
    d, b = fresh.get(n, (old, blob)); m = d['models'][n]; assert len(b) == d['vertexBytes'] + d['indexBytes']
    for l in (m, m['far']):
        V.append(b[l['vbase'] * 32:(l['vbase'] + l['vcount']) * 32]); l['vbase'] = vc; vc += l['vcount']
        for p in l['parts']:
            o = d['vertexBytes'] + p['ioff'] * 4; I.append(b[o:o + p['icount'] * 4]); p['ioff'] = ic; ic += p['icount']
    out[n] = m
v, i = b''.join(V), b''.join(I)
body = ',\n'.join(f'  "{n}":' + json.dumps(m, separators=(',', ':')) for n, m in out.items())
open(A + '.models.bin.tmp', 'wb').write(v + i); open(A + '.models.json.tmp', 'w').write('{"vertexBytes":%d,"indexBytes":%d,"models":{\n%s\n}}\n' % (len(v), len(i), body))
for f in ('models.bin', 'models.json'): os.chmod(A + f'.{f}.tmp', 0o644); os.replace(A + f'.{f}.tmp', A + f)
print(len(fresh), 'models baked,', len(out), 'in all,', ic // 3, 'triangles')
P
node tools/pack-models.mjs
