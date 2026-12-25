#!/usr/bin/env bash
# Chiron Hei HK and Chiron Sung HK cut to the Chinese characters the interface and the ad screens use: 4.6 MB → about
# 0.2 MB each.
# Run it again after adding Chinese text; a character it missed shows in the system's face (ui.css).
set -euo pipefail
cd "$(dirname "$0")/../.."
python3 - > /tmp/zenith-chars.txt <<'PY'
import glob
files = ['index.html', *(f for e in ('js', 'json', 'css') for f in glob.glob(f'src/**/*.{e}', recursive=True) if '/._' not in f)]
used = {c for f in files for c in open(f, encoding='utf8').read() if ord(c) > 0x7e}
print(''.join(sorted(used)))
PY
uvx --from 'fonttools[woff]' pyftsubset node_modules/@fontsource-variable/chiron-hei-hk/files/chiron-hei-hk-chinese-traditional-wght-normal.woff2 \
  --text-file=/tmp/zenith-chars.txt --flavor=woff2 --layout-features='*' --output-file=public/fonts/zenith-hei.woff2
uvx --from 'fonttools[woff]' python assets-src/fonts/sung.py /tmp/zenith-chars.txt
ls -l public/fonts
