"""Version 2 with the finished film in front: reads v2/site, writes v2/dist. The film code in intro/ is shared with the approved page."""
import os;ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import json,os,shutil
R=ROOT+'/';S=R+'v2/site/';D=R+'v2/dist/';rd=lambda p:open(p,encoding='utf8').read()
shutil.copytree(S,D,dirs_exist_ok=True)
for f in os.listdir(R+'intro/film'):
    if f!='index.html':shutil.copy2(R+'intro/film/'+f,D+f)
h=rd(S+'index.html');I=R+'intro/';films=json.load(open(I+'films.json'))
for k in films:films[k]['size']=[os.path.getsize(D+f'intro-{k}.{e}') for e in('mp4','webm')]
gate,css,html=rd(I+'gate.js'),rd(I+'intro.css'),rd(I+'intro.html');js=rd(I+'intro.js').replace('/*FILMS*/{}',json.dumps(films,separators=(',',':')))
def put(a,b):
    global h
    assert h.count(a)==1,(h.count(a),a);h=h.replace(a,b)
# the download starts at the very top of the head, before the fonts and pictures that are inside the page
put('<link rel="artifact-thumbnail" href="share.jpg">','<link rel="artifact-thumbnail" href="share.jpg"><script>'+gate+'</script>')
put('</style></head><body>','</style>\n<style>'+css+'</style></head><body>'+html.strip()+'<script>'+js+'</script>')
put('goal=.56,drag=null;','goal=.56,drag=null;window.cpHero={at:()=>({cx,cy,R}),go(){last=performance.now();kick()}};')
put('function step(now){raf=0;','function step(now){raf=0;if(window.cpi)return;')
put('content="A concept website for Classic Pizza, a pizzeria in Marlborough and Milford, Massachusetts. Drag','content="A concept website for Classic Pizza, a pizzeria in Marlborough and Milford, Massachusetts, opening with a short film. Drag')
open(D+'index.html','w',encoding='utf8').write(h);n=sum(len(f) for _,_,f in os.walk(D));print('dist',n,'files',sum(os.path.getsize(os.path.join(a,x)) for a,_,f in os.walk(D) for x in f)//1024,'KB')
