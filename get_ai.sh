#!/usr/bin/env bash
# Downloads the AI once. After this, Sunwai never needs the internet.
#   1. llama.cpp, the program that runs the AI (25 MB, MIT licence)
#   2. Qwen3.5 4B, the AI model (2.7 GB, Apache 2.0 licence)
# Both files are checked against their published SHA-256 fingerprints.
set -euo pipefail
cd "$(dirname "$0")" && mkdir -p ai && cd ai
RUNNER=llama-b13628-bin-ubuntu-x64.tar.gz
MODEL=Qwen3.5-4B-Q4_K_M.gguf
get() { [ -f "$2" ] && echo "$3  $2" | sha256sum -c --status && { echo "already here: $2"; return; }
        curl -L --fail --retry 5 -C - -sS -o "$2" "$1"; echo "$3  $2" | sha256sum -c -; }
get "https://github.com/ggml-org/llama.cpp/releases/download/b13628/$RUNNER" "$RUNNER" d68fb2f855c5be352074749205b421c065183efab8853c2e6d629dc96b66d959
get "https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/main/$MODEL" "$MODEL" 00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4
mkdir -p llama && tar -xzf "$RUNNER" -C llama --strip-components=1
echo "AI ready"
