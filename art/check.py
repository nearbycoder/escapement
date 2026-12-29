"""Check site/assets/models.bin + models.json: ranges, normals, wear and class channels, budgets."""
import json, struct, sys, array
d = sys.argv[1] if len(sys.argv) > 1 else 'site/assets'
j = json.load(open(d + '/models.json')); b = open(d + '/models.bin', 'rb').read()
vb = j['vertexBytes']; assert len(b) == vb + j['indexBytes']
ix = array.array('I', b[vb:]); f = array.array('f', b[:vb]); s8 = array.array('b', b[:vb]); u8 = b[:vb]
bad = []; rows = []
for n, m in j['models'].items():
    tri = []
    for lv in (m, m['far']):
        t = 0
        for p in lv['parts']:
            c = p['icount']; t += c // 3
            if c and max(ix[p['ioff']:p['ioff'] + c]) >= lv['vcount']: bad.append((n, 'index'))
        tri.append(t)
        for i in range(lv['vbase'], lv['vbase'] + lv['vcount']):
            x = f[i * 8:i * 8 + 3]
            if not all(-20 < q < 20 for q in x): bad.append((n, 'position', i)); break
            nn = s8[i * 32 + 12:i * 32 + 15]; l = sum(q * q for q in nn) ** .5
            if not 110 < l < 132: bad.append((n, 'normal', i, list(nn))); break
            lane = u8[i * 32 + 22] == 1 and u8[i * 32 + 23] == 255
            u, v = f[i * 8 + 6], f[i * 8 + 7]
            if not lane and (u not in (1, 2, 3, 4, 5, 6, 7, 8) or not -1.001 <= v <= 1.001): bad.append((n, 'class', u, v)); break
    strip = lambda p: {k: [round(q * 20) for q in v] if k == 'pivot' else v for k, v in p.items() if k not in ('ioff', 'icount')} # the far mesh may hinge a hair away
    if [strip(p) for p in m['parts']] != [strip(p) for p in m['far']['parts']]: bad.append((n, 'far parts differ'))
    rows.append((n, *tri, len(m['parts'])))
if '-v' in sys.argv:
    for r in rows: print('%-18s near %6d  far %5d  parts %d' % r)
print('bad:', bad[:12], len(bad)); print('models', len(rows), 'near', sum(r[1] for r in rows), 'far', sum(r[2] for r in rows), 'bytes', len(b))
