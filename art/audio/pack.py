#!/usr/bin/env python3
"""pack.py <work> <out>: from the encoded sounds, writes what the game loads.

Songs and the launch stay files of their own, fetched when they are needed. The rest is small and wanted at once,
so it goes end to end into sounds.pack: one file, one request. audio.json says what each is and where it starts."""
import json, pathlib, struct, sys


def lean(b):
    """An m4a without the empty room encoders leave between the header and the sound (3 KB in a 6 KB file)."""
    boxes, i = [], 0
    while i < len(b):
        n = struct.unpack(">I", b[i:i + 4])[0]
        boxes.append((b[i + 4:i + 8], b[i:i + n]))
        i += n
    order = [k for k, _ in boxes]
    gap = sum(len(d) for k, d in boxes[:order.index(b"mdat")] if k == b"free")
    if not gap or order.index(b"moov") > order.index(b"mdat"):
        return b
    out = b""
    for k, d in boxes:
        if k == b"free":
            continue
        if k == b"moov":  # the table of chunks counts from the start of the file
            d, at = bytearray(d), d.index(b"stco")
            for j in range(struct.unpack(">I", d[at + 8:at + 12])[0]):
                p = at + 12 + j * 4
                d[p:p + 4] = struct.pack(">I", struct.unpack(">I", d[p:p + 4])[0] - gap)
        out += d
    return out


def main():
    work, out = map(pathlib.Path, sys.argv[1:3])
    out.mkdir(parents=True, exist_ok=True)
    for f in out.iterdir():
        f.unlink()
    pack, sounds = b"", {}
    for name in (l.split()[0] for l in (work / "list.txt").read_text().splitlines()):
        entry, data = json.loads((work / f"{name}.json").read_text()), lean((work / f"{name}.m4a").read_bytes())
        if name.startswith(("bed_", "music_")) or name == "launch":
            (out / f"{name}.m4a").write_bytes(data)
        else:
            entry.pop("file")
            entry.update(pack="sounds.pack", at=len(pack), size=len(data))
            pack += data
        sounds[name] = entry
    (out / "sounds.pack").write_bytes(pack)
    rows = ",\n".join(f"    {json.dumps(k)}: {json.dumps(v)}" for k, v in sounds.items())
    (out / "audio.json").write_text('{\n  "packs": ["sounds.pack"],\n  "sounds": {\n' + rows + "\n  }\n}\n")
    print(f"{len(sounds)} sounds, {sum(f.stat().st_size for f in out.iterdir()) / 1e6:.2f} MB")


main()
