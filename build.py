#!/usr/bin/env python3
"""Joins src/ into the single file players open: index.html. Run: python3 build.py"""
import glob, os, subprocess, sys, tempfile
here = os.path.dirname(os.path.abspath(__file__))
rd = lambda p: open(os.path.join(here, 'src', p), encoding='utf-8').read()
parts = sorted(glob.glob(os.path.join(here, 'src', '*.js')))
js = "{\n'use strict';\n" + ''.join(f'/* @@ {os.path.basename(p)} */\n' + open(p, encoding='utf-8').read() for p in parts) + '}\n'
with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as f:
    f.write(js)
try:
    r = subprocess.run(['node', '--check', f.name], capture_output=True, text=True)
    if r.returncode:
        sys.exit(r.stderr[:1500])
except FileNotFoundError:
    pass  # node is optional; it only checks syntax
finally:
    os.unlink(f.name)
css = rd('style.css') + ''.join(open(p, encoding='utf-8').read() for p in sorted(glob.glob(os.path.join(here, 'src', '*.css'))) if not p.endswith('style.css'))
html = rd('head.html') + '<style>\n' + css + '</style>\n</head>\n<body>\n' + rd('body.html') + '<script>\n' + js + '</script>\n</body>\n</html>\n'
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, 'index.html')
open(out, 'w', encoding='utf-8').write(html)
print(f'{out}: {len(html):,} bytes from {len(parts)} modules')
