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
# small copies that live inside the page: five sauces side by side, and the topping sheet
def web(i,q):o=io.BytesIO();i.save(o,'WEBP',quality=q,method=6);return b(o.getvalue(),'image/webp')
i=Image.new('RGBA',(1200,240))
for n,s in enumerate(('tomato','alfredo','pesto','bbq','garlic')):i.paste(Image.open(O+f'media/l_{s}_regular.webp').convert('RGBA').resize((240,240),Image.LANCZOS),(n*240,0))
MINI=web(i,58);i=Image.open(O+'media/tops.webp').convert('RGBA');MTOP=web(i.resize((i.width//4,i.height//4),Image.LANCZOS),50);print('inside the page',len(MINI)//1024,'KB pizzas',len(MTOP)//1024,'KB toppings')
Q={k:json.load(open(V+f'render/out/track/{k}.json')) for k in('pan','oven','box') if os.path.exists(V+f'render/out/track/{k}.json')}
js=open(V+'app.js',encoding='utf8').read().replace('/*QUADS*/{}',json.dumps(Q)).replace('/*MENU*/[]',open(V+'art/menu.json',encoding='utf8').read())
# every word on the site has one name, used once, in both languages. A name used twice would quietly put the wrong words on a button
import re,collections
W=js[js.index('const T={'):js.index('\nconst LOC=')];W=re.sub(r'"(?:[^"\\]|\\.)*"','""',W);E,P=(re.findall(r'(?:^|[,{])(\w+):(?=["\[])',re.sub(r'\{[^{}]*\}','{}',x[x.index('{\n')+2:] if '{\n' in x else x),re.M) for x in W.split('\npt:'))
bad=[k for L in(E,P) for k,n in collections.Counter(L).items() if n>1];assert not bad,'names used twice: %s'%bad;assert set(E)==set(P),'only in one language: %s'%(set(E)^set(P))
h=open(V+'page.html',encoding='utf8').read().replace('{{js}}',js)
miss=set(re.findall(r'data-t[ap]?="(\w+)"',h))-set(E);assert not miss,'words missing: %s'%miss;print(len(E),'labels, all unique, in both languages')
for k,v in dict(favs=favs,mini=MINI,minitops=MTOP,f1=b(f(N+'shrikhand-latin-400-normal.woff2'),'font/woff2'),f2=b(f(N+'dm-sans-latin-wght-normal.woff2'),'font/woff2'),logo=b(f(A+'logo.png'),'image/png'),fav=b(f(V+'icon/icon-96.png'),'image/png'),pizza=b(f(V+'art/pizza2.webp'),'image/webp'),brick=b(f(V+'art/brick.webp'),'image/webp')).items():h=h.replace('{{%s}}'%k,v)
assert '{{' not in h.replace('{{}}',''),h[h.index('{{'):][:80]
open(O+'index.html','w',encoding='utf8').write(h);print(len(h)//1024,'KB page;',sum(os.path.getsize(x) for x in glob.glob(O+'media/*'))//1024,'KB media in',len(glob.glob(O+'media/*')),'files')
