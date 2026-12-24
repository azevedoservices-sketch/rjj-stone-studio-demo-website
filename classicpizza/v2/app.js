"use strict";{
// a ring around the chosen button is for people using a keyboard; a finger or a mouse never leaves one behind
{const h=document.documentElement.classList;addEventListener("pointerdown",()=>h.add("tap"),true);addEventListener("keydown",e=>{if(e.key=="Tab"||!/^(INPUT|TEXTAREA)$/.test(e.target.tagName))h.remove("tap")},true);addEventListener("touchstart",()=>{},{passive:true})}
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";"),usd=n=>"$"+n.toFixed(2);
const M=/*MENU*/[];
// Topping prices, small and large, as measured on the restaurant's online ordering on December 24, 2026.
// step: what the 1st, 2nd, 3rd and every later topping adds. Two half toppings count as one. Grilled chicken counts as two, and so does olive oil & garlic.
const PRICE={step:[[1,1,1,1.49],[1.5,1,1,2.49]],sauce:[1,1.99],cheese:[1,1.99]};
const T={en:{
n1:"Build a pizza",n2:"Menu",n3:"How it’s made",n4:"Locations",bag:"Bag",h1:"Pull up a slice.",hp:"Greek-style pizza, made from scratch in Marlborough since 1995. Now on Main Street in Milford, too.",c1:"Start an order",c2:"Build your own",
grab:"Pull the slice. Press Enter or use the arrow keys.",hint:"Drag the slice",proof:"4.5 out of 5 on Tripadvisor",nOpen:"Open",nClosed:"Closed",until:"until {0}",opens:"Opens {0}",fh:"Start with a favorite.",up:"Goes well with that",ghost:"Since 1995",won:"That one’s yours.",where:"Order type",loc:"Location",modeL:"Pickup or delivery",pickup:"Pickup",delivery:"Delivery",
open:"Open now until {0}",closed:"Closed now. Opens {0}",today:"today at {0}",tom:"tomorrow at {0}",
bh:"Your pizza, your way.",bp:"Start with our dough and work down the line. Put a topping on the whole pie or just your half.",s1:"Size",s2:"Sauce",s3:"Cheese",s4:"Toppings",
small:"Small",large:"Large",tomato:"Tomato",alfredo:"Alfredo",pesto:"Pesto",bbq:"BBQ",garlic:"Olive oil & garlic",light:"Light",regular:"Regular",extra:"Extra",
topfine:"Pizza sizes are illustrated. Priced like {0}’s online ordering, checked December 24, 2026. The final price is shown when you order.",addbag:"Add to bag",left:"left half",right:"right half",whole:"whole pizza",cheeseonly:"Just cheese. A classic.",
mh:"The whole menu.",mp:"Every dish is made to order. Prices are for the location you picked.",cats:"Menu categories",search:"Search the menu",none:"Nothing matches “{0}” at this location.",from:"from {0}",all:"Show all {0}",choose:"Choose a size",note:"Anything we should know?",noteP:"Well done, no onions, sauce on the side",
brh:"Tem sabor de casa.",brp:"Catupiry on the pizza, pastel from the fryer and an ice-cold Guaraná. The Brazilian side of our menu, for anyone who grew up on it or is about to.",brb:"See all Brazilian dishes",
dh:"Order direct. Pay less.",dp:"Same kitchen, same food. Delivery apps can charge more for each dish, so come straight to us.",app:"Delivery app",us:"Ordering direct",two:"Both dishes",save:"Same two dishes, {0} less.",photos:"Photos of the restaurant",reviews:"Customer reviews",hrs:"Hours, both locations",dfine:"Marlborough menu prices for the same dishes, checked December 23, 2026. Delivery fees, tax and tip not included.",
sh:"Good food for good people.",sp:"That has been the mission since 1995. We welcome everyone in as family and make each dish when you order it.",
moh:"Mouse cake. Not a typo.",mop:"It really does come with a little chocolate mouse on top. Ask anyone who thought we meant mousse.",
th:"From dough to door.",tp:"Build it above, then watch it get made.",tnext:"Next step",trun:"Make my pizza",tre:"Watch again",tf:"Already ordered online?",tfl:"See it under My Orders.",
st:[["The ticket comes in.","The {0} kitchen reads it and reaches for the dough."],["On the pan.","Sauced, topped and ready for the heat."],["In the oven.","Cheese bubbles and the crust turns golden."],["Sliced and boxed.","One last look, then the lid goes on."]],
dDone:["Out the door.","Next stop, your table. Clear some space."],pDone:["Ready for pickup.","Hot and waiting at {0}."],
footLive:"© {0} Classic Pizza Restaurant. Menu checked December 23, 2026; prices may change. Website by DigiTech Advanced AI Solutions.",al:"Food allergy? Please tell us before you order.",nCall:"Call first",holi:"Holiday hours may be different",holiNext:"Holiday hours next. Please call",opensOn:"Opens {0} at {1}",tomo:"tomorrow",shut:"closed",week:"Holiday hours, {0}",
cite1:"Tripadvisor, August 2026",cite2:"Lindsey M, DoorDash, April 2026",cite3:"Jeremy B., Yelp, September 2024",ph:"Two kitchens. One Classic.",dir:"Get directions",pf:"Holiday hours may be different. Please call before you head over.",sun:"Sunday",mt:"Monday to Thursday",fs:"Friday and Saturday",gift:"Gift cards",again:"Watch the intro",foot:"Preview made for Classic Pizza by DigiTech Advanced AI Solutions. Not the restaurant’s live website yet. Menu checked December 23, 2026; prices may change.",
bagT:"Your bag",close:"Close",empty:"Nothing in here yet. That’s easy to fix.",browse:"See the menu",sub:"Subtotal",nit:"{0} items",tax:"Tax, tip and any delivery fee are not included. Online ordering opens in a new tab: add the same dishes there to pay. Your bag stays here.",place:"Order online",real:"Call it in: {0}",off:"Not on {0}’s menu",added:"{0} is in your bag",rem:"Remove one",more:"Add one",byo:"Build your own pizza",
cat:{Pizza:"Pizza",Brazilian:"Brazilian",Calzone:"Calzones",Subs:"Subs & grinders",Platters:"Platters",Pasta:"Pasta",Salads:"Salads",Sides:"Sides",Desserts:"Desserts",Drinks:"Drinks"}},
pt:{
n1:"Monte sua pizza",n2:"Cardápio",n3:"Como é feita",n4:"Endereços",bag:"Sacola",h1:"Puxa uma fatia.",hp:"Pizza estilo grego, feita do zero em Marlborough desde 1995. Agora também na Main Street, em Milford.",c1:"Fazer pedido",c2:"Monte a sua",
grab:"Puxe a fatia. Pressione Enter ou use as setas.",hint:"Arraste a fatia",proof:"4,5 de 5 no Tripadvisor",nOpen:"Aberto",nClosed:"Fechado",until:"até {0}",opens:"Abre {0}",fh:"Comece por um favorito.",up:"Combina com seu pedido",ghost:"Desde 1995",won:"Essa é sua.",where:"Tipo de pedido",loc:"Loja",modeL:"Retirada ou entrega",pickup:"Retirada",delivery:"Entrega",
open:"Aberto agora até {0}",closed:"Fechado agora. Abre {0}",today:"hoje às {0}",tom:"amanhã às {0}",
bh:"Sua pizza, do seu jeito.",bp:"Comece pela nossa massa e vá montando. Coloque o ingrediente na pizza inteira ou só na sua metade.",s1:"Tamanho",s2:"Molho",s3:"Queijo",s4:"Ingredientes",
small:"Pequena",large:"Grande",tomato:"Tomate",alfredo:"Alfredo",pesto:"Pesto",bbq:"Barbecue",garlic:"Azeite e alho",light:"Pouco",regular:"Normal",extra:"Extra",
topfine:"Os tamanhos são ilustrativos. Preços iguais aos do pedido online de {0}, verificados em 24 de dezembro de 2026. O preço final aparece na hora do pedido.",addbag:"Pôr na sacola",left:"metade esquerda",right:"metade direita",whole:"pizza inteira",cheeseonly:"Só queijo. Um clássico.",
mh:"O cardápio completo.",mp:"Tudo é feito na hora. Os preços são da loja que você escolheu.",cats:"Categorias do cardápio",search:"Buscar no cardápio",none:"Nada encontrado para “{0}” nesta loja.",from:"a partir de {0}",all:"Ver todos os {0}",choose:"Escolha o tamanho",note:"Alguma observação?",noteP:"Bem assada, sem cebola, molho à parte",
brh:"Tem sabor de casa.",brp:"Catupiry na pizza, pastel saindo da fritadeira e Guaraná bem gelado. O lado brasileiro do nosso cardápio, para quem cresceu com ele ou vai conhecer agora.",brb:"Ver todos os pratos brasileiros",
dh:"Peça direto. Pague menos.",dp:"A mesma cozinha, a mesma comida. Os aplicativos podem cobrar mais por cada prato, então peça direto com a gente.",app:"App de entrega",us:"Pedindo direto",two:"Os dois pratos",save:"Os mesmos dois pratos, {0} a menos.",photos:"Fotos do restaurante",reviews:"Avaliações de clientes",hrs:"Horário das duas lojas",dfine:"Preços de Marlborough para os mesmos pratos, verificados em 23 de dezembro de 2026. Taxa de entrega, impostos e gorjeta não incluídos.",
sh:"Comida boa para gente boa.",sp:"Essa é a missão desde 1995. Recebemos todo mundo como família e preparamos cada prato na hora do pedido.",
moh:"Mouse cake. Não é erro.",mop:"O bolo vem mesmo com um ratinho de chocolate em cima. Pergunte a quem achou que era mousse.",
th:"Da massa até a mesa.",tp:"Monte a sua lá em cima e veja como ela é feita.",tnext:"Próxima etapa",trun:"Fazer minha pizza",tre:"Ver de novo",tf:"Já pediu pela internet?",tfl:"Veja em My Orders.",
st:[["Chega a comanda.","A cozinha de {0} lê o pedido e já pega a massa."],["Na forma.","Com molho, ingredientes e pronta para o forno."],["No forno.","O queijo borbulha e a borda fica dourada."],["Cortada e na caixa.","Uma última olhada e fechamos a tampa."]],
dDone:["Saiu para entrega.","Próxima parada: sua mesa. Abra espaço."],pDone:["Pronta para retirar.","Quentinha, esperando em {0}."],
footLive:"© {0} Classic Pizza Restaurant. Cardápio verificado em 23 de dezembro de 2026; os preços podem mudar. Site feito pela DigiTech Advanced AI Solutions.",al:"Tem alergia alimentar? Avise antes de fazer o pedido.",nCall:"Ligue antes",holi:"O horário pode mudar no feriado",holiNext:"Horário de feriado a seguir. Ligue antes",opensOn:"Abre {0} às {1}",tomo:"amanhã",shut:"fechado",week:"Horário de feriado, {0}",
cite1:"Tripadvisor, agosto de 2026",cite2:"Lindsey M, DoorDash, abril de 2026",cite3:"Jeremy B., Yelp, setembro de 2024",ph:"Duas cozinhas. Uma Classic.",dir:"Como chegar",pf:"O horário pode mudar em feriados. Ligue antes de sair de casa.",sun:"Domingo",mt:"Segunda a quinta",fs:"Sexta e sábado",gift:"Cartões-presente",again:"Ver a abertura",foot:"Prévia feita para a Classic Pizza pela DigiTech Advanced AI Solutions. Ainda não é o site oficial do restaurante. Cardápio verificado em 23 de dezembro de 2026; os preços podem mudar.",
bagT:"Sua sacola",close:"Fechar",empty:"Ainda não tem nada aqui. Fácil de resolver.",browse:"Ver o cardápio",sub:"Subtotal",nit:"{0} itens",tax:"Impostos, gorjeta e taxa de entrega não incluídos. O pedido online abre em outra aba: adicione os mesmos pratos lá para pagar. Sua sacola continua aqui.",place:"Pedir online",real:"Pedir por telefone: {0}",off:"Não tem no cardápio de {0}",added:"{0} está na sacola",rem:"Tirar um",more:"Adicionar um",byo:"Pizza montada por você",
cat:{Pizza:"Pizza",Brazilian:"Brasileiros",Calzone:"Calzones",Subs:"Subs e grinders",Platters:"Pratos",Pasta:"Massas",Salads:"Saladas",Sides:"Porções",Desserts:"Sobremesas",Drinks:"Bebidas"}}};
const LOC={mar:{n:"Marlborough",a:"72 Hosmer St, Marlborough, MA 01752",p:"508-485-6999",o:"https://order.foodtecsolutions.com/ordering/classicpizza1/intro"},mil:{n:"Milford",a:"179 Main St, Milford, MA 01757",p:"508-473-1119",o:"https://order.foodtecsolutions.com/ordering/classicpizza1-milford/intro"}};
const LIVE=/*LIVE*/false;// true only in the build for the restaurant's own address
const HRS=[[11,22],[10,22],[10,22],[10,22],[10,22],[10,23],[10,23]];
// Days with their own hours: [opens, closes] on a 24 hour clock, 0 for closed. From classicpizza1.com, checked December 24, 2026.
// A holiday that is not listed here never says "Open". The sign asks people to call instead.
const DAYS={"2026-12-24":{mar:[10,18]},"2026-12-25":{mar:0}};
const KEY="classic-pizza";let S={loc:"mar",mode:"pickup",lang:/^pt/i.test(navigator.language)?"pt":"en",bag:[]};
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
const still=matchMedia("(prefers-reduced-motion:reduce)"),phone=matchMedia("(max-width:860px)");
const TK=Object.keys(TOPS);
// Pictures load when they are first needed. img() gives the picture if it is ready, or null and calls back later.
// A picture that fails or hangs is tried again by itself, a little later each time, and at once when the phone is back online.
const IM={};let VER=0;
function load(i){const e=new Image(),bad=()=>{clearTimeout(i.t);e.onload=e.onerror=null;e.removeAttribute("src");i.k++;i.t=i.k<9&&setTimeout(()=>load(i),Math.min(30000,500*2**i.k))};
 e.onload=()=>{clearTimeout(i.t);i.el=e;i.ok=1;VER++;const L=[...i.cbs];i.cbs.clear();L.forEach(f=>f())};e.onerror=bad;i.t=setTimeout(bad,9000+4000*i.k);e.src="media/"+i.n}
function img(n,cb){let i=IM[n];if(!i){i=IM[n]={n,k:0,ok:0,cbs:new Set};load(i)}if(i.ok)return i.el;cb&&i.cbs.add(cb);return null}
const wake=()=>{if(!document.hidden)for(const n in IM){const i=IM[n];if(!i.ok&&i.k){clearTimeout(i.t);i.k=1;load(i)}}};addEventListener("online",wake);addEventListener("pageshow",wake);document.addEventListener("visibilitychange",wake);
const redo=e=>{const n=+(e.dataset.k||0);if(n<6&&!/^data:/.test(e.src)){e.dataset.k=n+1;setTimeout(()=>{const s=e.src;e.removeAttribute("src");e.src=s},1000*2**n)}};
document.addEventListener("error",e=>{if(e.target.tagName=="IMG")redo(e.target)},true);$$("img").forEach(e=>{if(e.src&&e.complete&&!e.naturalWidth)redo(e)});
// Small copies of every sauce and topping are part of the page itself, so there is always a pizza in the pan, whatever the signal.
const MB=new Image(),MT=new Image(),SAU=["tomato","alfredo","pesto","bbq","garlic"];MB.src="{{mini}}";MT.src=getComputedStyle(document.documentElement).getPropertyValue("--mt").trim().slice(4,-1).replace(/["']/g,"");
const crumbs=cb=>{const i=img("tops.webp",cb);if(i)document.documentElement.style.setProperty("--tops",'url("media/tops.webp")');return i||(MT.naturalWidth?MT:null)};
// One scale for both sizes: a topping is as big on a small pizza as on a large one, so a small simply holds fewer.
const RL=206.9,RS=RL*.7,rad=o=>o.size?RL:RS,baseOf=(o,raw)=>raw?`raw_${o.sauce}.webp`:`${o.size?"l":"s"}_${o.sauce}_${o.cheese}.webp`;
function pieces(o,k){const j=TK.indexOf(k),R=rad(o),n=o.size?TOPS[k][2]:Math.max(5,Math.round(TOPS[k][2]*.55)),s=TOPS[k][3]*1.12,L=[];
 for(let i=0;i<n;i++){const q=Math.min(R*.75*Math.sqrt((i+.35+j*.37%1*.6)/n)+3,R*.88-s),a=(j%2?-1:1)*i*2.39996+j*1.93+.4,x=q*Math.cos(a)+7*Math.cos(i*5.3+j),y=q*Math.sin(a)+7*Math.sin(i*4.1+j*2);if(o.tops[k]=="l"&&x>-8||o.tops[k]=="r"&&x<8)continue;L.push({k,j,i,x,y,s,a:((i*73+j*31)%76-38)*Math.PI/180})}return L}
function dab(c,A,p,px,e=1){const u=1-e,s=p.s*(1+u*.55);c.save();c.globalAlpha=Math.min(1,e*2.2);c.shadowColor="#2a0a00b0";c.shadowBlur=(4+u*18)*px;c.shadowOffsetY=(2.6+u*24)*px;c.translate(p.x,p.y-u*42);c.rotate(p.a);const z=A.naturalWidth/3;c.drawImage(A,p.i%3*z,p.j*z,z,z,-s,-s,2*s,2*s);c.restore()}
// the whole pizza seen from above, centred on 0,0. skip: a topping that is still landing
function top(c,o,px,cb,{skip,raw}={}){const R=rad(o),n=baseOf(o,raw),B=img(n,cb),A=Object.keys(o.tops).length?crumbs(cb):1;
 if(B)raw?c.drawImage(B,-R*1.03,-R*1.03,R*2.06,R*2.06):c.drawImage(B,-240,-240,480,480);
 else{// not here yet: the same pizza from a picture we already have, drawn at the right size, else the copy inside the page
  let m=null,z=1;for(const y of[o.cheese,"regular","light","extra"])for(const s of[o.size,1-o.size]){const k=IM[baseOf({size:s,sauce:o.sauce,cheese:y})];if(!m&&k?.ok){m=k.el;z=240*R/(s?RL:RS)}}
  if(m)c.drawImage(m,-z,-z,2*z,2*z);else{if(!MB.naturalWidth)return false;const g=MB.naturalHeight;z=240*R/RL;c.drawImage(MB,SAU.indexOf(o.sauce)*g,0,g,g,-z,-z,2*z,2*z)}}
 if(A)for(const k in o.tops)if(k!=skip)for(const p of pieces(o,k))dab(c,A,p,px);return true}
function fit(cv,css,n=480){const w=Math.max(1,Math.round(css*Math.min(devicePixelRatio||1,2)));if(cv.width!=w)cv.width=cv.height=w;const c=cv.getContext("2d");c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,w);c.setTransform(w/n,0,0,w/n,w/2,w/2);return[c,w/n]}
const icon=k=>`<i class="ic" style="background-position:0 ${TK.indexOf(k)/(TK.length-1)*100}%"></i>`;
const topName=k=>TOPS[k][S.lang=="pt"?1:0];
function describe(o){const a=[t(o.size?"large":"small")];if(o.sauce!="tomato")a.push(t(o.sauce));if(o.cheese!="regular")a.push(t("s3")+": "+t(o.cheese).toLowerCase());
 for(const k in o.tops)a.push(topName(k)+(o.tops[k]=="a"?"":" ("+t(o.tops[k]=="l"?"left":"right")+")"));return a.join(", ")}

/* ---------- menu ---------- */
const BR=/catupiry|portuguesa|tropical|^california$|moda da casa|carne de sol|romeu|brazilian|frango pass|costela|pastel|kib[ie]|espetinho|coxinha|bolinho|manjubinha|lombinho|picanha|^x-|guarana|plantains|yuca/i;
const TAB={Pizza:["Pizza"],Brazilian:null,Calzone:["Calzone"],Subs:["Subs","Grinders","Griddle","Clubs"],Platters:["Platters"],Pasta:["Pasta"],Salads:["Salads"],Sides:["Sides"],Desserts:["Desserts"],Drinks:["Drinks","Chips"]};
const pr=(m,loc=S.loc)=>m[loc=="mar"?4:5],find=(c,n)=>M.findIndex(m=>m[0]==c&&m[2]==n);
const isBR=m=>BR.test(m[2])||m[1]=="Brazilian Burgers";let tab="Pizza",showAll=false;
const zn=n=>n=="Small"?t("small"):n=="Large"?t("large"):n;
const price=m=>{const p=pr(m);return p.length>1?p.map(x=>`${esc(zn(x[0]))} ${usd(x[1])}`).join(" · "):(p[0][0]&&p[0][0]!="Large"?esc(zn(p[0][0]))+" ":"")+usd(p[0][1])};
function drawMenu(){const q=$("#q").value.trim(),n=x=>x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,""),k=n(q);
 $("#tabs").innerHTML=Object.keys(TAB).map(c=>`<button data-tab="${c}" aria-pressed="${!q&&c==tab}">${esc(t("cat")[c])}</button>`).join("");
 const L=M.map((m,i)=>[m,i]).filter(([m])=>pr(m)&&(q?n(m[2]+" "+m[3]+" "+m[1]).includes(k):tab=="Brazilian"?isBR(m):TAB[tab].includes(m[0])));
 const CUT=innerWidth>860?12:4,more=L.length>CUT+2&&!showAll&&!q?L.length:0;if(more)L.length=CUT;
 const G={};for(const x of L)(G[q||tab=="Brazilian"?x[0][0]:x[0][1]]??=[]).push(x);
 const one=Object.keys(G).length<2;
 $("#items").innerHTML=L.length?Object.entries(G).map(([g,a])=>(one?"":`<h3>${esc(g)}</h3>`)+`<div class="grid">`+a.map(([m,i])=>`<div class="item"><b>${esc(m[2])}</b><button class="add" data-add="${i}" aria-label="${esc(t("addbag")+": "+m[2])}">+</button>${m[3]?`<p>${esc(m[3])}</p>`:""}<em>${price(m)}</em></div>`).join("")+"</div>").join("")+(more?`<p class="more"><button class="btn o" id="more">${esc(t("all",more))}</button></p>`:""):`<p class="lead">${esc(t("none",q))}</p>`}
// a shorter list must not leave you in another part of the page: go back to where the list starts
function listTop(){const T=$(".tools"),i=$("#items").getBoundingClientRect().top,bar=getComputedStyle(T).position=="sticky"?$("header").offsetHeight+T.offsetHeight:$("header").offsetHeight;if(i<bar-2)scrollBy({top:i-bar,behavior:"instant"})}
function choose(i){const m=M[i],p=pr(m);if(!p)return toast(t("off",LOC[S.loc].n));let z=0;const d=$("#pick");
 d.innerHTML=`<button class="x" data-close aria-label="${esc(t("close"))}">×</button><h2 id="pickT">${esc(full(m))}</h2>${m[3]?`<p>${esc(m[3])}</p>`:"<p></p>"}${p.length>1?`<div class="opts" role="group" aria-label="${esc(t("choose"))}">${p.map((x,j)=>`<button class="opt" data-z="${j}" aria-pressed="${!j}">${esc(zn(x[0]))} <span>${usd(x[1])}</span></button>`).join("")}</div>`:""}<label for="nt">${esc(t("note"))}</label><textarea id="nt" maxlength="140" placeholder="${esc(t("noteP"))}"></textarea><button class="btn" id="go"></button>`;
 const lab=()=>$("#go").textContent=t("addbag")+" · "+usd(p[z][1]);lab();
 d.querySelectorAll("[data-z]").forEach(b=>b.onclick=()=>{z=+b.dataset.z;d.querySelectorAll("[data-z]").forEach(x=>x.setAttribute("aria-pressed",x==b));lab()});
 $("#go").onclick=()=>{put({i:[m[0],m[1],m[2]],z:p[z][0],note:$("#nt").value.trim()});d.close();toast(t("added",full(m)))};d.showModal()}

/* ---------- bag ---------- */
const same=(a,b)=>JSON.stringify({...a,q:0})==JSON.stringify({...b,q:0});
function put(x){const e=S.bag.find(y=>same(x,y));e?e.q=Math.min(e.q+1,50):S.bag.push({...x,q:1});save();drawBag()}
const cost=o=>{const z=o.size,P=PRICE.step[z];let c=pr(M[find("Pizza","Cheese")])[z][1],h=o.sauce=="garlic"?4:0;
 for(const[k,s]of Object.entries(o.tops))h+=(s=="a"?2:1)*(k=="chicken"?2:1);
 for(let i=0;i<Math.ceil(h/2);i++)c+=P[Math.min(i,3)];
 if(["alfredo","pesto","bbq"].includes(o.sauce))c+=PRICE.sauce[z];if(o.cheese=="extra")c+=PRICE.cheese[z];return Math.round(c*100)/100};
const full=([c,g,n])=>{const w=g=="Slice"?(S.lang=="pt"?"fatia":"slice"):c=="Pizza"&&g=="Pizza"?"pizza":c=="Calzone"&&!/calzone/i.test(n)?"calzone":"";return!w?n:S.lang=="pt"?w[0].toUpperCase()+w.slice(1)+" "+n:n+" "+w};
function info(x){if(x.b)return{n:t("byo"),d:describe(x.b),p:cost(x.b)};
 const m=M.find(m=>m[0]==x.i[0]&&m[1]==x.i[1]&&m[2]==x.i[2]),p=m&&pr(m),s=p&&p.find(y=>y[0]==x.z);return{n:full(x.i),d:[zn(x.z),x.note].filter(Boolean).join(" · "),p:s?s[1]:null}}
const UP=[["Sides","Garlic Bread w/Cheese"],["Desserts","Mouse Cake"],["Drinks","Guarana"]];
function upsell(){const L=UP.map(([c,n])=>find(c,n)).filter(i=>pr(M[i])&&!S.bag.some(x=>x.i&&x.i[2]==M[i][2]));return L.length?`<div class="up"><b>${esc(t("up"))}</b>${L.map(i=>`<button data-quick="${i}">${esc(M[i][2].replace("Guarana","Guaraná").replace("w/C","w/ C"))} <span>+ ${usd(pr(M[i])[0][1])}</span></button>`).join("")}</div>`:""}
function drawBag(){const L=S.bag.map(info),n=S.bag.reduce((a,x)=>a+x.q,0),sum=L.reduce((a,x,i)=>a+(x.p??0)*S.bag[i].q,0);
 $("#count").textContent=n;
 $("#bagL").innerHTML=L.length?L.map((x,i)=>`<div class="ln ${x.p==null?"off":""}"><b>${esc(x.n)}</b><b>${x.p==null?"":usd(x.p*S.bag[i].q)}</b><p>${esc(x.p==null?t("off",LOC[S.loc].n):x.d)}</p><div class="qty"><button data-q="${i},-1" aria-label="${esc(t("rem")+": "+x.n)}">−</button><span>${S.bag[i].q}</span><button data-q="${i},1" aria-label="${esc(t("more")+": "+x.n)}" ${x.p==null?"disabled":""}>+</button></div></div>`).join("")+upsell()+`<p class="fine al">${esc(t("al"))}</p>`:`<p class="lead">${esc(t("empty"))}</p>`;
 $("#bagF").innerHTML=L.length?`<p><b>${esc(t(S.mode))}</b> · ${LOC[S.loc].a.replace("MA ","MA&nbsp;")}</p><div class="sum"><span>${esc(t("sub"))}${n>1?` <small>${esc(t("nit",n))}</small>`:""}</span><span>${usd(sum)}</span></div><p class="fine">${esc(t("tax"))}</p><a class="btn" id="place" target="_blank" rel="noopener" href="${LOC[S.loc].o}">${esc(t("place"))}</a><a class="btn o" href="tel:+1${LOC[S.loc].p.replace(/-/g,"")}">${esc(t("real",LOC[S.loc].p))}</a>`:`<a class="btn" href="#menu" data-close>${esc(t("browse"))}</a>`}

/* ---------- builder ---------- */
const B={size:1,sauce:"tomato",cheese:"regular",tops:{pepperoni:"a",mushroom:"l",olive:"r"}};
if(S.b&&SAUCE[S.b.sauce]&&S.b.tops&&Object.keys(S.b.tops).every(k=>TOPS[k]))Object.assign(B,S.b);
const SW={tomato:"#c2391a",alfredo:"#f3e4bd",pesto:"#5f7d22",bbq:"#5e1c0b",garlic:"#e6b04c"};
const plus=(x,y)=>{const d=cost({...B,...x})-cost({...B,...y});return d>.004?` <small>+${usd(d)}</small>`:""};
function drawBuild(anim){const opt=(el,k,v)=>$(el).innerHTML=v.map(([a,b])=>`<button class="opt" data-b="${k},${a}" aria-pressed="${String(B[k])==String(a)}">${b}</button>`).join("");
 const c=pr(M[find("Pizza","Cheese")]);opt("#oSize","size",[["small",26],["large",37]].map(([n,d],i)=>[i,`<i style="--d:${d}px"></i><span><b>${esc(t(n))}</b><span>${usd(c[i][1])}</span></span>`]));
 opt("#oSauce","sauce",Object.keys(SAUCE).map(k=>[k,`<span class="sw" style="background:${SW[k]}"></span>`+esc(t(k))+plus({sauce:k},{sauce:"tomato"})]));opt("#oCheese","cheese",["light","regular","extra"].map(k=>[k,esc(t(k))+plus({cheese:k},{cheese:"regular"})]));
 $("#oTops").innerHTML=Object.keys(TOPS).map(k=>`<div class="top ${B.tops[k]?"on":""}"><button data-top="${k}" aria-pressed="${!!B.tops[k]}">${icon(k)}${esc(topName(k))}</button><span class="half" role="group" aria-label="${esc(topName(k))}">${[["l","left"],["a","whole"],["r","right"]].map(([h,w])=>`<button class="${h}" data-half="${k},${h}" aria-label="${esc(t(w))}" aria-pressed="${B.tops[k]==h}"><i></i></button>`).join("")}</span></div>`).join("");
 S.b=B;save();if(!tk.run&&!tk.s){tk.o=structuredClone(B);if(built){tShown="";drawTrack()}}pcv.setAttribute("aria-label",describe(B));if(!anim)pan();if(document.documentElement.classList.contains("rdy"))img(baseOf({...B,size:1-B.size}));$("#bPrice").textContent=usd(cost(B));const n=Object.keys(B.tops).length;$("#bDesc").textContent=t(B.size?"large":"small")+". "+(n?Object.keys(B.tops).slice(0,2).map(topName).join(", ")+(n>2?" +"+(n-2):""):t("cheeseonly"))}
// The pan on the counter. from: the size it is changing from, q: 0 to 1 of that change, drop/ms: a topping that is landing
const pcv=$("#pan canvas:last-child");let shown=null,fid=0;
function ring(c,o,a){if(a<=0)return;const R=rad({size:o.size?0:1})*1.086;c.save();c.globalAlpha=a;c.strokeStyle="#fff";c.lineWidth=2.4;c.setLineDash([9,9]);c.shadowColor="#000";c.shadowBlur=6;c.beginPath();c.arc(0,0,R,0,7);c.stroke();c.setLineDash([]);
 const u=480/(pcv.clientWidth||320),f=14*u;c.font=`700 ${f}px "DM Sans",sans-serif`;const w=t(o.size?"small":"large"),W=c.measureText(w).width+f*1.5,y=o.size?-R:R-f*.35;c.shadowBlur=0;c.globalAlpha=Math.min(1,a*1.6);c.fillStyle="#15110f";c.beginPath();c.roundRect?c.roundRect(-W/2,y-f*.85,W,f*1.7,f):c.rect(-W/2,y-f*.85,W,f*1.7);c.fill();c.fillStyle="#fff";c.textAlign="center";c.textBaseline="middle";c.fillText(w,0,y+1);c.restore()}
const again=()=>pan();
function pan({from,q=1,drop,ms,ghost}={}){const css=pcv.clientWidth||320,[c,px]=fit(pcv,css);
 const R=rad(B)*1.086;let ok;
 const pie=(o,z,a)=>{c.save();c.globalAlpha=a;c.scale(z,z);c.save();c.shadowColor="#000c";c.shadowBlur=26*px;c.shadowOffsetY=17*px;c.fillStyle="#1a1412";c.beginPath();c.arc(0,0,rad(o)*1.07,0,7);c.fill();c.restore();
  if(a<1||z!=1){const k=o===B?"new":"old",f=pan[k]??=document.createElement("canvas");if(f.key!=JSON.stringify([o,px,VER])){const[d]=fit(f,480*px/Math.min(devicePixelRatio||1,2));if(top(d,o,px,again))f.key=JSON.stringify([o,px,VER])}c.globalAlpha=a;c.drawImage(f,-240,-240,480,480);ok=true}
  else ok=top(c,o,px,again,{skip:drop});c.restore()};
 if(from!=null&&q<1){const o={...B,size:from},zn=rad(B)/rad(o),e=1-Math.pow(1-q,3)*Math.cos(q*5.2),z=1+(zn-1)*e;pie(o,z,1);pie(B,z/zn,Math.min(1,q*1.6))}else pie(B,1,1);
 if(drop){const A=crumbs();if(A)for(const p of pieces(B,drop)){const e=Math.max(0,Math.min(1,(ms-(p.i<7?p.i*45+430:150+p.i*26))/(p.i<7?120:260)));if(e)dab(c,A,p,px,p.i<7?.8+.2*e:1-(1-e)**3)}}
 ring(c,B,ghost??(B.size?0:.62));shown=ok}
const run=(ms,f)=>{const id=++fid,t0=performance.now(),g=n=>{if(id!=fid)return;const m=n-t0;f(Math.min(m,ms));m<ms?requestAnimationFrame(g):pan()};requestAnimationFrame(g)};
function resize(from){if(still.matches||!shown)return pan();run(B.size?1700:760,m=>pan({from,q:Math.min(1,m/680),ghost:B.size?Math.min(1,(1700-m)/500)*.8:Math.min(.62,m/900)}))}
// The pieces you tap leave the tile and land on the pizza.
function fall(k,box){if(still.matches||!shown)return pan();const P=pcv.getBoundingClientRect(),u=P.width/480,seen=P.bottom>60&&P.top<innerHeight;
 if(seen&&box)for(const p of pieces(B,k).filter(p=>p.i<7)){const s=p.s*u*2,e=document.createElement("i");e.className="ic fly";e.style.cssText=`width:${s}px;height:${s}px;background-position:${p.i%3*50}% ${p.j/(TK.length-1)*100}%`;document.body.append(e);
  const x0=box.left+box.width/2-s/2,y0=box.top+box.height/2-s/2,x1=P.left+P.width/2+p.x*u-s/2,y1=P.top+P.height/2+p.y*u-s/2,z=box.width/s,f=(x,y,r,z)=>`translate(${x}px,${y}px) rotate(${r}rad) scale(${z})`;
  e.animate([{transform:f(x0,y0,0,z),opacity:0},{opacity:1,offset:.12},{transform:f((x0+x1)/2,Math.min(y0,y1)-26+(y0-y1)*.18,p.a+2.4,Math.max(1.5,z)),offset:.56},{transform:f(x1,y1,p.a+6.2832,1),opacity:1}],{duration:470,delay:p.i*45,easing:"cubic-bezier(.35,.1,.5,1)",fill:"both"}).finished.then(()=>e.remove(),()=>e.remove())}
 run(1050,ms=>pan({drop:B.tops[k]?k:0,ms}))}
const refocus=s=>{const e=$(s);e&&e.focus({preventScroll:true})};

/* ---------- tracker ---------- */
const SCN=["order","pan","oven","box","door"],QD=/*QUADS*/{},TINT={pan:"#ffe6cc",oven:"#ffc88e",box:"#ffe9cf"};let built=0;
let tk={s:0,at:0,run:0,o:{size:1,sauce:"tomato",cheese:"regular",tops:{pepperoni:"a"}}},tShown="";const STEP=6000;
// The room is filmed; the pizza in it is the one you built, laid into the shot with the camera's own perspective.
// Lays the flat pizza F down in the scene. Drawn row by row rather than with a 3D style, so every browser puts it in the same place.
function tilt(cv,F,q,S){const l=q[3][0],r=q[2][0],y0=q[0][1],y1=q[2][1],d=Math.min(devicePixelRatio||1,2)*1.09,W=Math.max(2,Math.round(S*(r-l)*d)),H=Math.max(2,Math.round(S*(y1-y0)*d)),k=(q[1][0]-q[0][0])/(r-l),N=F.width,v=t=>N*t/(k+t*(1-k)),P=x=>(x*100).toFixed(3)+"%";
 Object.assign(cv.style,{left:P(l),top:P(y0),width:P(r-l),height:P(y1-y0)});cv.width=W;cv.height=H;const c=cv.getContext("2d");c.imageSmoothingQuality="high";for(let y=0;y<H;y++){const w=(k+(1-k)*(y+.5)/H)*W,s=v(y/H);c.drawImage(F,0,s,N,v((y+1)/H)-s,(W-w)/2,y,w,1)}}
const flat=document.createElement("canvas");
function scenes(){const st=$("#stage");if(!built)return;if(!st.children.length)st.innerHTML=SCN.map((n,i)=>`<div class="sc ${n=="oven"?"hot":""}"><div class="cam"><img src="media/t-${n}.webp" alt="">${QD[n]?"<canvas></canvas>".repeat(n=="oven"?2:1):""}</div>${n=="box"?'<div class="steam"><i></i><i></i><i></i></div>':""}</div>`).join("");
 [...st.children].forEach((e,i)=>{const n=SCN[i];e.classList.toggle("on",i==tk.s);if(!QD[n])return;const cvs=e.querySelectorAll("canvas"),o=tk.o,z=RL/rad(o);
  cvs.forEach((cv,j)=>{const raw=n=="pan"||n=="oven"&&!j,css=460;cv.classList.toggle("bake",j==1);const[c]=fit(flat,css,2*RL),px=flat.width/(2*RL);c.save();c.beginPath();c.arc(0,0,RL*.984,0,7);c.clip();c.scale(z,z);const ok=top(c,o,px*z,scenes,{raw});c.scale(1/z,1/z);
   c.globalCompositeOperation="multiply";c.fillStyle=TINT[n];c.fillRect(-RL,-RL,2*RL,2*RL);const g=c.createLinearGradient(0,-RL,0,RL);g.addColorStop(0,n=="oven"?"#fff":"#d8c4b4");g.addColorStop(.6,"#fff");g.addColorStop(1,n=="oven"?"#e0a878":"#efe0d0");c.fillStyle=g;c.fillRect(-RL,-RL,2*RL,2*RL);
   if(n=="box"){c.globalCompositeOperation="source-over";c.strokeStyle="#4a1f0899";c.lineWidth=2.6;for(let i=0;i<4;i++){const a=i*Math.PI/4+.2;c.beginPath();c.moveTo(-RL*.98*Math.cos(a),-RL*.98*Math.sin(a));c.lineTo(RL*.98*Math.cos(a),RL*.98*Math.sin(a));c.stroke()}}c.restore();if(ok)tilt(cv,flat,QD[n],st.clientWidth)})})}
function drawTrack(){const s=tk.s,k=s+S.lang+S.mode+S.loc+tk.run;const el=$("#steps");if(!el.children.length)el.innerHTML="<li></li>".repeat(5);
 [...el.children].forEach((li,i)=>{li.className=i<s||s==4?"done":"";li.style.setProperty("--p",i<s||s==4?"100%":i==s&&tk.run?Math.min(100,(Date.now()-tk.at)/STEP*100)+"%":"0%")});
 if(k!=tShown){tShown=k;scenes();const w=s<4?t("st")[s]:t(S.mode=="delivery"?"dDone":"pDone");$("#stage").dataset.s=s;$("#stage").setAttribute("aria-label",w[0]+" "+describe(tk.o));$("#now").textContent=w[0];$("#nowp").textContent=w[1].replace("{0}",s==4?LOC[S.loc].a:LOC[S.loc].n);$("#tRun").textContent=t(tk.run||s?"tre":"trun");$("#tNext").disabled=s==4}}
function go(s,run=tk.run){tk.s=Math.min(4,s);tk.at=Date.now();tk.run=tk.s==4?0:run;tShown="";drawTrack()}
setInterval(()=>{if(!tk.run)return;Date.now()-tk.at>=STEP?go(tk.s+1):drawTrack()},400);

/* ---------- hours ---------- */
const holiday=(y,m,d,w)=>{const k=m*100+d;if([101,704,1224,1225,1231].includes(k)||m==11&&w==4&&d>21&&d<29)return true;
 const a=y%19,b=Math.floor(y/100),c=y%100,h=(19*a+b-(b>>2)-Math.floor((b-Math.floor((b+8)/25)+1)/3)+15)%30,l=(32+2*(b%4)+2*(c>>2)-h-c%4)%7,n=Math.floor((a+11*h+22*l)/451),q=h+l-7*n+114;return m==Math.floor(q/31)&&d==q%31+1/* Easter */};
const ny=()=>Object.fromEntries(new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"numeric",hourCycle:"h23"}).formatToParts(new Date()).map(x=>[x.type,+x.value]));
// the plan for one day at one kitchen: [opens, closes], 0 closed, null not known
function plan(n,i,loc=S.loc){const u=new Date(Date.UTC(n.year,n.month-1,n.day+i)),y=u.getUTCFullYear(),m=u.getUTCMonth()+1,d=u.getUTCDate(),w=u.getUTCDay(),s=DAYS[u.toISOString().slice(0,10)];return{u,h:s&&loc in s?s[loc]:holiday(y,m,d,w)?null:HRS[w],own:!!(s&&loc in s)}}
const cap=x=>x[0].toUpperCase()+x.slice(1),hr=x=>S.lang=="pt"?x+"h":(x%12||12)+(x<12?" AM":" PM"),dayName=(u,o)=>new Intl.DateTimeFormat(S.lang=="pt"?"pt-BR":"en-US",{timeZone:"UTC",...o}).format(u);
function status(){const n=ny(),h=n.hour+n.minute/60,T0=plan(n,0).h,on=!!T0&&h>=T0[0]&&h<T0[1];let w="";
 if(T0===null)w=t("holi");else if(on)w=t("until",hr(T0[1]));else for(let i=T0&&h<T0[0]?0:1;i<9;i++){const g=plan(n,i);if(g.h===null){w=t("holiNext");break}if(g.h){w=i?t("opensOn",i==1?t("tomo"):dayName(g.u,{weekday:"long"}),hr(g.h[0])):t("opens",t("today",hr(g.h[0])));break}}
 $("#neon").classList.toggle("on",on);$("#neon").textContent=t(T0===null?"nCall":on?"nOpen":"nClosed");$("#until").textContent=w;$("#status").textContent=LOC[S.loc].a;
 const L=Object.keys(LOC).map(k=>{const D=[];for(let i=0;i<8;i++){const g=plan(n,i,k);if(g.own)D.push(cap(dayName(g.u,{weekday:"long",month:"long",day:"numeric"}))+": "+(g.h?(S.lang=="pt"?hr(g.h[0])+" às "+hr(g.h[1]):hr(g.h[0])+" to "+hr(g.h[1])):t("shut")))}return D.length?`<b>${esc(t("week",LOC[k].n))}</b> <br>${D.map(esc).join("<br>")}`:""}).filter(Boolean);
 $("#own").innerHTML=L.map(x=>`<span>${x}</span>`).join("");$("#own").hidden=!L.length}

/* ---------- draw everything ---------- */
function all(){document.documentElement.lang=S.lang=="pt"?"pt-BR":"en";$$("[data-t]").forEach(e=>e.textContent=t(e.dataset.t));$$("[data-ta]").forEach(e=>e.setAttribute("aria-label",t(e.dataset.ta)));$$("[data-tp]").forEach(e=>e.placeholder=t(e.dataset.tp));
 for(const k of["lang","loc","mode"])$$(`[data-${k}]`).forEach(b=>b.setAttribute("aria-pressed",b.dataset[k]==S[k]));
 const BL=[["Pizza","Chicken Catupiry"],["Pizza","Portuguesa"],["Calzone","Picanha"],["Platters","Frango Passarinho"],["Sides","Meat Pastel"],["Drinks","Guarana"]];
 $("#brList").innerHTML=BL.map(([c,n])=>{const i=find(c,n),m=M[i];return`<li><div><b>${esc(n.replace("Guarana","Guaraná"))}${c=="Calzone"?" calzone":c=="Pizza"?" pizza":""}</b>${c=="Pizza"?`<p>${esc(m[3])}</p>`:""}</div><span>${pr(m).length>1?esc(t("from",usd(Math.min(...pr(m).map(x=>x[1]))))):usd(pr(m)[0][1])}</span><button class="add" data-add="${i}" aria-label="${esc(t("addbag")+": "+n)}">+</button></li>`}).join("");
 const FV=[["Pizza","California","p1"],["Salads","Chicken Caesar","p2"],["Platters","Chicken Tenders","p4"],["Salads","Antipasto","p3"]];
 FV.forEach(([c,n],j)=>{const m=M[find(c,n)],p=pr(m),li=$$(".fav li")[j];li.querySelector("b").textContent=n;li.querySelector("span").textContent=p.length>1?t("from",usd(p[0][1])):usd(p[0][1]);const b=li.querySelector("button");b.dataset.add=find(c,n);b.setAttribute("aria-label",t("addbag")+": "+n)});
 const CMP=[["Grilled Beef Brazilian",29.99,24.99],["Chicken & Broccoli Alfredo",19.98,17.99]],tot=c=>CMP.reduce((a,x)=>a+x[c],0);
 $("#bars").innerHTML=[["app",1],["us",2]].map(([k,c])=>`<div class="slip rise ${k}"><h3>${esc(t(k))}</h3><ul>${CMP.map(x=>`<li><span>${esc(x[0])}</span><b>${usd(x[c])}</b></li>`).join("")}</ul><p class="sumr"><span>${esc(t("two"))}</span><b>${usd(tot(c))}</b></p></div>`).join("");$("#save").textContent=t("save",usd(tot(1)-tot(2)));
 $("#pl").innerHTML=Object.entries(LOC).map(([k,l])=>`<div class="place"><h3>${l.n}</h3><p>${l.a.replace(", ","<br>").replace("MA ","MA&nbsp;")}</p><a class="big" href="tel:+1${l.p.replace(/-/g,"")}">${l.p}</a><a class="btn" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Classic Pizza "+l.a)}" aria-label="${esc(t("dir")+": "+l.n)}">${esc(t("dir"))}</a></div>`).join("");
 $("#hrs").setAttribute("aria-label",t("hrs"));$("#hrs").innerHTML=(S.lang=="pt"?["11h às 22h","10h às 22h","10h às 23h"]:["11 AM to 10 PM","10 AM to 10 PM","10 AM to 11 PM"]).map((h,i)=>`<div><dt>${t(["sun","mt","fs"][i])}</dt><dd>${h}</dd></div>`).join("");
 $("#mine").href=LOC[S.loc].o.replace("intro","account/my-orders");$("#topfine").textContent=t("topfine",LOC[S.loc].n);$("#foot").textContent=t(LIVE?"footLive":"foot",new Date().getFullYear());
 $("#mouseAdd").textContent=t("addbag")+" · "+usd(pr(M[find("Desserts","Mouse Cake")])[0][1]);
 drawMenu();drawBuild();drawBag();drawTrack();status()}
document.addEventListener("click",e=>{const b=e.target.closest("button,a");if(!b)return;const d=b.dataset;
 if(d.lang||d.loc||d.mode){for(const k of["lang","loc","mode"])if(d[k])S[k]=d[k];save();all()}
 else if(d.tab){tab=d.tab;showAll=false;$("#q").value="";drawMenu();listTop();refocus(`[data-tab="${tab}"]`);const x=$(`[data-tab="${tab}"]`),P=x.parentNode;P.scrollTo({left:x.offsetLeft-P.offsetLeft-(P.clientWidth-x.offsetWidth)/2,behavior:still.matches?"instant":"smooth"})}
 else if(d.add)choose(+d.add);
 else if(d.quick){const m=M[+d.quick];put({i:[m[0],m[1],m[2]],z:pr(m)[0][0],note:""});$("#bag .x").focus()}
 else if(d.b){const[k,v]=d.b.split(",");const was=B.size;B[k]=k=="size"?+v:v;const z=B.size!=was;drawBuild(z);if(z)resize(was);refocus(`[data-b="${d.b}"]`)}
 else if(d.top){const add=!B.tops[d.top];add?B.tops[d.top]="a":delete B.tops[d.top];const box=b.querySelector(".ic").getBoundingClientRect();drawBuild(add);if(add)fall(d.top,box);refocus(`[data-top="${d.top}"]`)}
 else if(d.half){const[k,h]=d.half.split(",");B.tops[k]=h;fid++;drawBuild();refocus(`[data-half="${d.half}"]`)}
 else if(d.q){const[i,n]=d.q.split(",").map(Number),x=S.bag[i];x.q+=n;if(x.q<1)S.bag.splice(i,1);else x.q=Math.min(x.q,50);save();drawBag();refocus(`[data-q="${d.q}"]`)}
 else if(b.id=="more"){const n=$$("#items .item").length;showAll=true;drawMenu();$$("#items .add")[n].focus({preventScroll:true})}
 else if(b.id=="tRun"){tk.o=structuredClone(B);go(0,Date.now())}
 if("close"in d)b.closest("dialog").close()});
$$("dialog").forEach(d=>d.addEventListener("click",e=>{if(e.target==d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}));
const bagMore=()=>{const l=$("#bagL");$("#bagF").classList.toggle("under",l.scrollHeight-l.scrollTop-l.clientHeight>12)};$("#bagL").addEventListener("scroll",bagMore,{passive:true});$("#bagL").addEventListener("load",bagMore,true);new ResizeObserver(bagMore).observe($("#bagL"));
$("#openBag").onclick=()=>{$("#bag").showModal();$("#bagL").scrollTop=0;bagMore()};$("#q").oninput=()=>{drawMenu();listTop()};
$("#bAdd").onclick=()=>{put({b:structuredClone(B)});toast(t("added",t("byo")))};
$("#brAll").onclick=()=>{tab="Brazilian";showAll=true;$("#q").value="";drawMenu();$("#menu").scrollIntoView()};
$("#mouseAdd").onclick=()=>{put({i:["Desserts","Desserts","Mouse Cake"],z:"",note:""});toast(t("added","Mouse Cake"))};
$("#tNext").onclick=()=>go(tk.s+1,tk.run);
all();setInterval(status,60000);
let rz,rw=innerWidth;addEventListener("resize",()=>{clearTimeout(rz);rz=setTimeout(()=>{pan();pie2();tShown="";drawTrack();if(rw!=innerWidth){rw=innerWidth;drawMenu()}},120)});
document.fonts?.ready.then(()=>pan());
// a Chicken Catupiry pizza, leaning on the yellow wall
function pie2(){const cv=$("#brPie"),[c,px]=fit(cv,cv.clientWidth||300);c.save();c.shadowColor="#5a2a00b0";c.shadowBlur=22*px;c.shadowOffsetY=12*px;c.fillStyle="#1a1412";c.beginPath();c.arc(0,0,RL*1.07,0,7);c.fill();c.restore();top(c,{size:1,sauce:"tomato",cheese:"regular",tops:{chicken:"a",catupiry:"a"}},px,pie2)}

/* ---------- the room moves with you ---------- */
{const near=(els,f,m)=>{const o=new IntersectionObserver(L=>L.forEach(e=>{if(e.isIntersecting){o.unobserve(e.target);f(e.target)}}),{rootMargin:m});els.forEach(e=>o.observe(e))};
// while the opening film is loading, the pictures further down wait their turn
const begin=f=>{const t0=Date.now(),w=()=>window.cpi===true&&!window.cpiGot&&Date.now()-t0<26000?setTimeout(w,150):f();w()};
// links inside the page scroll there without leaving "#menu" in the address, so a refresh or a shared link always starts at the top
document.addEventListener("click",e=>{const l=e.target.closest&&e.target.closest('a[href^="#"]');if(!l||l.dataset.intro!=null||e.metaKey||e.ctrlKey||e.shiftKey)return;const s=document.querySelector(l.getAttribute("href"));if(!s)return;e.preventDefault();s.scrollIntoView();if(!s.hasAttribute("tabindex")){s.tabIndex=-1;s.style.outline="none"}s.focus({preventScroll:true})});
MB.onload=MT.onload=()=>{VER++;pan();pie2();if(built){tShown="";drawTrack()}};
begin(()=>{img(baseOf(B),again);img(baseOf({...B,size:1-B.size}));crumbs(again);near($$(".fav,.story"),e=>e.querySelectorAll("img").forEach(i=>i.loading="eager"),"500px 0px");near($$(".tx"),e=>e.classList.add("in"),"1100px 0px");
near([$("#build")],()=>{document.documentElement.classList.add("rdy");pan()},"900px 0px");near([$("#brasil")],pie2,"900px 0px");near([$("#track")],()=>{built=1;scenes()},"900px 0px")});
// loose toppings, tumbling down onto the counter
const F=phone.matches?[["pepperoni",97,-150,.62,86],["mushroom",82,-90,.44,70],["golive",91,-20,.72,44],["pepper",99,30,.8,64],["corn",73,-60,.3,42]]:[["pepperoni",97,-160,1.1,120],["mushroom",55,-170,.66,104],["tomato",79,-90,.52,112],["golive",66,-40,.62,66],["pepper",90,-120,.82,104],["broccoli",47,-150,.42,88],["corn",72,-10,.36,64]];
$("#fall").innerHTML=F.map(([k,x,y,v,z],i)=>`<i class="ic" data-fall="${v}" style="left:${x}%;top:${y}px;width:${z}px;height:${z}px;margin-left:${-z/2}px;background-position:${i%3*50}% ${TK.indexOf(k)/(TK.length-1)*100}%"></i>`).join("");
// the mouse turns to look at you
const N=22,mc=$("#mcv"),mx=mc.getContext("2d");let mf=-1,ms=0;const mouse=p=>{if(!ms)return;const f=Math.round(Math.max(0,Math.min(1,p))*(N-1));if(f==mf)return;let i=img(`m${f}.webp`,()=>{mf=-1;still.matches?mouse(p):kick2()});for(let d=1;!i&&mf<0&&d<N;d++)i=IM[`m${f-d}.webp`]?.el||IM[`m${f+d}.webp`]?.el||null;if(!i)return;if(mc.width!=i.naturalWidth){mc.width=i.naturalWidth;mc.height=i.naturalHeight}mx.drawImage(i,0,0);mf=f};
near([$("#mouse")],()=>{ms=1;if(still.matches)mouse(.8);else{for(let i=0;i<N;i++)img(`m${i}.webp`);mouse(0);kick2()}},"1000px 0px");
var kick2=()=>{};
if(!still.matches){const Q=[];const add=(el,sec,f)=>{Q.push({el,sec,f,p:null,on:0})};
 $$("[data-y]").forEach(e=>{const d=+e.dataset.y,z=+(e.dataset.z||0);add(e,e.closest(".sec"),p=>e.style.transform=`translate3d(0,${((p-.5)*d*2).toFixed(1)}px,0)`+(z?` scale(${(1+z*p).toFixed(4)})`:""))});
 $$("[data-r]").forEach(e=>add(e,e.closest(".sec"),p=>e.style.transform=`rotate(${((p-.5)*e.dataset.r).toFixed(2)}deg)`));
 $$("[data-on]").forEach(e=>add(e,e.closest(".sec"),p=>e.style.opacity=(.45+.55*Math.min(1,Math.max(0,(p-.12)/.3))).toFixed(3)));
 // each topping lands just above the words under it, and is only seen once it is fully on the counter
 let land=[];const floor=()=>{const o=$("#fall").getBoundingClientRect(),L=[];for(const e of [$("#build h2"),$("#build .lead")]){const r=document.createRange();r.selectNodeContents(e);L.push(...r.getClientRects())}
  const T=$("#build .line").getBoundingClientRect().top-o.top;land=F.map(([,x,,,z],i)=>{const c=o.left+o.width*x/100;return Math.min(T-z*.94-i%3*9,...L.filter(l=>l.right>c-z/2-8&&l.left<c+z/2+8).map(l=>l.top-o.top-z-6))});kick2()};
 $$("[data-fall]").forEach((e,i)=>{const v=+e.dataset.fall,y0=F[i][2],z=F[i][4];add(e,$("#build"),(p,d)=>{const q=Math.max(-.2,Math.min(1,d/innerHeight)),y=Math.min(y0+q*v*300,land[i]??1e4);e.style.transform=`translate3d(0,${(y-y0).toFixed(1)}px,0) rotate(${(q*(i%2?-1:1)*220*v+i*40).toFixed(1)}deg)`;e.style.opacity=Math.max(0,Math.min(1,(y-4)/(z*.3))).toFixed(2)})});
 const ro=new ResizeObserver(floor);ro.observe($("#build h2"));ro.observe($("#build .lead"));document.fonts?.ready.then(floor);new MutationObserver(floor).observe($("#build h2"),{childList:true,characterData:true,subtree:true});
 $$(".fav img,.story img").forEach(e=>add(e,e.closest(".sec"),p=>e.style.transform=`translate3d(0,${((p-.5)*-12).toFixed(2)}%,0)`));
 add($("#mouse"),$("#mouse"),p=>mouse((p-.2)/.5));
 const vis=new Set,io=new IntersectionObserver(L=>{L.forEach(e=>e.isIntersecting?vis.add(e.target):vis.delete(e.target));kick2()},{rootMargin:"160px 0px"});new Set(Q.map(q=>q.sec)).forEach(e=>io.observe(e));
 let raf=0;const tick=()=>{raf=0;const H=innerHeight,G=new Map;let go=0;for(const q of Q){if(!vis.has(q.sec))continue;let g=G.get(q.sec);if(!g){const b=q.sec.getBoundingClientRect();G.set(q.sec,g=[(H-b.top)/(H+b.height),H-b.top])}
   if(q.p==null){q.p=g[0];q.d=g[1]}const dp=g[0]-q.p,dd=g[1]-q.d;q.p+=dp*.16;q.d+=dd*.16;if(Math.abs(dd)>.4)go=1;else{q.p=g[0];q.d=g[1]}q.f(q.p,q.d)}if(go)kick2()};
 kick2=()=>{raf||=requestAnimationFrame(tick)};addEventListener("scroll",kick2,{passive:true});addEventListener("resize",kick2);kick2();
 const rv=new IntersectionObserver(L=>L.forEach(e=>{if(e.isIntersecting)for(const s of e.target.parentElement?.children||[])if(s.classList.contains("wait")){s.classList.remove("wait");rv.unobserve(s)}}),{rootMargin:"0px 0px 9% 0px"});
 $$(".fav li,.story figure,.quotes blockquote,.board,.slip,.place").forEach((e,i)=>{e.classList.add("rise");if(e.getBoundingClientRect().top>innerHeight){e.classList.add("wait");e.style.transitionDelay=i%4*50+"ms";rv.observe(e)}})}}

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
// The slice sits in the middle of a phone screen, where thumbs scroll. A swipe up scrolls the page; any other pull is for the slice.
let t0=null,mine=0;grab.addEventListener("touchstart",e=>{const q=e.touches[0];t0=e.touches.length==1?[q.clientX,q.clientY]:null;mine=0},{passive:true});
grab.addEventListener("touchmove",e=>{if(!t0)return;const q=e.touches[0],dx=q.clientX-t0[0],dy=q.clientY-t0[1];if(!mine&&Math.hypot(dx,dy)>3)mine=dy<0&&-dy>Math.abs(dx)?-1:1;if(mine>0&&e.cancelable)e.preventDefault()},{passive:false});
const end=()=>{drag=null;sideV=0;goal=L<.12?0:.56;if(still.matches){side=0;settle()}};grab.addEventListener("pointerup",end);grab.addEventListener("pointercancel",end);
grab.addEventListener("keydown",e=>{const k={ArrowLeft:.12,ArrowDown:.12,ArrowRight:-.12,ArrowUp:-.12}[e.key];if(k)goal=Math.max(0,Math.min(W>860?1.05:.8,goal+k));else if(e.key=="Enter"||e.key==" ")goal=goal>.2?0:.56;else return;e.preventDefault();if(still.matches){L=goal;settle()}});
const io=new IntersectionObserver(e=>{vis=e[0].isIntersecting;last=performance.now();kick()});io.observe(hero);
document.addEventListener("visibilitychange",()=>{last=performance.now();kick()});
let rw=0;const ro=new ResizeObserver(()=>{const k=hero.clientWidth+"x"+hero.clientHeight;if(k!=rw){rw=k;prep()}});
img.onload=()=>{ro.observe(hero);if(still.matches){L=.56;prep();settle()}};img.src="{{pizza}}"}
}
