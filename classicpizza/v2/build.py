"""Builds version 2 of the site into site/ (index.html plus media). Never touches the approved page."""
import os;ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import base64,io,json,os,glob,shutil
from PIL import Image
H=ROOT+'/';V=H+'v2/';A=H+'assets/';N=ROOT+'/fonts/';O=V+'site/';os.makedirs(O+'media',exist_ok=True)
b=lambda d,m:'data:%s;base64,%s'%(m,base64.b64encode(d).decode())
f=lambda p:open(p,'rb').read()
def ph(n,w,out):
    i=Image.open(A+n).convert('RGB');i.thumbnail((w,w));i.save(O+'media/'+out,'WEBP',quality=80,method=6)
for n,w in(('p1.jpg',1000),('p2.jpg',820),('p3.jpg',820),('p4.jpg',820),('c.jpg',1000),('e.jpg',820),('a.jpg',720),('b.jpg',720),('d.jpg',720)):
    if not os.path.exists(O+'media/'+n[:-4]+'.webp'):ph(n,w,n[:-4]+'.webp')
FA=[('p1','Classic Pizza’s California pizza in the box'),('p2','Chicken Caesar salad with pita'),('p4','Chicken tenders with curly fries and a side salad'),('p3','Antipasto salad with rolled cold cuts and pita')]
favs=''.join(f'<li><img loading="lazy" src="media/{n}.webp" alt="{t}"><div><b></b><span></span><button>+</button></div></li>' for n,t in FA)
Q={k:json.load(open(V+f'render/out/track/{k}.json')) for k in('pan','oven','box') if os.path.exists(V+f'render/out/track/{k}.json')}
js=open(V+'app.js',encoding='utf8').read().replace('/*QUADS*/{}',json.dumps(Q)).replace('/*MENU*/[]',open(V+'art/menu.json',encoding='utf8').read())
h=open(V+'page.html',encoding='utf8').read().replace('{{js}}',js)
for k,v in dict(favs=favs,f1=b(f(N+'shrikhand-latin-400-normal.woff2'),'font/woff2'),f2=b(f(N+'dm-sans-latin-wght-normal.woff2'),'font/woff2'),logo=b(f(A+'logo.png'),'image/png'),fav=b(f(V+'icon/icon-96.png'),'image/png'),pizza=b(f(V+'art/pizza2.webp'),'image/webp'),brick=b(f(V+'art/brick.webp'),'image/webp')).items():h=h.replace('{{%s}}'%k,v)
assert '{{' not in h.replace('{{}}',''),h[h.index('{{'):][:80]
open(O+'index.html','w',encoding='utf8').write(h);print(len(h)//1024,'KB page;',sum(os.path.getsize(x) for x in glob.glob(O+'media/*'))//1024,'KB media in',len(glob.glob(O+'media/*')),'files')
