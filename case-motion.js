(() => {
 'use strict';
 const curve='cubic-bezier(.24,.72,.22,1)';
 let cleanup=null;
 function fitRect(image){
  const r=image.getBoundingClientRect(),w=image.naturalWidth||image.width,h=image.naturalHeight||image.height;
  if(!w||!h||r.width<3||r.height<3)return null;
  const ratio=Math.min(r.width/w,r.height/h);
  const width=ratio*w,height=ratio*h;
  return {left:r.left+(r.width-width)/2,top:r.top+(r.height-height)/2,width,height};
 }
 const visible=r=>r&&r.top<innerHeight-12&&r.top+r.height>12&&r.left<innerWidth&&r.left+r.width>0;
 const stop=()=>cleanup?.();
 const less=()=>document.documentElement.hasAttribute('data-less-effects');
 function bridge(dialog,image,destination,direction,origin){
  if(!image?.complete||!image.naturalWidth||!image.classList.contains('art-ready')||!destination||less()||!Element.prototype.animate)return null;
  const src=origin||fitRect(image),dst=fitRect(destination);
  if(!visible(src)||!visible(dst))return null;
  const from=direction==='close'?dst:src;
  const to=direction==='close'?src:dst;
  const canvas=document.createElement('canvas');canvas.className='case-flight';
  canvas.setAttribute('aria-hidden','true');
  const pixelCap=matchMedia('(pointer: coarse)').matches?840:1130;
  const zoom=Math.min(1,pixelCap/Math.max(image.naturalWidth,image.naturalHeight));
  canvas.width=Math.round(image.naturalWidth*zoom);canvas.height=Math.round(image.naturalHeight*zoom);
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  try{ctx.drawImage(window.KEKEY_ART_MARK?.texture(image,pixelCap)||image,0,0,canvas.width,canvas.height);}
  catch{return null;}
  const target=destination.closest('figure')||destination;
  dialog.append(canvas);target.classList.add('case-image-in-flight');
  const transform=r=>`translate3d(${r.left}px,${r.top}px,0) scale(${r.width/canvas.width}, ${r.height/canvas.height})`;
  const animation=canvas.animate([{transform:transform(from)},{transform:transform(to)}],{
   duration:direction==='close'?340:465,easing:curve,fill:'both'
  });
  let done=false;
  const finish=()=>{if(done)return;done=true;cleanup=null;animation.cancel();canvas.remove();target.classList.remove('case-image-in-flight');};
  cleanup=finish;
  return animation.finished.then(finish,finish);
 }
 function open(dialog,image,destination,origin){
  stop();
  dialog.dataset.casePhase='enter';
  if(less()){delete dialog.dataset.casePhase;return;}
  const effect=bridge(dialog,image,destination,'open',origin);
  const wrap=dialog.querySelector('.case-layout');
  const clear=()=>{if(dialog.dataset.casePhase==='enter')delete dialog.dataset.casePhase;};
  if(effect)effect.then(clear);
  else if(wrap?.animate)wrap.animate([{opacity:.35},{opacity:1}],{duration:280,easing:curve}).finished.then(clear,clear);
  else clear();
 }
 async function close(dialog,image,destination){
  stop();
  if(less()||!Element.prototype.animate)return;
  dialog.dataset.casePhase='leave';
  const effect=bridge(dialog,image,destination,'close');
  if(effect)await effect;
  else await dialog.querySelector('.case-layout')?.animate([{opacity:1},{opacity:.18}],{duration:160,easing:'ease-in',fill:'forwards'}).finished.catch(()=>{});
 }
 window.KEKEY_CASE_MOTION={open,close,stop,fit:fitRect};
})();
