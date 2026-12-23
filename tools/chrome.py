"""Drives a separate Chrome with its own empty profile, in the background. Only used to make pictures of our own pages."""
import asyncio, base64, json, os, subprocess, tempfile, time, urllib.request, websockets
HERE=os.path.join(tempfile.gettempdir(),"sunwai-chrome"); PORT=9378
def up():
    try: return json.load(urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json/version",timeout=2))
    except Exception: return None
def start():
    if up(): return
    subprocess.Popen(["google-chrome","--headless=new",f"--user-data-dir={HERE}/prof",f"--remote-debugging-port={PORT}","--no-first-run","--enable-gpu","--ignore-gpu-blocklist","--use-angle=vulkan","--enable-features=Vulkan","--hide-scrollbars","--allow-file-access-from-files","--disable-background-timer-throttling","about:blank"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,start_new_session=True)
    for _ in range(40):
        if up(): return
        time.sleep(.25)
    raise SystemExit("no chrome")
class Page:
    def __init__(s,w=1440,h=900,dpr=1,mobile=False): s.size=(w,h,dpr,mobile); s.n=0; s.log=[]
    async def __aenter__(s):
        start(); r=urllib.request.Request(f"http://127.0.0.1:{PORT}/json/new?about:blank",method="PUT"); s.t=json.load(urllib.request.urlopen(r))
        s.ws=await websockets.connect(s.t["webSocketDebuggerUrl"],max_size=None); s.wait={}; s.job=asyncio.create_task(s.read())
        w,h,d,m=s.size
        for c,p in (("Page.enable",{}),("Runtime.enable",{}),("Log.enable",{}),("Network.enable",{}),("Emulation.setDeviceMetricsOverride",dict(width=w,height=h,deviceScaleFactor=d,mobile=m))): await s.cmd(c,**p)
        return s
    async def __aexit__(s,*a):
        s.job.cancel(); await s.ws.close(); urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json/close/{s.t['id']}")
    async def read(s):
        async for m in s.ws:
            m=json.loads(m)
            if "id" in m: s.wait.pop(m["id"]).set_result(m)
            elif m["method"]=="Runtime.consoleAPICalled": s.log.append(m["params"]["type"]+": "+" ".join(str(a.get("value",a.get("description",""))) for a in m["params"]["args"])[:600])
            elif m["method"]=="Runtime.exceptionThrown": e=m["params"]["exceptionDetails"]; s.log.append("EXCEPTION: "+(e.get("exception",{}).get("description") or e["text"])[:900])
            elif m["method"]=="Log.entryAdded": s.log.append("LOG "+m["params"]["entry"]["text"][:300]+" "+m["params"]["entry"].get("url",""))
    async def cmd(s,c,**p):
        s.n+=1; f=asyncio.get_event_loop().create_future(); s.wait[s.n]=f; await s.ws.send(json.dumps(dict(id=s.n,method=c,params=p))); r=await f
        if "error" in r: raise RuntimeError(r["error"])
        return r["result"]
    async def go(s,url): await s.cmd("Page.navigate",url=url)
    async def js(s,code):
        r=await s.cmd("Runtime.evaluate",expression=code,awaitPromise=True,returnByValue=True)
        if "exceptionDetails" in r: raise RuntimeError(r["exceptionDetails"].get("exception",{}).get("description","js error"))
        return r["result"].get("value")
    async def until(s,code,t=40):
        a=time.time()
        while time.time()-a<t:
            if await s.js(code): return True
            await asyncio.sleep(.15)
        print("\n".join(s.log[-12:])); raise SystemExit("timed out waiting for "+code)
    async def shot(s,path,clip=None):
        r=await s.cmd("Page.captureScreenshot",format="jpeg" if path.endswith("jpg") else "png",**({"quality":88} if path.endswith("jpg") else {})); open(path,"wb").write(base64.b64decode(r["data"]))
