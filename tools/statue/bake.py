"""Turns justice.glsl (the statue in maths) into web/hall/justice.bin (the statue as a mesh).
The graphics chip measures the solid, numpy wraps a surface round it, and the file is packed small.
Run: python3 tools/statue/bake.py     needs Chrome, a graphics chip and numpy. Takes about 20 seconds."""
import asyncio, base64, gzip, json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "..", "..", "web", "hall")
#        name    part  low corner            size (m)            step
PARTS = [("body", 0, (-.52, -.012, -.27), (.93, 1.60, .62), .0068), ("head", 1, (-.115, 1.40, -.135), (.23, .385, .27), .00225)]


def wrap(v, lo, step):
    """Surface nets: one corner in every small cube the surface cuts, four corners round every edge it crosses."""
    s = v < 0; nz, ny, nx = v.shape
    total = np.zeros((nz - 1, ny - 1, nx - 1, 3), np.float32); hits = np.zeros((nz - 1, ny - 1, nx - 1), np.float32)
    cut = lambda sl: v[sl]
    for axis in range(3):                                   # 0 = z, 1 = y, 2 = x
        a = [slice(None)] * 3; b = [slice(None)] * 3; a[axis] = slice(0, -1); b[axis] = slice(1, None)
        va, vb = v[tuple(a)], v[tuple(b)]; x = (va < 0) != (vb < 0); t = np.where(x, va / np.where(x, va - vb, 1), 0)
        o = [i for i in range(3) if i != axis]
        for i in (0, 1):
            for j in (0, 1):
                k = [slice(None)] * 3; k[o[0]] = slice(i, v.shape[o[0]] - 1 + i); k[o[1]] = slice(j, v.shape[o[1]] - 1 + j)
                xx, tt = x[tuple(k)], t[tuple(k)]; hits += xx
                p = [None] * 3; p[axis] = tt; p[o[0]] = i * xx; p[o[1]] = j * xx
                for c in range(3): total[..., 2 - c] += p[c]
    on = hits > 0; num = np.full(on.shape, -1, np.int64); num[on] = np.arange(on.sum())
    zi, yi, xi = np.nonzero(on); pos = (np.stack([xi, yi, zi], 1) + total[on] / hits[on][:, None]) * step + np.array(lo)
    quads = []
    for axis in range(3):
        a = [slice(None)] * 3; b = [slice(None)] * 3; a[axis] = slice(0, -1); b[axis] = slice(1, None)
        x = s[tuple(a)] != s[tuple(b)]; o = [i for i in range(3) if i != axis]
        inner = [slice(None)] * 3; inner[o[0]] = slice(1, -1); inner[o[1]] = slice(1, -1); at = np.argwhere(x[tuple(inner)]); at[:, o[0]] += 1; at[:, o[1]] += 1
        def cell(i, j): c = at.copy(); c[:, o[0]] -= i; c[:, o[1]] -= j; return num[c[:, 0], c[:, 1], c[:, 2]]
        q = np.stack([cell(1, 1), cell(0, 1), cell(0, 0), cell(1, 0)], 1); inside = s[at[:, 0], at[:, 1], at[:, 2]]
        flip = inside if axis != 1 else ~inside
        q[flip] = q[flip][:, ::-1]; quads.append(q)
    return pos.astype(np.float32), np.concatenate(quads)


def varint(a):
    a = np.where(a < 0, -2 * a - 1, 2 * a).astype(np.uint64); out = bytearray()
    for v in a.tolist():
        while v > 127: out.append(v & 127 | 128); v >>= 7
        out.append(v)
    return bytes(out)


async def main():
    sys.path.insert(0, os.path.join(HERE, "..")); from chrome import Page
    info, blob = {"parts": []}, b""
    async with Page(300, 200) as p:
        await p.go("file://" + os.path.join(HERE, "sculpt.html")); await p.until("typeof girth==='function'")
        for name, part, lo, size, step in PARTS:
            nx, ny, nz = (int(round(s / step)) + 1 for s in size); nz += -nz % 4; rows = []
            for z in range(0, nz, 4): rows.append(np.frombuffer(base64.b64decode(await p.js(f"slices({part},{list(lo)},{step},{nx},{ny},{z})")), np.float32).reshape(ny, nx, 4))
            v = np.concatenate([np.moveaxis(r, 2, 0) for r in rows]); pos, quads = wrap(v, lo, step)
            src = np.concatenate([pos, np.full((len(pos), 1), step * .45, np.float32)], 1).astype(np.float32)
            a, b = await p.js(f"finish({part},'{base64.b64encode(src.tobytes()).decode()}',{len(pos)})")
            pos = np.frombuffer(base64.b64decode(a), np.float32).reshape(-1, 4)[:, :3]; nor = np.frombuffer(base64.b64decode(b), np.float32).reshape(-1, 4)
            f = quads[:, [0, 1, 2]]; face = np.cross(pos[f[:, 1]] - pos[f[:, 0]], pos[f[:, 2]] - pos[f[:, 0]]); right = (np.einsum("ij,ij->i", face, nor[f[:, 0], :3]) > 0).mean()
            if right < .5: quads = quads[:, ::-1]
            order = np.argsort(quads.min(1), kind="stable"); quads = quads[order]
            use = np.full(len(pos), -1); flat = quads.ravel(); _, first = np.unique(flat, return_index=True); seq = flat[np.sort(first)]; use[seq] = np.arange(len(seq)); quads = use[quads]; pos, nor = pos[seq], nor[seq]
            low, high = pos.min(0), pos.max(0); q = np.round((pos - low) / (high - low) * 65535).astype(np.int64); d = np.diff(q, axis=0, prepend=0)
            n8 = np.clip(np.round(nor[:, :3] * 127), -127, 127).astype(np.int8); ao = np.clip(np.round(nor[:, 3] * 255), 0, 255).astype(np.uint8)
            i = np.concatenate([np.diff(quads[:, :1], axis=0, prepend=0), quads[:, 1:] - quads[:, :1]], 1)
            packs = [varint(d[:, c]) for c in range(3)] + [n8[:, c].tobytes() for c in range(3)] + [ao.tobytes()] + [varint(i[:, c]) for c in range(4)]
            info["parts"].append(dict(name=name, corners=len(pos), quads=len(quads), low=low.tolist(), high=high.tolist(), packs=[len(x) for x in packs])); blob += b"".join(packs)
            print(name, "corners", len(pos), "quads", len(quads), "facing out", round(float(right), 3))
        info["girth"] = dict(angles=128, levels=6, low=-.21, high=.25, r=[round(v, 4) for v in await p.js("girth(128,6,-.21,.25)")])
    head = json.dumps(info, separators=(",", ":")).encode(); head += b" " * (-len(head) % 4)
    raw = len(head).to_bytes(4, "little") + head + blob; os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "justice.bin"), "wb") as f: f.write(gzip.compress(raw, 9, mtime=0))
    print("raw", len(raw) // 1024, "KB, packed", os.path.getsize(os.path.join(OUT, "justice.bin")) // 1024, "KB"); g = info["girth"]["r"]; print("girth", min(g), max(g))


if __name__ == "__main__": asyncio.run(main())
