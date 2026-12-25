"""Adds the opening film to the approved page. The approved page is read, never written.
Everything added is listed here, so removing the intro means publishing the approved file again."""
import os;ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import json, os, re, shutil, sys
R = ROOT+'/'
D = R + 'intro/dist/'
os.makedirs(D, exist_ok=True)
rd = lambda p: open(p, encoding='utf8').read()
h = rd(R + 'classic-pizza-demo.html')
films = json.load(open(R + 'intro/films.json'))
for k in films: films[k]['size'] = [os.path.getsize(R + f'intro/film/intro-{k}.{e}') for e in ('mp4', 'webm')]; films[k]['calm'] = [os.path.getsize(R + f'intro/film/intro-{k}-calm.{e}') for e in ('mp4', 'webm')]
gate, css, html = rd(R + 'intro/gate.js'), rd(R + 'intro/intro.css'), rd(R + 'intro/intro.html')
js = rd(R + 'intro/intro.js').replace('/*REEL*/', rd(R + 'intro/reel.js')).replace('/*FILMS*/{}', json.dumps(films, separators=(',', ':')))
def put(a, b):
    global h
    assert h.count(a) == 1, (h.count(a), a)
    h = h.replace(a, b)
# the film starts downloading at the very top of the head, before the fonts and pictures that are inside the page
put('</title>', '</title><script>' + gate + '</script>')
put('</style></head><body>', '</style>\n<style>' + css + '</style></head><body>' + html.strip() + '<script>' + js + '</script>')
# two small hooks in the pizza code: tell the film where the pizza is, and hold the first slice until the film hands over
put('goal=.56,drag=null;', 'goal=.56,drag=null;window.cpHero={at:()=>({cx,cy,R}),go(){last=performance.now();kick()}};')
put('function step(now){raf=0;', 'function step(now){raf=0;if(window.cpi)return;')
put('content="A concept website for Classic Pizza, a pizzeria in Marlborough and Milford, Massachusetts. Drag', 'content="A concept website for Classic Pizza, a pizzeria in Marlborough and Milford, Massachusetts, opening with a short film. Drag')
for f in os.listdir(R + 'intro/film'): shutil.copy(R + 'intro/film/' + f, D + f)
open(D + 'index.html', 'w', encoding='utf8').write(h)
print('index', len(h) // 1024, 'KB', [(f, os.path.getsize(D + f) // 1024) for f in sorted(os.listdir(D)) if f != 'index.html'])
