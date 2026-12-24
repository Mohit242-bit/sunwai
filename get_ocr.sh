#!/bin/sh
# Puts the scan reader (Tesseract, English and Hindi) inside the project, without a password. About 6 MB, from Ubuntu's archive.
# On another system, install "tesseract-ocr" with the eng and hin languages the usual way instead.
set -e
cd "$(dirname "$0")"
tmp=$(mktemp -d)
( cd "$tmp" && apt-get download tesseract-ocr libtesseract5 liblept5 tesseract-ocr-eng tesseract-ocr-hin )
mkdir -p ai/ocr
for f in "$tmp"/*.deb; do dpkg -x "$f" ai/ocr; done
rm -r "$tmp"
echo "Scan reader ready."
