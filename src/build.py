"""Build the single-file Implementation Planner into ../index.html.

Run from anywhere:  python3 src/build.py
Inlines style.css, vendor/exceljs.min.js, templates.js, core.js and app.js into shell.html,
so the published page works with no other files (and can also be saved and opened offline).
"""
import pathlib
d = pathlib.Path(__file__).parent
s = (d / 'shell.html').read_text(encoding='utf-8')
def js(p): return p.read_text(encoding='utf-8').replace('</script', '<\\/script')
s = s.replace('/*CSS*/', (d / 'style.css').read_text(encoding='utf-8'), 1)
s = s.replace('/*EXCELJS*/', js(d / 'vendor' / 'exceljs.min.js'), 1)
s = s.replace('/*TEMPLATES*/', js(d / 'templates.js'), 1)
s = s.replace('/*CORE*/', js(d / 'core.js'), 1)
s = s.replace('/*APP*/', js(d / 'app.js'), 1)
out = d.parent / 'index.html'
out.write_text(s, encoding='utf-8')
print('built', out, len(s), 'characters')
