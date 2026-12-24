import os,sys;ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# python3 src/build.py [output file]. The approved page in this folder is only replaced when no output file is given
OUT=sys.argv[1] if len(sys.argv)>1 else ROOT+'/classic-pizza-demo.html'
import base64,io,json
from PIL import Image
S=ROOT+'/src/';A=ROOT+'/assets/'
b=lambda d,m:'data:%s;base64,%s'%(m,base64.b64encode(d).decode())
f=lambda p:open(p,'rb').read()
def ph(n,w):
    i=Image.open(A+n).convert('RGB');i.thumbnail((w,w));o=io.BytesIO();i.save(o,'WEBP',quality=78);return b(o.getvalue(),'image/webp')
import os
tops=b(f(S+'art/f/tops.webp'),'image/webp');art={k[:-5]:b(f(S+'art/f/'+k),'image/webp') for k in sorted(os.listdir(S+'art/f'))};art['logo']=b(f(A+'logo.png'),'image/png')
FA=[('p1.jpg','Classic Pizza’s California pizza in the box',1200),('p2.jpg','Chicken Caesar salad with pita',900),('p4.jpg','Chicken tenders with curly fries and a side salad',900),('p3.jpg','Antipasto salad with rolled cold cuts and pita',900)]
favs=''.join(f'<li><img src="{ph(n,w)}" alt="{t}"><div><b></b><span></span><button>+</button></div></li>' for n,t,w in FA)
js=open(S+'app.js',encoding='utf8').read().replace('/*ART*/{}',json.dumps(art)).replace('/*MENU*/[]',open(S+'art/menu.json',encoding='utf8').read())
h=open(S+'page.html',encoding='utf8').read().replace('{{js}}',js)
N=ROOT+'/fonts/'
for k,v in dict(tops=tops,favs=favs,f1=b(f(N+'shrikhand-latin-400-normal.woff2'),'font/woff2'),f2=b(f(N+'dm-sans-latin-wght-normal.woff2'),'font/woff2'),logo=b(f(A+'logo.png'),'image/png'),fav=b(f(A+'fav.png'),'image/png'),pizza=b(f(S+'art/pizza2.webp'),'image/webp'),cut=ph('c.jpg',1000),staff=ph('a.jpg',700),room=ph('d.jpg',700),front=ph('e.jpg',800),wall=ph('b.jpg',700),brick=b(f(S+'art/brick.webp'),'image/webp'),plate=ph('p4.jpg',700)).items():h=h.replace('{{%s}}'%k,v)
assert '{{' not in h.replace('{{}}','')or print('left',h[h.index('{{'):][:80])
open(OUT,'w',encoding='utf8').write(h);print(len(h)//1024,'KB')
