"use strict";{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";"),usd=n=>"$"+n.toFixed(2);
const M=/*MENU*/[];
// Topping price is an estimate: the difference between Pepperoni and Cheese on Milford's menu.
const TOP_PRICE=[1.5,2];
const T={en:{
n1:"Build a pizza",n2:"Menu",n3:"Track",n4:"Locations",bag:"Bag",h1:"Pull up a slice.",hp:"Greek-style pizza, made from scratch in Marlborough since 1995. Now on Main Street in Milford, too.",c1:"Start an order",c2:"Build your own",
grab:"Pull the slice. Press Enter or use the arrow keys.",hint:"Drag the slice",proof:"4.5 out of 5 on Tripadvisor",nOpen:"Open",nClosed:"Closed",until:"until {0}",opens:"Opens {0}",fh:"Start with a favorite.",up:"Goes well with that",ghost:"Since 1995",won:"That one’s yours.",where:"Order type",loc:"Location",modeL:"Pickup or delivery",pickup:"Pickup",delivery:"Delivery",
open:"Open now until {0}",closed:"Closed now. Opens {0}",today:"today at {0}",tom:"tomorrow at {0}",
bh:"Your pizza, your way.",bp:"Start with our dough and work down the line. Put a topping on the whole pie or just your half.",s1:"Size",s2:"Sauce",s3:"Cheese",s4:"Toppings",
small:"Small",large:"Large",tomato:"Tomato",alfredo:"Alfredo",pesto:"Pesto",bbq:"BBQ",garlic:"Olive oil & garlic",light:"Light",regular:"Regular",extra:"Extra",
topfine:"Topping prices are estimates for this concept: $1.50 on a small, $2.00 on a large. Extra cheese counts as one topping.",addbag:"Add to bag",left:"left half",right:"right half",whole:"whole pizza",cheeseonly:"Just cheese. A classic.",
mh:"The whole menu.",mp:"Every dish is made to order. Prices are for the location you picked.",cats:"Menu categories",search:"Search the menu",none:"Nothing matches “{0}” at this location.",from:"from {0}",all:"Show all {0}",choose:"Choose a size",note:"Anything we should know?",noteP:"Well done, no onions, sauce on the side",
brh:"Tem sabor de casa.",brp:"Catupiry on the pizza, pastel from the fryer and an ice-cold Guaraná. The Brazilian side of our menu, for anyone who grew up on it or is about to.",brb:"See all Brazilian dishes",
dh:"Order direct. Pay less.",dp:"Same kitchen, same food. Delivery apps can charge more for each dish, so come straight to us.",app:"Delivery app",us:"Ordering direct",dfine:"Marlborough menu prices for the same dishes, checked December 23, 2026. Delivery fees, tax and tip not included.",
sh:"Good food for good people.",sp:"That has been the mission since 1995. We welcome everyone in as family and make each dish when you order it.",
moh:"Mouse cake. Not a typo.",mop:"It really does come with a little chocolate mouse on top. Ask anyone who thought we meant mousse.",
th:"Know where dinner is.",tp:"Follow your pizza from dough to door.",tnext:"Next step",trun:"Run the demo",tre:"Start again",tf:"This tracker is a simulation. Already placed a real order?",tfl:"Use Classic Pizza’s current tracker.",
st:[["We’ve got your order.","{0} has the ticket. Your dough is up next."],["On the pan.","Sauced, topped and ready for the heat."],["In the oven.","Cheese is bubbling and the crust is turning golden."],["Sliced and boxed.","One last look, then the lid goes on."]],
dDone:["Out the door.","Your driver is on the way. Clear some space on the table."],pDone:["Ready for you.","Hot and waiting at {0}."],
ph:"Two kitchens. One Classic.",dir:"Get directions",pf:"Holiday hours may be different. Please call before you head over.",sun:"Sunday",mt:"Monday to Thursday",fs:"Friday and Saturday",gift:"Gift cards",foot:"Concept design by DigiTech Advanced AI Solutions. This is not Classic Pizza’s live website, and no orders are sent. Photos, logo and menu belong to Classic Pizza. Menu checked December 23, 2026; prices may change.",
bagT:"Your bag",close:"Close",empty:"Nothing in here yet. That’s easy to fix.",browse:"See the menu",sub:"Subtotal",tax:"Tax, tip and any delivery fee are not included. This demo bag does not carry over to the current site.",place:"Place demo order",real:"Order for real on the current site",off:"Not on {0}’s menu",added:"{0} is in your bag",rem:"Remove one",more:"Add one",placed:"Demo order placed. Nothing was sent.",byo:"Build your own pizza",
cat:{Pizza:"Pizza",Brazilian:"Brazilian",Calzone:"Calzones",Subs:"Subs & grinders",Platters:"Platters",Pasta:"Pasta",Salads:"Salads",Sides:"Sides",Desserts:"Desserts",Drinks:"Drinks"}},
pt:{
n1:"Monte sua pizza",n2:"Cardápio",n3:"Acompanhar",n4:"Endereços",bag:"Sacola",h1:"Puxa uma fatia.",hp:"Pizza estilo grego, feita do zero em Marlborough desde 1995. Agora também na Main Street, em Milford.",c1:"Fazer pedido",c2:"Monte a sua",
grab:"Puxe a fatia. Pressione Enter ou use as setas.",hint:"Arraste a fatia",proof:"4,5 de 5 no Tripadvisor",nOpen:"Aberto",nClosed:"Fechado",until:"até {0}",opens:"Abre {0}",fh:"Comece por um favorito.",up:"Combina com seu pedido",ghost:"Desde 1995",won:"Essa é sua.",where:"Tipo de pedido",loc:"Loja",modeL:"Retirada ou entrega",pickup:"Retirada",delivery:"Entrega",
open:"Aberto agora até {0}",closed:"Fechado agora. Abre {0}",today:"hoje às {0}",tom:"amanhã às {0}",
bh:"Sua pizza, do seu jeito.",bp:"Comece pela nossa massa e vá montando. Coloque o ingrediente na pizza inteira ou só na sua metade.",s1:"Tamanho",s2:"Molho",s3:"Queijo",s4:"Ingredientes",
small:"Pequena",large:"Grande",tomato:"Tomate",alfredo:"Alfredo",pesto:"Pesto",bbq:"Barbecue",garlic:"Azeite e alho",light:"Pouco",regular:"Normal",extra:"Extra",
topfine:"Os preços dos ingredientes são estimativas deste conceito: $1.50 na pequena, $2.00 na grande. Queijo extra conta como um ingrediente.",addbag:"Pôr na sacola",left:"metade esquerda",right:"metade direita",whole:"pizza inteira",cheeseonly:"Só queijo. Um clássico.",
mh:"O cardápio completo.",mp:"Tudo é feito na hora. Os preços são da loja que você escolheu.",cats:"Categorias do cardápio",search:"Buscar no cardápio",none:"Nada encontrado para “{0}” nesta loja.",from:"a partir de {0}",all:"Ver todos os {0}",choose:"Escolha o tamanho",note:"Alguma observação?",noteP:"Bem assada, sem cebola, molho à parte",
brh:"Tem sabor de casa.",brp:"Catupiry na pizza, pastel saindo da fritadeira e Guaraná bem gelado. O lado brasileiro do nosso cardápio, para quem cresceu com ele ou vai conhecer agora.",brb:"Ver todos os pratos brasileiros",
dh:"Peça direto. Pague menos.",dp:"A mesma cozinha, a mesma comida. Os aplicativos podem cobrar mais por cada prato, então peça direto com a gente.",app:"Aplicativo de entrega",us:"Pedindo direto",dfine:"Preços de Marlborough para os mesmos pratos, verificados em 23 de dezembro de 2026. Taxa de entrega, impostos e gorjeta não incluídos.",
sh:"Comida boa para gente boa.",sp:"Essa é a missão desde 1995. Recebemos todo mundo como família e preparamos cada prato na hora do pedido.",
moh:"Mouse cake. Não é erro.",mop:"O bolo vem mesmo com um ratinho de chocolate em cima. Pergunte a quem achou que era mousse.",
th:"Saiba onde está o jantar.",tp:"Acompanhe sua pizza, da massa até a porta.",tnext:"Próxima etapa",trun:"Ver demonstração",tre:"Começar de novo",tf:"Este rastreador é uma simulação. Já fez um pedido de verdade?",tfl:"Use o rastreador atual da Classic Pizza.",
st:[["Recebemos seu pedido.","{0} já está com a comanda. Sua massa é a próxima."],["Na forma.","Com molho, ingredientes e pronta para o forno."],["No forno.","O queijo está borbulhando e a borda está dourando."],["Cortada e na caixa.","Uma última olhada e fechamos a tampa."]],
dDone:["Saiu para entrega.","O entregador está a caminho. Abra espaço na mesa."],pDone:["Pronta para você.","Quentinha, esperando em {0}."],
ph:"Duas cozinhas. Uma Classic.",dir:"Como chegar",pf:"O horário pode mudar em feriados. Ligue antes de sair de casa.",sun:"Domingo",mt:"Segunda a quinta",fs:"Sexta e sábado",gift:"Cartões-presente",foot:"Conceito da DigiTech Advanced AI Solutions. Este não é o site oficial da Classic Pizza, e nenhum pedido é enviado. Fotos, logo e cardápio pertencem à Classic Pizza. Cardápio verificado em 23 de dezembro de 2026; os preços podem mudar.",
bagT:"Sua sacola",close:"Fechar",empty:"Ainda não tem nada aqui. Fácil de resolver.",browse:"Ver o cardápio",sub:"Subtotal",tax:"Impostos, gorjeta e taxa de entrega não incluídos. Esta sacola de teste não passa para o site atual.",place:"Fazer pedido de teste",real:"Pedir de verdade no site atual",off:"Não tem no cardápio de {0}",added:"{0} está na sacola",rem:"Tirar um",more:"Adicionar um",placed:"Pedido de teste feito. Nada foi enviado.",byo:"Pizza montada por você",
cat:{Pizza:"Pizza",Brazilian:"Brasileiros",Calzone:"Calzones",Subs:"Subs e grinders",Platters:"Pratos",Pasta:"Massas",Salads:"Saladas",Sides:"Porções",Desserts:"Sobremesas",Drinks:"Bebidas"}}};
const LOC={mar:{n:"Marlborough",a:"72 Hosmer St, Marlborough, MA 01752",p:"508-485-6999",o:"https://order.foodtecsolutions.com/ordering/classicpizza1/intro"},mil:{n:"Milford",a:"179 Main St, Milford, MA 01757",p:"508-473-1119",o:"https://order.foodtecsolutions.com/ordering/classicpizza1-milford/intro"}};
const HRS=[[11,22],[10,22],[10,22],[10,22],[10,22],[10,23],[10,23]];
const KEY="cp-concept-1";let S={loc:"mar",mode:"pickup",lang:/^pt/i.test(navigator.language)?"pt":"en",bag:[]};
try{const o=JSON.parse(localStorage.getItem(KEY));if(o&&LOC[o.loc]&&T[o.lang]&&Array.isArray(o.bag))S={...S,...o}}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
const t=(k,...a)=>{const v=T[S.lang][k]??T.en[k];return typeof v=="string"?v.replace(/\{(\d)\}/g,(_,i)=>a[i]):v};
let toastT;const toast=m=>{const e=$("#toast");e.textContent=m;e.classList.add("on");clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove("on"),2200)};

/* ---------- pizza drawing for the builder and tracker ---------- */
// name, name in Portuguese, pieces, drawn size
const TOPS={
pepperoni:["Pepperoni","Pepperoni",17,21],
sausage:["Sausage","Linguiça americana",16,20],
bacon:["Bacon","Bacon",14,25],
ham:["Ham","Presunto",15,21],
beef:["Hamburger","Carne moída",18,22],
chicken:["Grilled chicken","Frango grelhado",14,23],
mushroom:["Mushrooms","Cogumelos",16,21],
onion:["Onions","Cebola",12,22],
pepper:["Green peppers","Pimentão",12,22],
olive:["Black olives","Azeitona preta",18,13],
golive:["Green olives","Azeitona verde",18,13],
tomato:["Tomatoes","Tomate",12,20],
broccoli:["Broccoli","Brócolis",13,21],
pineapple:["Pineapple","Abacaxi",13,24],
feta:["Feta","Feta",20,17],
corn:["Corn","Milho",26,17],
catupiry:["Catupiry","Catupiry",11,25],
palm:["Hearts of palm","Palmito",13,18]};
const SAUCE={tomato:1,alfredo:1,pesto:1,bbq:1,garlic:1};
const ART=/*ART*/{};const IMG={};
const still=matchMedia("(prefers-reduced-motion:reduce)");
const artReady=Promise.all(Object.entries(ART).map(([k,u])=>{const i=IMG[k]=new Image();i.src=u;return i.decode().catch(()=>{})}));
const TK=Object.keys(TOPS);
// Draws a pizza into a canvas. stage: 0 dough, 1 topped, 2 in the oven, 3 boxed, 4 box closed. drop: topping that is falling in, k: 0 to 1.
function pizza(cv,o,stage=2,drop,k=1){const w=Math.round((cv.clientWidth||320)*Math.min(devicePixelRatio||1,2));if(cv.width!=w)cv.width=cv.height=w;const c=cv.getContext("2d");c.setTransform(w/480,0,0,w/480,w/2,w/2);c.clearRect(-240,-240,480,480);cv.setAttribute("aria-label",describe(o));if(!IMG.crust?.complete)return;
 const sh=(b,y,col="#0009")=>{c.shadowColor=col;c.shadowBlur=b*w/480;c.shadowOffsetY=y*w/480},no=()=>{c.shadowColor="transparent"};
 const layer=(n,r)=>c.drawImage(IMG[n],-r,-r,2*r,2*r);let R=196;
 if(stage>2){sh(26,14);c.fillStyle="#c1935c";c.beginPath();c.roundRect(-212,-212,424,424,8);c.fill();no();const g=c.createLinearGradient(0,-212,0,212);g.addColorStop(0,"#e0b680");g.addColorStop(1,"#c99a62");c.fillStyle=g;c.beginPath();c.roundRect(-205,-205,410,410,5);c.fill();
  c.strokeStyle="#8f653680";c.lineWidth=2;c.strokeRect(-190,-190,380,380);R=182;
  if(stage>3){const l=IMG.logo,W=300;c.drawImage(l,-W/2,-W*120/520,W,W*120/260);return}}
 else{sh(24,16);c.fillStyle="#1f1b19";c.beginPath();c.arc(0,0,212,0,7);c.fill();no();const g=c.createLinearGradient(-200,-200,200,200);g.addColorStop(0,"#cfc9c4");g.addColorStop(.5,"#4d4744");g.addColorStop(1,"#98918c");c.strokeStyle=g;c.lineWidth=6;c.beginPath();c.arc(0,0,210,0,7);c.stroke()}
 sh(8,5,"#000b");layer(stage<2?"raw":"crust",R);no();if(!stage)return;layer("s_"+o.sauce,R);layer("c_"+o.cheese,R);
 if(stage<2){c.globalAlpha=.28;c.fillStyle="#fff8e4";c.beginPath();c.arc(0,0,R*.86,0,7);c.fill();c.globalAlpha=1}
 const list=[];Object.keys(o.tops).forEach((t)=>{const j=TK.indexOf(t),n=TOPS[t][2];for(let i=0;i<n;i++){const r=R*.74*Math.sqrt((i+.35+j*.37%1*.6)/n),a=(j%2?-1:1)*i*2.39996+j*1.93+.4,x=r*Math.cos(a)+9*Math.cos(i*5.3+j),y=r*Math.sin(a)+9*Math.sin(i*4.1+j*2);if(o.tops[t]=="l"&&x>-8||o.tops[t]=="r"&&x<8)continue;list.push([t,j,i,x,y])}});
 list.sort((p,q)=>(p[2]*7+p[1]*3)%11-(q[2]*7+q[1]*3)%11);
 for(const[t,j,i,x,y]of list){let s=TOPS[t][3]*R/196,e=1;if(t==drop){e=Math.max(0,Math.min(1,k*1.7-i/TOPS[t][2]*.7));if(!e)continue;e=1-(1-e)**3}const u=1-e;c.save();c.globalAlpha=Math.min(1,e*2);sh(4+u*18,2.5+u*26,"#2a0a00a8");c.translate(x,y-u*50);c.rotate(((i*73+j*31)%90-45)*Math.PI/180);s*=1+u*.7;c.drawImage(IMG.tops,i%3*132,j*132,132,132,-s,-s,2*s,2*s);c.restore()}
 if(stage>2){c.strokeStyle="#4a1f0899";c.lineWidth=2.2;for(let i=0;i<4;i++){const a=i*Math.PI/4;c.beginPath();c.moveTo(-R*.97*Math.cos(a),-R*.97*Math.sin(a));c.lineTo(R*.97*Math.cos(a),R*.97*Math.sin(a));c.stroke()}}}
const icon=k=>`<i class="ic" style="background-position:0 ${TK.indexOf(k)/(TK.length-1)*100}%"></i>`;
const topName=k=>TOPS[k][S.lang=="pt"?1:0];
function describe(o){const a=[t(o.size?"large":"small")];if(o.sauce!="tomato")a.push(t(o.sauce));if(o.cheese!="regular")a.push(t("s3")+": "+t(o.cheese).toLowerCase());
 for(const k in o.tops)a.push(topName(k)+(o.tops[k]=="a"?"":" ("+t(o.tops[k]=="l"?"left":"right")+")"));return a.join(", ")}

/* ---------- menu ---------- */
const BR=/catupiry|portuguesa|tropical|^california$|moda da casa|carne de sol|romeu|brazilian|frango pass|costela|pastel|kib[ie]|espetinho|coxinha|bolinho|manjubinha|lombinho|picanha|^x-|guarana|plantains|yuca/i;
const TAB={Pizza:["Pizza"],Brazilian:null,Calzone:["Calzone"],Subs:["Subs","Grinders","Griddle","Clubs"],Platters:["Platters"],Pasta:["Pasta"],Salads:["Salads"],Sides:["Sides"],Desserts:["Desserts"],Drinks:["Drinks","Chips"]};
const pr=(m,loc=S.loc)=>m[loc=="mar"?4:5],find=(c,n)=>M.findIndex(m=>m[0]==c&&m[2]==n);
const isBR=m=>BR.test(m[2])||m[1]=="Brazilian Burgers";let tab="Pizza",showAll=false;
const price=m=>{const p=pr(m);return p.length>1?p.map(x=>`${esc(x[0])} ${usd(x[1])}`).join(" · "):(p[0][0]&&p[0][0]!="Large"?esc(p[0][0])+" ":"")+usd(p[0][1])};
function drawMenu(){const q=$("#q").value.trim(),n=x=>x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,""),k=n(q);
 $("#tabs").innerHTML=Object.keys(TAB).map(c=>`<button data-tab="${c}" aria-pressed="${!q&&c==tab}">${esc(t("cat")[c])}</button>`).join("");
 const L=M.map((m,i)=>[m,i]).filter(([m])=>pr(m)&&(q?n(m[2]+" "+m[3]+" "+m[1]).includes(k):tab=="Brazilian"?isBR(m):TAB[tab].includes(m[0])));
 const CUT=innerWidth>860?12:7,more=L.length>CUT+3&&!showAll&&!q?L.length:0;if(more)L.length=CUT;
 const G={};for(const x of L)(G[q||tab=="Brazilian"?x[0][0]:x[0][1]]??=[]).push(x);
 const one=Object.keys(G).length<2;
 $("#items").innerHTML=L.length?Object.entries(G).map(([g,a])=>(one?"":`<h3>${esc(g)}</h3>`)+`<div class="grid">`+a.map(([m,i])=>`<div class="item"><b>${esc(m[2])}</b><button class="add" data-add="${i}" aria-label="${esc(t("addbag")+": "+m[2])}">+</button>${m[3]?`<p>${esc(m[3])}</p>`:""}<em>${price(m)}</em></div>`).join("")+"</div>").join("")+(more?`<p class="more"><button class="btn o" id="more">${esc(t("all",more))}</button></p>`:""):`<p class="lead">${esc(t("none",q))}</p>`}
function choose(i){const m=M[i],p=pr(m);if(!p)return toast(t("off",LOC[S.loc].n));let z=0;const d=$("#pick");
 d.innerHTML=`<button class="x" data-close aria-label="${esc(t("close"))}">×</button><h2 id="pickT">${esc(full(m))}</h2>${m[3]?`<p>${esc(m[3])}</p>`:"<p></p>"}${p.length>1?`<div class="opts" role="group" aria-label="${esc(t("choose"))}">${p.map((x,j)=>`<button class="opt" data-z="${j}" aria-pressed="${!j}">${esc(x[0])} ${usd(x[1])}</button>`).join("")}</div>`:""}<label for="nt">${esc(t("note"))}</label><textarea id="nt" maxlength="140" placeholder="${esc(t("noteP"))}"></textarea><button class="btn" id="go"></button>`;
 const lab=()=>$("#go").textContent=t("addbag")+" · "+usd(p[z][1]);lab();
 d.querySelectorAll("[data-z]").forEach(b=>b.onclick=()=>{z=+b.dataset.z;d.querySelectorAll("[data-z]").forEach(x=>x.setAttribute("aria-pressed",x==b));lab()});
 $("#go").onclick=()=>{put({i:[m[0],m[1],m[2]],z:p[z][0],note:$("#nt").value.trim()});d.close();toast(t("added",full(m)))};d.showModal()}

/* ---------- bag ---------- */
const same=(a,b)=>JSON.stringify({...a,q:0})==JSON.stringify({...b,q:0});
function put(x){const e=S.bag.find(y=>same(x,y));e?e.q=Math.min(e.q+1,50):S.bag.push({...x,q:1});save();drawBag()}
const cost=o=>{const c=pr(M[find("Pizza","Cheese")])[o.size][1];return c+TOP_PRICE[o.size]*(Object.keys(o.tops).length+(o.cheese=="extra"?1:0))};
const full=([c,g,n])=>{const w=g=="Slice"?(S.lang=="pt"?"fatia":"slice"):c=="Pizza"&&g=="Pizza"?"pizza":c=="Calzone"&&!/calzone/i.test(n)?"calzone":"";return!w?n:S.lang=="pt"?w[0].toUpperCase()+w.slice(1)+" "+n:n+" "+w};
function info(x){if(x.b)return{n:t("byo"),d:describe(x.b),p:cost(x.b)};
 const m=M.find(m=>m[0]==x.i[0]&&m[1]==x.i[1]&&m[2]==x.i[2]),p=m&&pr(m),s=p&&p.find(y=>y[0]==x.z);return{n:full(x.i),d:[x.z,x.note].filter(Boolean).join(" · "),p:s?s[1]:null}}
const UP=[["Sides","Garlic Bread w/Cheese"],["Desserts","Mouse Cake"],["Drinks","Guarana"]];
function upsell(){const L=UP.map(([c,n])=>find(c,n)).filter(i=>pr(M[i])&&!S.bag.some(x=>x.i&&x.i[2]==M[i][2]));return L.length?`<div class="up"><b>${esc(t("up"))}</b>${L.map(i=>`<button data-quick="${i}">${esc(M[i][2].replace("Guarana","Guaraná").replace("w/C","w/ C"))} <span>+ ${usd(pr(M[i])[0][1])}</span></button>`).join("")}</div>`:""}
function drawBag(){const L=S.bag.map(info),n=S.bag.reduce((a,x)=>a+x.q,0),sum=L.reduce((a,x,i)=>a+(x.p??0)*S.bag[i].q,0),ok=L.some(x=>x.p!=null)&&L.every(x=>x.p!=null);
 $("#count").textContent=n;
 $("#bagL").innerHTML=L.length?L.map((x,i)=>`<div class="ln ${x.p==null?"off":""}"><b>${esc(x.n)}</b><b>${x.p==null?"":usd(x.p*S.bag[i].q)}</b><p>${esc(x.p==null?t("off",LOC[S.loc].n):x.d)}</p><div class="qty"><button data-q="${i},-1" aria-label="${esc(t("rem")+": "+x.n)}">−</button><span>${S.bag[i].q}</span><button data-q="${i},1" aria-label="${esc(t("more")+": "+x.n)}" ${x.p==null?"disabled":""}>+</button></div></div>`).join("")+upsell():`<p class="lead">${esc(t("empty"))}</p>`;
 $("#bagF").innerHTML=L.length?`<p><b>${esc(t(S.mode))}</b> · ${LOC[S.loc].a}</p><div class="sum"><span>${esc(t("sub"))}</span><span>${usd(sum)}</span></div><p class="fine">${esc(t("tax"))}</p><button class="btn" id="place" ${ok?"":"disabled"}>${esc(t("place"))}</button><a class="btn o" href="${LOC[S.loc].o}">${esc(t("real"))}</a>`:`<a class="btn" href="#menu" data-close>${esc(t("browse"))}</a>`}

/* ---------- builder ---------- */
const B={size:1,sauce:"tomato",cheese:"regular",tops:{pepperoni:"a",mushroom:"l",olive:"r"}};
if(S.b&&SAUCE[S.b.sauce]&&S.b.tops&&Object.keys(S.b.tops).every(k=>TOPS[k]))Object.assign(B,S.b);
function drawBuild(){const opt=(el,k,v)=>$(el).innerHTML=v.map(([a,b])=>`<button class="opt" data-b="${k},${a}" aria-pressed="${String(B[k])==String(a)}">${esc(b)}</button>`).join("");
 const c=pr(M[find("Pizza","Cheese")]);opt("#oSize","size",[[0,t("small")+" "+usd(c[0][1])],[1,t("large")+" "+usd(c[1][1])]]);
 opt("#oSauce","sauce",Object.keys(SAUCE).map(k=>[k,t(k)]));opt("#oCheese","cheese",["light","regular","extra"].map(k=>[k,t(k)]));
 $("#oTops").innerHTML=Object.keys(TOPS).map(k=>`<div class="top ${B.tops[k]?"on":""}"><button data-top="${k}" aria-pressed="${!!B.tops[k]}">${icon(k)}${esc(topName(k))}</button><span class="half" role="group" aria-label="${esc(topName(k))}">${[["l","left"],["a","whole"],["r","right"]].map(([h,w])=>`<button class="${h}" data-half="${k},${h}" aria-label="${esc(t(w))}" aria-pressed="${B.tops[k]==h}"><i></i></button>`).join("")}</span></div>`).join("");
 S.b=B;save();pizza($("#pan canvas"),B);$("#bPrice").textContent=usd(cost(B));const n=Object.keys(B.tops).length;$("#bDesc").textContent=n?Object.keys(B.tops).slice(0,3).map(topName).join(", ")+(n>3?" +"+(n-3):""):t("cheeseonly")}
let fid=0;function fall(t){if(still.matches)return;const id=++fid,t0=performance.now(),f=n=>{if(id!=fid||!B.tops[t])return;const k=Math.min(1,(n-t0)/620);pizza($("#pan canvas"),B,2,t,k);if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f)}
const refocus=s=>{const e=$(s);e&&e.focus({preventScroll:true})};

/* ---------- tracker ---------- */
let tk={s:0,at:0,run:0,o:{size:1,sauce:"tomato",cheese:"regular",tops:{pepperoni:"a"}}},tShown="";const STEP=6000;
function drawTrack(){const s=tk.s,k=s+S.lang+S.mode+S.loc+tk.run;const el=$("#steps");if(!el.children.length)el.innerHTML="<li></li>".repeat(5);
 [...el.children].forEach((li,i)=>{li.className=i<s||s==4?"done":"";li.style.setProperty("--p",i<s||s==4?"100%":i==s&&tk.run?Math.min(100,(Date.now()-tk.at)/STEP*100)+"%":"0%")});
 if(k!=tShown){tShown=k;$("#stage").dataset.s=s;pizza($("#stage canvas"),tk.o,s);const w=s<4?t("st")[s]:t(S.mode=="delivery"?"dDone":"pDone");$("#now").textContent=w[0];$("#nowp").textContent=w[1].replace("{0}",s==4?LOC[S.loc].a:LOC[S.loc].n);$("#tRun").textContent=t(tk.run||s?"tre":"trun");$("#tNext").disabled=s==4}}
function go(s,run=tk.run){tk.s=Math.min(4,s);tk.at=Date.now();tk.run=tk.s==4?0:run;tShown="";drawTrack()}
setInterval(()=>{if(!tk.run)return;Date.now()-tk.at>=STEP?go(tk.s+1):drawTrack()},400);

/* ---------- hours ---------- */
function status(){const p=Object.fromEntries(new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",weekday:"short",hour:"numeric",minute:"numeric",hourCycle:"h23"}).formatToParts(new Date()).map(x=>[x.type,x.value]));
 const d=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(p.weekday),h=+p.hour+p.minute/60,f=x=>S.lang=="pt"?x+"h":(x%12||12)+(x<12?" AM":" PM"),[a,b]=HRS[d];
 const on=h>=a&&h<b;$("#neon").classList.toggle("on",on);$("#neon").textContent=t(on?"nOpen":"nClosed");$("#until").textContent=on?t("until",f(b)):t("opens",h<a?t("today",f(a)):t("tom",f(HRS[(d+1)%7][0])));$("#status").textContent=LOC[S.loc].a}

/* ---------- draw everything ---------- */
function all(){document.documentElement.lang=S.lang=="pt"?"pt-BR":"en";$$("[data-t]").forEach(e=>e.textContent=t(e.dataset.t));$$("[data-ta]").forEach(e=>e.setAttribute("aria-label",t(e.dataset.ta)));$$("[data-tp]").forEach(e=>e.placeholder=t(e.dataset.tp));
 for(const k of["lang","loc","mode"])$$(`[data-${k}]`).forEach(b=>b.setAttribute("aria-pressed",b.dataset[k]==S[k]));
 const BL=[["Pizza","Chicken Catupiry"],["Pizza","Portuguesa"],["Calzone","Picanha"],["Platters","Frango Passarinho"],["Sides","Meat Pastel"],["Drinks","Guarana"]];
 $("#brList").innerHTML=BL.map(([c,n])=>{const i=find(c,n),m=M[i];return`<li><div><b>${esc(n.replace("Guarana","Guaraná"))}${c=="Calzone"?" calzone":c=="Pizza"?" pizza":""}</b>${c=="Pizza"?`<p>${esc(m[3])}</p>`:""}</div><span>${pr(m).length>1?esc(t("from",usd(Math.min(...pr(m).map(x=>x[1]))))):usd(pr(m)[0][1])}</span><button class="add" data-add="${i}" aria-label="${esc(t("addbag")+": "+n)}">+</button></li>`}).join("");
 const FV=[["Pizza","California","p1"],["Salads","Chicken Caesar","p2"],["Platters","Chicken Tenders","p4"],["Salads","Antipasto","p3"]];
 FV.forEach(([c,n],j)=>{const m=M[find(c,n)],p=pr(m),li=$$(".fav li")[j];li.querySelector("b").textContent=n;li.querySelector("span").textContent=p.length>1?t("from",usd(p[0][1])):usd(p[0][1]);const b=li.querySelector("button");b.dataset.add=find(c,n);b.setAttribute("aria-label",t("addbag")+": "+n)});
 $("#bars").innerHTML=[["Grilled Beef Brazilian",29.99,24.99],["Chicken & Broccoli Alfredo",19.98,17.99]].map(([n,a,b])=>`<div><p>${esc(n)}</p><div class="bar"><span>${esc(t("app"))}</span>${usd(a)}</div><div class="bar us" style="width:${b/a*100}%"><span>${esc(t("us"))}</span>${usd(b)}</div></div>`).join("")+`<p class="fine" style="font-weight:400">${esc(t("dfine"))}</p>`;
 $("#pl").innerHTML=Object.entries(LOC).map(([k,l])=>`<div class="place"><h3>${l.n}</h3><p>${l.a}</p><a class="big" href="tel:+1${l.p.replace(/-/g,"")}">${l.p}</a><dl><dt>${t("sun")}</dt><dd>${S.lang=="pt"?"11h às 22h":"11 AM to 10 PM"}</dd><dt>${t("mt")}</dt><dd>${S.lang=="pt"?"10h às 22h":"10 AM to 10 PM"}</dd><dt>${t("fs")}</dt><dd>${S.lang=="pt"?"10h às 23h":"10 AM to 11 PM"}</dd></dl><a class="btn" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Classic Pizza "+l.a)}">${esc(t("dir"))}</a></div>`).join("");
 $("#mouseAdd").textContent=t("addbag")+" · "+usd(pr(M[find("Desserts","Mouse Cake")])[0][1]);
 drawMenu();drawBuild();drawBag();drawTrack();status()}
document.addEventListener("click",e=>{const b=e.target.closest("button,a");if(!b)return;const d=b.dataset;
 if(d.lang||d.loc||d.mode){for(const k of["lang","loc","mode"])if(d[k])S[k]=d[k];save();all()}
 else if(d.tab){tab=d.tab;showAll=false;$("#q").value="";drawMenu();refocus(`[data-tab="${tab}"]`);const x=$(`[data-tab="${tab}"]`);x.parentNode.scrollLeft=x.offsetLeft-x.parentNode.offsetLeft-20}
 else if(d.add)choose(+d.add);
 else if(d.quick){const m=M[+d.quick];put({i:[m[0],m[1],m[2]],z:pr(m)[0][0],note:""});$("#bag .x").focus()}
 else if(d.b){const[k,v]=d.b.split(",");B[k]=k=="size"?+v:v;drawBuild();refocus(`[data-b="${d.b}"]`)}
 else if(d.top){const add=!B.tops[d.top];add?B.tops[d.top]="a":delete B.tops[d.top];drawBuild();if(add)fall(d.top);refocus(`[data-top="${d.top}"]`)}
 else if(d.half){const[k,h]=d.half.split(",");B.tops[k]=h;drawBuild();refocus(`[data-half="${d.half}"]`)}
 else if(d.q){const[i,n]=d.q.split(",").map(Number),x=S.bag[i];x.q+=n;if(x.q<1)S.bag.splice(i,1);else x.q=Math.min(x.q,50);save();drawBag();refocus(`[data-q="${d.q}"]`)}
 else if(b.id=="more"){const n=$$("#items .item").length;showAll=true;drawMenu();$$("#items .add")[n].focus({preventScroll:true})}
 else if(b.id=="place"){const c=S.bag.find(x=>x.b);if(c)tk.o=structuredClone(c.b);S.bag=[];save();drawBag();$("#bag").close();go(0,Date.now());$("#track").scrollIntoView();toast(t("placed"))}
 if("close"in d)b.closest("dialog").close()});
$$("dialog").forEach(d=>d.addEventListener("click",e=>{if(e.target==d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}));
$("#openBag").onclick=()=>$("#bag").showModal();$("#q").oninput=drawMenu;
$("#bAdd").onclick=()=>{put({b:structuredClone(B)});toast(t("added",t("byo")))};
$("#brAll").onclick=()=>{tab="Brazilian";showAll=true;$("#q").value="";drawMenu();$("#menu").scrollIntoView()};
$("#mouseAdd").onclick=()=>{put({i:["Desserts","Desserts","Mouse Cake"],z:"",note:""});toast(t("added","Mouse Cake"))};
$("#tRun").onclick=()=>go(0,Date.now());$("#tNext").onclick=()=>go(tk.s+1,tk.run);
all();setInterval(status,60000);
artReady.then(()=>{drawBuild();tShown="";drawTrack()});
let rz;addEventListener("resize",()=>{clearTimeout(rz);rz=setTimeout(()=>{pizza($("#pan canvas"),B);tShown="";drawTrack()},120)});
if(!still.matches){const rv=new IntersectionObserver(L=>L.forEach(e=>{if(e.isIntersecting){e.target.classList.remove("wait");rv.unobserve(e.target)}}),{rootMargin:"0px 0px -8% 0px"});$$(".fav li,.story figure").forEach((e,i)=>{if(e.getBoundingClientRect().top>innerHeight){e.classList.add("wait");e.style.transitionDelay=i%4*70+"ms";rv.observe(e)}})}

/* ---------- the cheese pull ---------- */
{const cv=$("#cv"),x=cv.getContext("2d"),hero=$("#hero"),grab=$("#grab"),hint=$("#hint");
const DIR=2.62,HALF=.4,ux=Math.cos(DIR),uy=Math.sin(DIR);let W,H,R,cx,cy,dpr,pie,slice,vis=true,raf=0,last=0,won=false;
let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
let L=0,V=0,side=0,sideV=0,goal=.56,drag=null;
const img=new Image();const strands=[];
for(const s of[-1,1])for(let i=0;i<12;i++)strands.push({s,a:.13+.76*i/11+(rnd()-.5)*.03,b:(rnd()-.5)*.06,w:.055+.055*rnd(),u:rnd()**1.3,k:1,g:(rnd()-.35)*.16,mx:0,my:0,vx:0,vy:0,cut:0});
strands.push({s:0,a:.03,b:0,w:.1,u:.9,k:1,g:.08,mx:0,my:0,vx:0,vy:0,cut:0});
const wedge=(c,r)=>{c.beginPath();c.moveTo(0,0);c.arc(0,0,r,DIR-HALF,DIR+HALF);c.closePath()};
function prep(){const w=hero.clientWidth,h=hero.clientHeight;if(!w||!img.complete)return;W=w;H=h;dpr=Math.min(devicePixelRatio||1,2);cv.width=W*dpr;cv.height=H*dpr;
 if(W>860){R=Math.min(W*.245,H*.42);cx=W*.735;cy=H*.47}else{R=Math.min(W*.4,200);cx=W*.62;cy=H-R-46}
 for(const q of strands)q.k=.4+(W>860?.56:.34)*q.u;
 const mk=f=>{const c=document.createElement("canvas"),n=R*2.5;c.width=c.height=n*dpr;const k=c.getContext("2d");k.scale(dpr,dpr);k.translate(n/2,n/2);f(k);return c},th=R*.035;
 pie=mk(k=>{k.save();k.shadowColor="#0008";k.shadowBlur=R*.12*dpr;k.shadowOffsetY=R*.07*dpr;k.fillStyle="#1d1a19";k.beginPath();k.arc(0,0,R*1.1,0,7);k.fill();k.restore();
  const g=k.createLinearGradient(-R,-R,R,R);g.addColorStop(0,"#d6d0cb");g.addColorStop(.5,"#5a5451");g.addColorStop(1,"#a39c97");k.strokeStyle=g;k.lineWidth=R*.036;k.beginPath();k.arc(0,0,R*1.085,0,7);k.stroke();
  const s=k.createRadialGradient(-R*.4,R*.2,0,0,0,R);s.addColorStop(0,"#4a413c");s.addColorStop(1,"#211d1b");k.fillStyle=s;k.beginPath();k.arc(0,0,R*1.03,0,7);k.fill();
  k.fillStyle="#e8b25c33";for(let i=0;i<40;i++){const a=DIR+(rnd()-.5)*.7,r=R*(.2+.75*rnd());k.beginPath();k.arc(r*Math.cos(a),r*Math.sin(a),1+rnd()*2.4,0,7);k.fill()}
  const rest=(r)=>{k.beginPath();k.moveTo(0,0);k.arc(0,0,r,DIR+HALF,DIR-HALF+Math.PI*2);k.closePath()};
  k.save();k.translate(0,th);k.fillStyle="#b87a35";rest(R);k.fill();k.translate(0,-th*.45);k.fillStyle="#e9bd74";rest(R);k.fill();k.restore();
  k.save();rest(R);k.clip();k.drawImage(img,-R,-R,2*R,2*R);k.restore()});
 slice=mk(k=>{k.save();k.shadowColor="#000a";k.shadowBlur=R*.1*dpr;k.shadowOffsetY=R*.09*dpr;k.translate(0,th);k.fillStyle="#b87a35";wedge(k,R);k.fill();k.restore();k.save();k.translate(0,th*.55);k.fillStyle="#e9bd74";wedge(k,R);k.fill();k.restore();k.save();wedge(k,R);k.clip();k.drawImage(img,-R,-R,2*R,2*R);k.restore()});
 place();draw();kick()}
function place(){const d=R*L,mx=cx+ux*(R*.62+d),my=cy+uy*(R*.62+d)+side*R,z=R*.72;grab.style.cssText=`left:${mx-z/2}px;top:${my-z/2}px;width:${z}px;height:${z}px`;hint.style.left=Math.max(76,cx+ux*(R*1.0+d))+"px";hint.style.top=Math.min(H-44,cy+uy*(R*1.0+d)+side*R+R*.24)+"px"}
// Every strand is an outline that flares softly into both cut edges, so neighbours melt together.
function shape(q,ox,oy,rot){const an=DIR+q.s*HALF,cA=Math.cos(an),sA=Math.sin(an),bs=Math.max(.02,q.a+q.b*Math.min(1,L*3)),c=Math.cos(rot),s=Math.sin(rot),px=bs*R*cA,py=bs*R*sA;
 const ax=q.a*R*cA,ay=q.a*R*sA,bx=px*c-py*s+ox,by=px*s+py*c+oy,dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy)||1,l=len/R;
 // flares run along the cut edge itself, not across the strand
 const ex=cA,ey=sA,fx=cA*c-sA*s,fy=cA*s+sA*c,sg=(-dy*ex+dx*ey)<0?-1:1,nx=-dy/len*sg,ny=dx/len*sg,w0=q.w*R*1.25,neck=Math.max(R*.007,q.w*R*.62*Math.exp(-l/.3)),lam=Math.min(len*.3,R*.05),N=22;
 const run=(t0,t1,cut)=>{const A=[],C=[],M=[];for(let i=0;i<=N;i++){const u=i/N,t=t0+(t1-t0)*u,b=4*t*(1-t),X=ax+dx*t+q.mx*b,Y=ay+dy*t+q.my*b,d0=t*len,d1=(1-t)*len,f0=Math.exp(-d0/lam),f1=Math.exp(-d1/lam);let w=neck/2;if(cut)w*=u>.8?1+1.5*Math.sin((u-.8)/.2*Math.PI):1;
   if(cut&&u>.94)w*=Math.sqrt(Math.max(0,(1-u)/.06));
   const vx=nx*w+(ex*f0+fx*f1)*w0,vy=ny*w+(ey*f0+fy*f1)*w0;A.push([X+vx,Y+vy]);C.unshift([X-vx,Y-vy]);M.push([X,Y,w])}return{p:A.concat(C),m:M}};
 if(!q.cut)return[run(0,1,0)];const r=.44*(1-q.cut)**1.5+Math.min(.16,.05*R/len);return[run(0,r,1),run(1,1-r,1)]}
function lip(c,s,a0){// melted edge that hangs over a cut face
 const an=DIR+s*HALF,ca=Math.cos(an),sa=Math.sin(an),n=30,o=[];for(let i=0;i<=n;i++){const r=(.02+.87*i/n)*R,w=R*(.012+.009*Math.sin(i*1.7+a0)+.007*Math.sin(i*.63+a0*3))*Math.min(1,(n-i)/3+.15);o.push([r*ca-sa*w*c,r*sa+ca*w*c])}for(let i=n;i>=0;i--){const r=(.02+.87*i/n)*R,w=R*(.02+.012*Math.sin(i*.9+a0*2))*Math.min(1,(n-i)/3+.15);o.push([r*ca+sa*w*c,r*sa-ca*w*c])}return o}
const poly=(p,o)=>{p.forEach(([a,b],i)=>i?x.lineTo(a,b+o):x.moveTo(a,b+o));x.closePath()};
function draw(){if(!pie)return;const n=R*2.5,ox=ux*R*L,oy=uy*R*L+side*R,rot=side*.35-L*.05;x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,W,H);
 x.save();x.translate(cx,cy);x.drawImage(pie,-n/2,-n/2,n,n);x.save();x.translate(ox,oy);x.rotate(rot);x.drawImage(slice,-n/2,-n/2,n,n);x.restore();
 if(L>.006){const all=strands.flatMap(q=>shape(q,ox,oy,rot)),k=Math.min(1,L*8),c=Math.cos(rot),s=Math.sin(rot),lips=[lip(k,-1,1),lip(-k,1,2),...[lip(-k,-1,4),lip(k,1,5)].map(p=>p.map(([a,b])=>[a*c-b*s+ox,a*s+b*c+oy]))];
  const paint=(o,f)=>{x.fillStyle=f;for(const p of lips.concat(all.map(z=>z.p))){x.beginPath();poly(p,o);x.fill()}};
  paint(R*.032,"#2a0c0030");paint(R*.02,"#2a0c0038");paint(R*.009,"#c98a35");
  const g=x.createLinearGradient(0,-R*.2,0,R*.9);g.addColorStop(0,"#fbe6ae");g.addColorStop(.5,"#f7d98f");g.addColorStop(1,"#f0c56b");paint(0,g);
  x.lineCap=x.lineJoin="round";for(const z of all){x.beginPath();z.m.forEach(([a,b,w],i)=>i?x.lineTo(a,b-w*.35):x.moveTo(a,b-w*.35));x.strokeStyle="#fffaeacc";x.lineWidth=Math.max(.9,z.m[11][2]*.45);x.stroke()}}
 x.restore()}
const puff=document.createElement("canvas");puff.width=puff.height=128;{const k=puff.getContext("2d"),g=k.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,"#fff6");g.addColorStop(.5,"#fff2");g.addColorStop(1,"#fff0");k.fillStyle=g;k.fillRect(0,0,128,128)}
const steam=[...Array(9)].map((_,i)=>({t:i/9,x:rnd()*1.3-.65,y:rnd()*.8-.3,s:.5+rnd()*.5,p:rnd()*6}));
function vapor(dt){x.save();x.setTransform(dpr,0,0,dpr,0,0);x.translate(cx,cy);for(const q of steam){q.t+=dt*.17;if(q.t>1){q.t-=1;q.x=rnd()*1.3-.65}const w=R*q.s*(.5+q.t*.9),a=Math.sin(Math.PI*q.t);x.globalAlpha=a*.34;x.drawImage(puff,(q.x+Math.sin(q.p+q.t*5)*.09)*R-w/2,(q.y-q.t*.95)*R-w*.8,w,w*1.6)}x.restore()}
function step(now){raf=0;if(!drag&&Math.abs(V)<.05&&Math.abs(goal-L)<.03&&now-last<30)return kick();const dt=Math.min(.032,(now-last)/1000||.016);last=now;
 if(drag){V=(drag.l-L)/dt*.35;L+=(drag.l-L)*Math.min(1,dt*22);side+=(drag.s-side)*Math.min(1,dt*18)}
 else{const g=goal+Math.sin(now/1300)*.012;V+=((g-L)*26-V*7.5)*dt;L+=V*dt;sideV+=(-side*60-sideV*8)*dt;side+=sideV*dt}
 L=Math.max(0,L);for(const q of strands){const l=Math.hypot(L,side);if(!q.cut&&l>q.k)q.cut=.001;if(q.cut)q.cut=l<.05?0:Math.min(1,q.cut+dt*3.2);
  const tx=0,ty=q.g*l*R+l*l*R*.05;q.vx+=((tx-q.mx)*90-q.vx*5-V*R*2.2*q.g)*dt;q.vy+=((ty-q.my)*90-q.vy*5+V*R*1.6*q.g)*dt;q.mx+=q.vx*dt;q.my+=q.vy*dt}
 if(!won&&strands.every(q=>q.cut)){won=true;hint.textContent=t("won");hint.dataset.t="won"}
 place();draw();vapor(dt);kick()}
function kick(){if(!raf&&vis&&!still.matches&&pie&&!document.hidden)raf=requestAnimationFrame(step)}
function settle(){for(const q of strands){q.cut=L>q.k?1:0;q.mx=0;q.my=q.g*L*R}place();draw()}
grab.addEventListener("pointerdown",e=>{grab.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,l0:L,s0:side,l:L,s:side}});
grab.addEventListener("pointermove",e=>{if(!drag)return;const dx=(e.clientX-drag.x)/R,dy=(e.clientY-drag.y)/R,p=dx*ux+dy*uy,max=W>860?1.05:.8;drag.l=Math.max(0,Math.min(max,drag.l0+p));drag.s=Math.max(-.22,Math.min(.22,drag.s0+(dy-p*uy)));if(still.matches){L=drag.l;side=drag.s;settle()}});
const end=()=>{drag=null;sideV=0;goal=L<.12?0:.56;if(still.matches){side=0;settle()}};grab.addEventListener("pointerup",end);grab.addEventListener("pointercancel",end);
grab.addEventListener("keydown",e=>{const k={ArrowLeft:.12,ArrowDown:.12,ArrowRight:-.12,ArrowUp:-.12}[e.key];if(k)goal=Math.max(0,Math.min(W>860?1.05:.8,goal+k));else if(e.key=="Enter"||e.key==" ")goal=goal>.2?0:.56;else return;e.preventDefault();if(still.matches){L=goal;settle()}});
const io=new IntersectionObserver(e=>{vis=e[0].isIntersecting;last=performance.now();kick()});io.observe(hero);
document.addEventListener("visibilitychange",()=>{last=performance.now();kick()});
let rw=0;const ro=new ResizeObserver(()=>{const k=hero.clientWidth+"x"+hero.clientHeight;if(k!=rw){rw=k;prep()}});
img.onload=()=>{ro.observe(hero);if(still.matches){L=.56;prep();settle()}};img.src="{{pizza}}"}
}
