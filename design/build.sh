#!/bin/sh
# Redraws the mock-ups: the cars (Python: numpy scipy pillow brotli-capable freetype), then the pages (Playwright's Chromium).
set -e; cd "$(dirname "$0")"; export OMP_NUM_THREADS=1
[ -f fit.npz ] || python3 phototex.py fit
for j in a b,e 2,3 4; do python3 phototex.py $j & done; wait
python3 -c "import json;print('const BOX = '+json.dumps({n:json.load(open('cars-%s.json'%n)) for n in 'ab'})+';')" > boxes.js
node shot-view.js; node shot-sport.js; ls -l final
