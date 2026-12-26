"""Takes the pictures of Sunwai for the README, from the public website running on this computer.
Run: python3 tools/make_site.py --out /tmp/site && python3 -m http.server 8010 --bind 127.0.0.1 --directory /tmp/site
     and then, in another window: python3 tools/make_pictures.py            (add names to take only those: tomorrow cheat)"""
import asyncio, io, os, sys
from PIL import Image
from chrome import Page

SITE = os.environ.get("SUNWAI_SITE", "http://127.0.0.1:8010")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pictures")
SHARP = 1.5                                       # 1500 x 1000 on the screen, 2250 x 1500 in the picture
press = lambda what: f"document.querySelector('{what}').click()"
top = lambda what, room=24: f"scrollTo({{top:document.querySelector('{what}').getBoundingClientRect().top+scrollY-{room},behavior:'instant'}})"
heading = lambda text, room=24: f"scrollTo({{top:[...document.querySelectorAll('h2')].find(h=>h.innerText.includes('{text}')).getBoundingClientRect().top+scrollY-{room},behavior:'instant'}})"

# name: (tab, what to do before the picture: code, or seconds to wait)
COURT = {
    "order": ("demo", [press("[data-act=handin]"), "until !!document.querySelector('.run.done')", 1.2, top(".run.done")]),
    "tomorrow": ("tomorrow", []),
    "who_pays": ("tomorrow", [press("[data-act=mark][data-id=IN-19]"), .6, top(".ledger", 60)]),
    "your_eyes": ("tomorrow", [top("#eyes")]),
    "united_states": ("tomorrow", [press("[data-country=us]"), 1.5]),
    "fix_list": ("fix", [heading("to send", 40)]),
    "cheat": ("cheat", []),
    "one_year": ("year", [heading("One judge"), press("[data-act=race]"), 4, press("[data-act=race]"), .3]),
    "tests": ("tests", []),
    "log": ("tomorrow", [press("[data-act=mark][data-id=IN-19]"), .3, press("[data-act=approve]"), .8, "location.hash='log'", 1, press("[data-act=forge]"), .5, "scrollTo(0,0)"]),
}
HALL = {"opening": 0, "page37": 424, "morning": 850}      # where on the scroll of the opening page


async def save(p, name):
    raw = os.path.join(OUT, name + ".png"); await p.shot(raw)
    Image.open(raw).convert("RGB").save(os.path.join(OUT, name + ".jpg"), quality=84, optimize=True, progressive=True); os.remove(raw)
    print(f"{name}.jpg {os.path.getsize(os.path.join(OUT, name + '.jpg')) // 1024} KB", flush=True)


async def main():
    want = sys.argv[1:] or [*HALL, *COURT]
    for name in [n for n in want if n in COURT]:
        async with Page(1500, 1000, SHARP) as p:
            tab, steps = COURT[name]; await p.cmd("Network.setCacheDisabled", cacheDisabled=True)
            await p.go(f"{SITE}/court.html#{tab}"); await p.until("!!document.querySelector('#main h1')", 15); await asyncio.sleep(1)
            for s in steps:
                if isinstance(s, (int, float)): await asyncio.sleep(s)
                elif s.startswith("until "): await p.until(s[6:], 20)
                else: await p.js(s + ";0")
            await asyncio.sleep(.5); await save(p, name)
            if p.log: print("  the page says:", p.log[-3:])
    if set(want) & set(HALL):
        async with Page(1500, 1000, SHARP) as p:
            await p.go(f"{SITE}/?level=3"); await p.until("document.documentElement?.classList.contains('live')", 25)
            for name in [n for n in want if n in HALL]:
                await p.js(f"scrollTo({{top:ScrollTrigger.getAll()[0].start+(ScrollTrigger.getAll()[0].end-ScrollTrigger.getAll()[0].start)*{HALL[name]}/850,behavior:'instant'}});0")
                await asyncio.sleep(3.5); await save(p, name)


if __name__ == "__main__": asyncio.run(main())
