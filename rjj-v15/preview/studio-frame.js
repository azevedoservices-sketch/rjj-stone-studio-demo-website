"use strict";
// Design preview only: Stone Studio Pro as one of the preview's pages.
{
 let frame=null,latest="",last=document.body.dataset.page;
 window.RJJstudio=search=>{
  let parcel=null;
  if(new URLSearchParams(search).get("photo")==="1")try{parcel=sessionStorage.getItem("rjj-studio-transfer");sessionStorage.removeItem("rjj-studio-transfer")}catch{}
  const name=JSON.stringify({search,parcel});
  if(frame){if(search)frame.contentWindow.postMessage({rjjOpen:name},"*");return}
  frame=document.createElement("iframe");
  frame.name=name;frame.title="Stone Studio Pro";frame.src="studio-pro.html";
  document.querySelector("#proPage").append(frame);
 };
 addEventListener("message",e=>{if(frame&&e.source===frame.contentWindow&&typeof e.data?.rjjStudio==="string")latest=e.data.rjjStudio});
 const arrive=page=>{
  if(page==="pro"&&!frame)window.RJJstudio("");
  if(last==="pro"&&page!=="pro"&&latest&&isSample){
   // Leaving the studio, the website shows the stone chosen there.
   const p=new URLSearchParams(latest);p.delete("photo");p.delete("view");
   sessionStorage.setItem("rjj-return","?"+p);restoreStudio();
  }
  last=page;
 };
 document.addEventListener("rjj:page",e=>arrive(e.detail));
 if(last==="pro")arrive("pro");
}
