// Real-browser check of pages, Back and transitions. Needs Playwright and `node preview.mjs` running.
// Usage: node test-navigation.cjs [http://127.0.0.1:3000] [desktop|phone|reduced]
const {chromium}=require('playwright');
const base=process.argv[2]||'http://127.0.0.1:3000',mode=process.argv[3]||'desktop',phone=mode==='phone';
(async()=>{
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const context=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1440,height:900},isMobile:phone,hasTouch:phone,reducedMotion:mode==='reduced'?'reduce':'no-preference'});
 const p=await context.newPage(),bad=[];let n=0;
 p.on('pageerror',e=>bad.push('script error at '+p.url()+' after '+n+': '+e.message));
 p.on('console',m=>m.type()==='error'&&bad.push('console: '+m.text()));
 await p.addInitScript(()=>{sessionStorage.setItem('rjj-intro','1');window.moves=0;const s=document.startViewTransition;if(s)document.startViewTransition=function(f){window.moves++;return s.call(document,f)}});
 const ok=(name,v,extra='')=>{n++;if(!v)bad.push(name+' '+extra)};
 // Press where the control is, as a person does. Playwright's own click may scroll the page first.
 const press=async sel=>{const b=await p.locator(sel).boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;phone?await p.touchscreen.tap(x,y):await p.mouse.click(x,y)};
 const settle=()=>p.waitForTimeout(950);
 const at=async(name,path,page)=>{await settle();const s=await p.evaluate(()=>({path:location.pathname+location.hash,page:document.body.dataset.page,y:Math.round(scrollY),title:document.title,h:[...document.querySelectorAll('main>[data-page]')].filter(x=>x.offsetHeight&&!x.dataset.page.split(' ').includes(document.body.dataset.page)).length}));ok(name,s.path===path&&s.page===page&&!s.h,JSON.stringify(s));return s};
 const nav=async key=>{if(phone){await press('#menuBtn');await p.waitForTimeout(450)}await press('#nav [data-nav='+key+']')};
 const go=async(y)=>{await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y);await p.waitForTimeout(260)};

 await p.goto(base+'/');await p.waitForTimeout(500);
 ok('no Back on home',!await p.isVisible('#pageBack'));
 // A door on the homepage, then Back to the same place.
 await p.evaluate(()=>document.querySelector('.room-row [data-door=materials]').scrollIntoView({block:'center',behavior:'instant'}));await p.waitForTimeout(500);
 const y=await p.evaluate(()=>scrollY);
 await press('.room-row [data-door=materials]');
 let s=await at('door opens Materials','/materials','materials');ok('page opens at the top',s.y===0,s.y);
 ok('Back names the page',/Home/.test(await p.getAttribute('#pageBack','aria-label')));
 ok('current page marked',await p.getAttribute('#nav [data-nav=materials]','aria-current')==='page');
 await p.click('#pageBack');s=await at('Back button returns home','/','home');ok('scroll position kept',Math.abs(s.y-y)<4,s.y+' vs '+y);
 await p.goForward();await at('browser Forward','/materials','materials');
 // A chain of pages, unwound with the site button and the browser button.
 await nav('projects');s=await at('menu to Projects','/projects','projects');ok('title changes',s.title.startsWith('Projects'));
 await p.locator('.page-next[data-page=projects] .door').click();await at('Next to Craft','/craft','craft');
 await nav('visit');await at('menu to Visit','/visit','visit');
 ok('Back names Craft',/craft/i.test(await p.getAttribute('#pageBack','aria-label')));
 await p.click('#pageBack');await at('Back to Craft','/craft','craft');
 await p.goBack();await at('browser Back to Projects','/projects','projects');
 await p.locator('.page-next[data-page=projects] [data-back]').click();await at('bottom Back to Materials','/materials','materials');
 // Reload keeps the page and its place.
 await go(700);await p.reload();s=await at('reload stays','/materials','materials');ok('reload keeps place',Math.abs(s.y-700)<4,s.y);
 ok('Back still works after reload',/Home/.test(await p.getAttribute('#pageBack','aria-label')));
 // Dialogs close with Back and leave the page alone.
 await p.click('[data-material=marble]');await settle();ok('material opens',await p.isVisible('#detailDialog'));
 await p.goBack();await at('Back closes the material','/materials','materials');ok('material closed',!await p.isVisible('#detailDialog'));
 await p.click('[data-material=granite]');await settle();await p.click('[data-close=detailDialog]');await at('closing keeps the page','/materials','materials');
 await p.click('[data-material=granite]');await settle();await p.click('#quoteMaterial');await settle();ok('material to planner',await p.isVisible('#planner'));
 await p.click('#planNext');await settle();ok('planner step 2',/Step 2/.test(await p.textContent('#stepLabel')));
 await p.goBack();await settle();ok('Back goes to the previous question',await p.isVisible('#planner')&&/Step 1/.test(await p.textContent('#stepLabel')));
 await p.goBack();await at('Back leaves the planner','/materials','materials');ok('planner closed',!await p.isVisible('#planner'));
 await p.click('#pageBack');await at('Back after dialogs','/','home');
 // Projects viewer.
 await nav('projects');await settle();await p.locator('.social-project').nth(2).click();await settle();
 ok('viewer opens',await p.isVisible('#viewerPhoto')&&await p.textContent('#viewerCount')==='3 of 7');
 if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/viewer-'+mode+'.png'});
 await p.keyboard.press('ArrowRight');ok('arrow keys',await p.textContent('#viewerCount')==='4 of 7');
 await p.goBack();await at('Back closes the viewer','/projects','projects');ok('viewer closed',!await p.isVisible('#viewer'));
 // Stone Studio Pro is part of the same journey.
 await go(500);const place=await p.evaluate(()=>Math.round(scrollY));await nav('studio');await p.waitForURL(/studio-pro/);await p.waitForSelector('#swatches button');await settle();
 await p.click('[data-view=estimate]');await settle();await p.click('[data-view=request]');await settle();
 await p.click('#homeStudio');await settle();ok('Studio Back to estimate',await p.isVisible('#estimate'));
 await p.goBack();await settle();ok('browser Back to visualizer',await p.isVisible('#design'));
 await p.click('[data-stone=granite]');await settle();
 await p.click('#homeStudio');await p.waitForURL(/projects/);s=await at('Studio Back returns to Projects','/projects','projects');ok('returns to the same place',Math.abs(s.y-place)<12,s.y+' vs '+place);
 ok('stone carried back',await p.evaluate(()=>selected.id)==='granite');
 await p.click('#pageBack');await at('Back continues home','/','home');
 // Direct visits, old links and unknown addresses.
 const q=await context.newPage();await q.goto(base+'/craft');await q.waitForTimeout(500);await q.click('#pageBack');await q.waitForTimeout(950);
 ok('direct visit: Back leads home',new URL(q.url()).pathname==='/'&&await q.evaluate(()=>document.body.dataset.page)==='home');
 await q.goto(base+'/#studio');await q.waitForTimeout(900);ok('old #studio link',new URL(q.url()).pathname==='/materials'&&await q.evaluate(()=>{const t=document.querySelector('#studio').getBoundingClientRect().top;return t>-5&&t<140}),q.url());
 ok('unknown address is 404',(await q.goto(base+'/nothing')).status()===404);await q.close();
 // Fast taps must not strand the visitor.
 for(let i=0;i<3;i++){await p.evaluate(()=>document.querySelector('#nav [data-nav=materials]').click());await p.waitForTimeout(60);await p.evaluate(()=>document.querySelector('#nav [data-nav=craft]').click());await p.waitForTimeout(60)}
 await at('rapid navigation settles','/craft','craft');
 const moves=await p.evaluate(()=>window.moves);ok('transitions '+mode,mode==='reduced'?moves===0:moves>0,moves);
 console.log(mode+': '+n+' navigation checks, '+(bad.length?bad.length+' problems\n'+bad.join('\n'):'no problems'));
 await browser.close();process.exit(bad.length?1:0);
})().catch(e=>{console.log(mode+' STOPPED '+e.message.slice(0,500));process.exit(2)});
