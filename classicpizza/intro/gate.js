/* Decides before first paint whether the opening film should play. If this fails, the normal site shows. */
(()=>{try{
const c=navigator.connection||{},q=location.hash=="#intro";let seen=false;
try{seen=sessionStorage.getItem("cpi")=="1"}catch{}
const slow=c.saveData||/(^|-)2g|3g/.test(c.effectiveType||"");
if(!q&&(seen||(location.hash.length>1&&location.hash!="#top")||slow))return;
if(matchMedia("(prefers-reduced-motion:reduce)").matches||!document.createElement("video").canPlayType)return;
try{sessionStorage.setItem("cpi","1")}catch{}
if("scrollRestoration"in history){history.scrollRestoration="manual";addEventListener("pagehide",()=>{history.scrollRestoration="auto"},{once:true})}
window.cpi=true;document.documentElement.classList.add("cpi")
}catch(e){}})();
