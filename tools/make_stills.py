"""Takes the five still pictures of the opening page, for computers that cannot show 3D.
Run: python3 engine/server.py 8000     and then, in another window: python3 tools/make_stills.py"""
import asyncio, base64, io, os
from PIL import Image
from chrome import Page

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web", "hall", "stills")


async def main():
    os.makedirs(OUT, exist_ok=True); size = 0
    for tail, w, h in (("", 1600, 1000), ("p", 780, 1500)):
        async with Page(w, h) as p:
            await p.go("http://127.0.0.1:8000/?level=3"); await p.until("document.documentElement?.classList.contains('live')")
            for n, t in enumerate((0, 178, 424, 632, 850), 1):
                d = await p.js(f"(()=>{{ScrollTrigger.getAll()[0].animation.progress({t}/850);for(let i=0;i<3;i++)hall.frame(2);return document.getElementById('hall').toDataURL('image/png')}})()")
                f = os.path.join(OUT, f"{n}{tail}.webp"); Image.open(io.BytesIO(base64.b64decode(d.split(",")[1]))).convert("RGB").save(f, "WEBP", quality=74, method=6); size += os.path.getsize(f)
    print("10 pictures,", size // 1024, "KB")


if __name__ == "__main__": asyncio.run(main())
