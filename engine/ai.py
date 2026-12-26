"""Talks to the AI model that runs on this computer (llama.cpp). Nothing here can reach the internet: it only knows 127.0.0.1."""
import json, os, subprocess, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL = os.path.join(ROOT, "ai", "Qwen3.5-4B-Q4_K_M.gguf")
PORT = int(os.environ.get("SUNWAI_AI_PORT", 8181))
THREADS = int(os.environ.get("SUNWAI_THREADS", 4))
CPUS = os.environ.get("SUNWAI_CPUS")              # e.g. "8-11": keep the AI on these processors, so other work is not slowed
URL = f"http://127.0.0.1:{PORT}"


def running():
    try: return b"ok" in urllib.request.urlopen(URL + "/health", timeout=2).read()
    except OSError: return False


def start(wait=120, context=12288, slots=3):
    """Starts the model at low priority. If memory runs out, the system stops this first and nothing else."""
    if running(): return None
    p = subprocess.Popen((["taskset", "-c", CPUS] if CPUS else []) + ["nice", "-n", os.environ.get("SUNWAI_NICE", "10"), os.path.join(ROOT, "ai", "llama", "llama-server"), "-m", MODEL, "--host", "127.0.0.1", "--port", str(PORT), "-t", str(THREADS), "-c", str(context),
                          "-ub", "256", "-np", str(slots), "-ctxcp", "3", "--no-webui", "--offline", "--cache-ram", "0", "--chat-template-kwargs", '{"enable_thinking": false}'],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, preexec_fn=lambda: open("/proc/self/oom_score_adj", "w").write("1000"))
    for _ in range(wait):
        if running(): return p
        if p.poll() is not None: raise RuntimeError("The AI did not start. Run ./get_ai.sh first.")
        time.sleep(1)
    p.kill(); raise RuntimeError("The AI took too long to start.")


def ask(messages, grammar=None, max_tokens=80, slot=0, patience=300):
    """Temperature 0: the same page always gives the same answer. The grammar makes any other kind of answer impossible.
    Each AI job has its own slot, so its instructions stay in memory and only the new page has to be read."""
    body = dict(messages=messages, temperature=0, seed=1, max_tokens=max_tokens, cache_prompt=True, id_slot=slot)
    if grammar: body["grammar"] = grammar
    r = urllib.request.Request(URL + "/v1/chat/completions", json.dumps(body).encode(), {"Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(r, timeout=patience))["choices"][0]["message"]["content"].strip()
