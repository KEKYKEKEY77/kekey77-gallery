// Run before CSS and before the film, poem, gallery, and particle renderers.
(() => {
 'use strict';
 const root=document.documentElement;
 const system=matchMedia('(prefers-reduced-motion: reduce)');
 const key='kekey-effects';
 function read(){
  try{
   const saved=localStorage.getItem(key);
   if(saved==='less'||saved==='system')return saved;
  }catch{}
  return 'full';
 }
 let choice=read();
 let initialized=false;

 // Full motion is the gallery default. Only follow the OS after explicit selection.
 function apply(){
  const less=choice==='less'||(choice==='system'&&system.matches);
  const changed=root.hasAttribute('data-less-effects')!==less;
  root.toggleAttribute('data-less-effects',less);
  root.dataset.motion=less?'less':'full';
  for(const button of document.querySelectorAll('[data-motion-control]')){
   button.textContent=less?'开启动效':'减少动效';
   button.title=choice==='system'?'当前跟随系统，点击改用本站设置':'仅切换本站的动态效果';
   button.hidden=button.hasAttribute('data-quick')&&!less;
  }
  for(const button of document.querySelectorAll('[data-motion-auto]')){
   button.hidden=false;
   button.textContent=choice==='system'?'恢复默认动效':'跟随系统';
  }
  if(initialized&&changed)document.dispatchEvent(new Event('kekey-effects-change'));
  initialized=true;
 }
 function choose(value){
  choice=value;
  try{localStorage.setItem(key,choice);}catch{}
  apply();
 }
 apply();
 document.addEventListener('DOMContentLoaded',()=>{
  apply();
  for(const button of document.querySelectorAll('[data-motion-control]')){
   button.addEventListener('click',()=>{
    choose(root.hasAttribute('data-less-effects')?'full':'less');
    if(button.hidden)document.querySelector('.poem-mark,#featured-works .card')?.focus({preventScroll:true});
   });
  }
  for(const button of document.querySelectorAll('[data-motion-auto]')){
   button.addEventListener('click',()=>choose(choice==='system'?'full':'system'));
  }
 });
 system.addEventListener('change',apply);
 window.addEventListener('storage',event=>{
  if(event.key===key||event.key===null){choice=read();apply();}
 });
 window.addEventListener('pageshow',event=>{
  if(event.persisted){choice=read();apply();}
 });
})();
