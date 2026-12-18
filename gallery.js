(() => {
'use strict';
const $=(s)=>document.querySelector(s), all=window.KEKEY_WORKS||[], photos=window.KEKEY_PHOTOGRAPHY||[], labels={all:'All / 全部',karma:'KARMA:THE DARK WORLD',sketch:'sketch',ke:'柯',other:'个人作品'};
const el=(t,cls,txt)=>{const e=document.createElement(t);if(cls)e.className=cls;if(txt)e.textContent=txt;return e;};
const artworkData=new WeakMap(), previews=new WeakMap(), nearby=new WeakSet();
const lessMotion=()=>document.documentElement.hasAttribute('data-less-effects');
const cardObserver=new IntersectionObserver(entries=>{
 for(const entry of entries){
  const card=entry.target;
  if(!entry.isIntersecting||!card.isConnected){nearby.delete(card);continue;}
  nearby.add(card);
  previews.get(card).warm();
 }
},{rootMargin:matchMedia('(min-width: 801px)').matches?'236px 0px':'280px 0px'});
function posterFor(src){
 return /^media\/[\w-]+\.webp$/.test(src)?src.replace('media/','media/posters/'):null;
}
function image(i,title,frame){
 const img=el('img');img.alt=title;img.width=i.w;img.height=i.h;
 img.decoding='async';img.draggable=false;
 if(!frame){img.loading='lazy';img.src=i.src;return img;}
 // Reserve the actual dimensions without letting a hidden rail or SVG fetch the original.
 frame.classList.add('art-mark-frame');
 frame.append(img);
 artworkData.set(img,i);
 img.addEventListener('load',async()=>{
  if(!img.naturalWidth)return;
  // A completed request need not be paintable yet. Don't uncover an empty frame.
  try{await img.decode();}catch{if(!img.complete||!img.naturalWidth)return;}
  window.KEKEY_ART_MARK?.apply(frame,img);
  img.classList.add('art-ready');
  frame.style.removeProperty('background-image');
  img.dispatchEvent(new Event('kekey-image-ready'));
 },{once:true});
 img.addEventListener('error',()=>{
  const inViewer=frame.tagName==='FIGURE';
  const notice=el(inViewer?'button':'span','art-failure',inViewer?'原图加载失败 · 重试':'原图加载失败 · 可进详情重试');
  if(inViewer){
   notice.type='button';
   notice.addEventListener('click',()=>retryImage(img));
  }
  frame.append(notice);
 });
 return img;
}
function retryImage(img){
 const notice=img.parentElement.querySelector('.art-failure');
 if(!notice)return;
 notice.remove();
 img.removeAttribute('src');
 prepareImage(img,true);
}
function prepareImage(img,full=false){
 const item=artworkData.get(img);
 if(!item||img.hasAttribute('src'))return;
 const poster=posterFor(item.src), frame=img.parentElement;
 if(poster&&!frame.style.backgroundImage)frame.style.backgroundImage='url("./'+poster+'")';
 if(full)img.src=item.src;
}
function loadSlide(slides,index){
 prepareImage(slides[index]?.querySelector('img'),true);
 for(const n of [index-1,index+1])prepareImage(slides[n]?.querySelector('img'));
}
const menu=$('#menu'), detail=$('#detail'), nav=$('#menu-open');
const caseMotion=window.KEKEY_CASE_MOTION;
const rememberedSlides=new Map(), homeSheets=new WeakMap();
const isHome=document.body.classList.contains('gallery-home');
let viewer=null;
let category='all', lastOpener=null, currentID=null, fromDetail=false, returnHash='#projects', closing=false, caseCycle=0;
const snappedIndex=strip=>strip?Math.max(0,Math.min(strip.children.length-1,Math.round(strip.scrollLeft/Math.max(1,strip.clientWidth)))):0;
function rememberPreview(id,index,source){
 rememberedSlides.set(id,index);
 // Featured and archive cards share the selection, never the open/closed state.
 for(const card of document.querySelectorAll('.card[data-project]')){
  if(card===source||card.dataset.project!==id)continue;
  if(Number(card.dataset.previewIndex)!==index)previews.get(card).jump(index);
 }
}
function showPreview(card,index){
 const preview=previews.get(card);
 if(!preview)return null;
 const img=preview.jump(index);
 // A successful retry in the viewer should also recover its originating card.
 if(img.complete&&!img.naturalWidth)retryImage(img);
 rememberPreview(card.dataset.project,index,card);
 return img;
}
function requestClose(){
 if(!detail.open||closing)return;
 closing=true;
 viewer?.cancelSheet();
 const generation=++caseCycle;
 const strip=detail.querySelector('.project-slides'), index=viewer?.index()??snappedIndex(strip);
 if(currentID&&!lastOpener)rememberPreview(currentID,index);
 const destination=(viewer?.inspecting()?detail.querySelector('.case-inspect img'):strip?.children[index]?.querySelector('img'))||detail.querySelector('.case-media img');
 const source=lastOpener?.isConnected?showPreview(lastOpener,index):null;
 const done=()=>{if(detail.open&&closing&&generation===caseCycle)detail.close();};
 if(caseMotion)caseMotion.close(detail,source,destination).then(done,done);else done();
}
detail.addEventListener('cancel',e=>{e.preventDefault();requestClose();});

nav.addEventListener('click',()=>{menu.showModal();nav.setAttribute('aria-expanded','true');});
menu.addEventListener('close',()=>nav.setAttribute('aria-expanded','false'));
menu.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>menu.close()));
for(const d of [menu,detail]){
 const dismiss=()=>d===detail?requestClose():d.close();
 d.querySelector('[data-close]').addEventListener('click',dismiss);
 d.addEventListener('click',e=>{if(e.target===d && (e.clientX<d.getBoundingClientRect().left||e.clientX>d.getBoundingClientRect().right||e.clientY<d.getBoundingClientRect().top||e.clientY>d.getBoundingClientRect().bottom))dismiss();});
}
const filters=$('#filters'), grid=$('#works'), expand=$('#archive-expand');
const archiveLimit=8;
let fullArchive=!expand, renderedCategory=null;
expand?.addEventListener('click',event=>{
 fullArchive=!fullArchive;
 if(!fullArchive)$('#projects').scrollIntoView({behavior:'instant'});
 render();
 if(fullArchive&&event.detail===0)grid.children[archiveLimit]?.querySelector('.card')?.focus({preventScroll:true});
});
for(const n of document.querySelectorAll('.archive-total'))n.textContent=String(all.length);
const priority=['ke','karma','sketch','other'];
const rank=p=>Math.min(priority.length,...p.cats.map(k=>{const i=priority.indexOf(k);return i<0?priority.length:i;}));
const ordered=[...all].sort((a,b)=>rank(a)-rank(b));
for(const tag of ['ke','karma','sketch','all']){
 const b=el('button','',labels[tag]);b.type='button';b.dataset.category=tag;
 b.addEventListener('click',()=>{category=tag;render();});filters.append(b);
}
function cardPreview(card,p,cover){
 const panel=el('span','card-preview'),rail=el('span','card-preview-strip');
 const meter=el('span','card-preview-count');
 rail.setAttribute('aria-hidden','true');
 rail.style.setProperty('--preview-ratio',p.images[0].w+' / '+p.images[0].h);
 const slides=[cover,...p.images.slice(1).map((i,n)=>{
  const frame=el('span','card-preview-frame');
  image(i,p.title+' · '+(n+2),frame);return frame;
 })];
 rail.append(...slides);panel.append(rail);
 card.setAttribute('aria-description','左右方向键预览图片，按回车打开项目');
 let session=null, skipClick=false;
 const clampIndex=i=>Math.max(0,Math.min(slides.length-1,i));
 const index=()=>clampIndex(Math.round(rail.scrollLeft/Math.max(1,rail.clientWidth)));
 const go=(i,instant=false)=>rail.scrollTo({left:clampIndex(i)*rail.clientWidth,behavior:instant||lessMotion()?'instant':'smooth'});
 let selected=clampIndex(rememberedSlides.get(p.id)||0), width=0, settleTimer;
 function fitFrame(){
  clearTimeout(settleTimer);
  if(session?.drag)return;
  const {w,h}=p.images[selected];
  card.style.setProperty('--frame-height',String(h/w));
  card.style.setProperty('--frame-width',String(w/h));
 }
 function display(i){
  selected=i;
  card.dataset.previewIndex=String(i);
  meter.textContent=String(i+1).padStart(2,'0')+' / '+String(slides.length).padStart(2,'0');
  homeSheets.get(card.parentElement)?.sync(i);
  if(nearby.has(card))loadSlide(slides,i);
 }
 function align(){
  width=rail.clientWidth;
  if(width)go(selected,true);
 }
 function jump(i){
  display(clampIndex(i));fitFrame();align();
  return slides[selected].querySelector('img');
 }
 display(selected);fitFrame();
 const sizeObserver=new ResizeObserver(()=>{if(rail.clientWidth!==width)align();});
 sizeObserver.observe(rail);
 previews.set(card,{jump,align,meter,warm:()=>loadSlide(slides,selected),detach:()=>{
  clearTimeout(settleTimer);sizeObserver.disconnect();
 }});
 // Keep the hit area stable while a finger or a pointer is moving the strip.
 function settle(){clearTimeout(settleTimer);settleTimer=setTimeout(fitFrame,120);}
 rail.addEventListener('scrollend',fitFrame);
 rail.addEventListener('scroll',()=>{
  if(!rail.clientWidth||width!==rail.clientWidth)return;
  settle();
  const i=index();if(i===selected)return;
  display(i);rememberPreview(p.id,i,card);
 },{passive:true});
 card.addEventListener('pointerdown',()=>{skipClick=false;},{capture:true});
 rail.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  session={id:e.pointerId,x:e.clientX,y:e.clientY,left:rail.scrollLeft,index:index(),drag:false};
 });
 rail.addEventListener('pointermove',e=>{
  const s=session;if(!s||s.id!==e.pointerId)return;
  const dx=e.clientX-s.x,dy=e.clientY-s.y;
  if(!s.drag&&Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)){
   s.drag=true;skipClick=true;
   if(e.pointerType==='mouse'){rail.setPointerCapture(e.pointerId);rail.classList.add('dragging');}
  }
  if(s.drag&&e.pointerType==='mouse')rail.scrollLeft=s.left-dx;
 });
 function end(e){
  const s=session;if(!s||s.id!==e.pointerId)return;
  session=null;settle();
  if(e.type==='pointercancel')skipClick=true;
  if(rail.classList.contains('dragging')){
   const dx=e.clientX-s.x;
   const target=e.type==='pointerup'&&Math.abs(dx)>Math.min(55,rail.clientWidth*.14)?s.index+Math.sign(-dx):index();
   // Start the final settle while snap is disabled, so it can't yank the image in
   // the opposite direction before the smooth landing begins.
   go(target);
   requestAnimationFrame(()=>{if(!session?.drag)rail.classList.remove('dragging');});
  }
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])rail.addEventListener(type,end);
 rail.addEventListener('pointerleave',e=>{if(session&&!session.drag&&e.pointerType==='mouse')session=null;});
 card.addEventListener('click',e=>{
  if(e.detail&&skipClick){skipClick=false;e.preventDefault();e.stopImmediatePropagation();}
 },{capture:true});
 card.addEventListener('keydown',e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();go(index()+(e.key==='ArrowLeft'?-1:1));}
 });
 return panel;
}
function makeCard(p,featured=false){
 const b=el('button',featured?'card featured-card':'card');b.type='button';b.dataset.project=p.id;
 b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-controls','detail');b.setAttribute('aria-expanded','false');
 b.setAttribute('aria-label',featured?'查看精选：'+p.title:p.title);
 const pic=el('span','picture'),im=image(p.images[0],p.title,pic);
 const panel=p.images.length>1?cardPreview(b,p,pic):pic;b.append(panel);
 if(p.images.length===1){
  b.dataset.previewIndex='0';
  previews.set(b,{jump:()=>im,warm:()=>prepareImage(im,true)});
 }
 cardObserver.observe(b);

 const meta=el('span','meta'), dot=el('span','caption-dot');
 dot.setAttribute('aria-hidden','true');meta.append(dot,el('span','name',p.title));
 if(isHome){
  const cue=el('span','detail-hint','查看详情');cue.setAttribute('aria-hidden','true');meta.append(cue);
 }
 if(p.images.length>1){const hint=el('span','swipe-hint','左右滑动');hint.setAttribute('aria-hidden','true');meta.append(hint);}
 if(p.images.length>1)meta.append(previews.get(b).meter);
 b.append(meta);
 const openDetail=()=>{lastOpener=b;returnHash=featured?'#selected':'#projects';location.hash='work/'+p.id;};
 if(!isHome){b.addEventListener('click',openDetail);return b;}
 const item=el('article',featured?'home-work-card home-work-feature':'home-work-card');
 item.append(b);
 const preview=panel.querySelector('.card-preview-strip')||pic;
 preview.id='home-preview-'+(featured?'selected-':'archive-')+p.id;
 const explain=opened=>{
  if(opened)b.setAttribute('aria-haspopup','dialog');else b.removeAttribute('aria-haspopup');
  b.setAttribute('aria-controls',opened?'detail':preview.id+'-samples');
  b.setAttribute('aria-description',(p.images.length>1?'左右方向键预览图片。':'')+(opened?'再次点击查看项目详情。':'点击在右侧展开样张。'));
 };
 const samples=contactSheet(p,i=>showPreview(b,i),preview.id,preview,item,()=>previews.get(b).align?.(),true,explain);
 if(samples){
  item.append(samples.toggle,samples.rail);homeSheets.set(item,samples);
  samples.sync(Number(b.dataset.previewIndex));explain(false);
 }
 b.addEventListener('click',event=>{
  if(samples&&!samples.isOpen()){samples.expand(event);return;}
  samples?.cancel();openDetail();
 });
 return item;
}
function render(){
 const projects=category==='all'?ordered:all.filter(p=>p.cats.includes(category));const f=document.createDocumentFragment();
 const listed=fullArchive?projects:projects.slice(0,archiveLimit);
 // An expanded archive retains its first eight nodes, their focus and their open sheets.
 const keep=renderedCategory===category?Math.min(grid.childElementCount,listed.length):0;
 while(grid.childElementCount>keep){
  const old=grid.lastElementChild, card=old.matches('.card')?old:old.querySelector('.card');
  homeSheets.get(old)?.cancel();cardObserver.unobserve(card);nearby.delete(card);
  previews.get(card).detach?.();old.remove();
 }
 for(const p of listed.slice(keep))f.append(makeCard(p));
 grid.append(f);
 renderedCategory=category;
 if(expand){
  expand.hidden=projects.length<=archiveLimit;
  expand.setAttribute('aria-expanded',String(fullArchive));
  expand.textContent=fullArchive?'收起档案':'展开全部 '+projects.length+' 项';
 }filters.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===category)));
 $('#count').textContent=listed.length===projects.length?projects.length+' 个作品 / PROJECTS':'显示 '+listed.length+' / '+projects.length+' 项';
}
const spotlight=$('#featured-works');
if(spotlight){
 const pick=[all.find(p=>p.title.includes('Biotrain')&&p.cats.includes('ke')),all.find(p=>p.id==='x3rmQm'),all.find(p=>p.title.includes('Rezel'))].filter(Boolean);
 for(const p of pick)spotlight.append(makeCard(p,true));
}
function link(name,url){let a=el('a','pill',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
function artwork(p,i,index){
 const fig=el('figure');image(i,p.title+' · '+(index+1),fig);return fig;
}
const caseNotes={
 Le1r1A:'这组场景围绕一列像生物一样伸展的列车。第一张看它如何横贯坡地，第二张看车头模型：外壳、骨状结构和软组织在近处各是什么形状。',
 x3rmQm:'《KARMA: The Dark World》中的建筑环境设计。正面的红色悬挂物收住两侧视线，中央塔身成为远处的视觉落点。两张图可以对照看入口尺度。',
 OvRPY8:'这段场景把玩家带入 Rezel 的内心。空间从胸腔收向心脏，Rezel 与 Lucas 在心脏内部相拥。建议对照竖幅的空间全貌和横幅里的局部。'
};
// The first leg carries the stack across the print. The second opens it vertically.
// Both cubic segments share the same velocity where they join.
function sampleFlight(origin,rect,layer,index,count,move){
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 const cubic=(a,b,c,d,t)=>{
  const s=1-t;
  return s*s*s*a+3*s*s*t*b+3*s*t*t*c+t*t*t*d;
 };
 const x=origin.cx-layer.left-rect.width*.5, y=origin.cy-layer.top-rect.height*.5;
 const dx=rect.left-layer.left-x,dy=rect.top-layer.top-y;
 const reach=Math.abs(dx), drop=Math.abs(dy);
 const split=clamp(reach/(reach+drop+1),.32,.76);
 const scale=clamp(origin.width/rect.width,1.6,3.2);
 const fan=count===1?0:index/(count-1)-.5;
 const lift=Math.min(68,reach*.17+drop*.029);
 const vx=dx*.47,vy=dy*.47;
 const frames=[];
 for(let k=0;k<=80;k++){
  const t=k/80;
  const expo=t<.5?.5*2**(20*t-10):1-.5*2**(10-20*t);
  const eased=(expo-1/2048)/(1-1/1024);
  const p=.78*eased+.22*t*t*(3-2*t);
  const gather=1-(1-Math.min(1,t/.21))**3;
  const leg=p<split;
  const f=leg?p/split:(p-split)/(1-split);
  const mx=dx*.95,my=dy*.095;
  const xx=leg?cubic(0,dx*.29,mx-vx*split/3,mx,f):
   cubic(mx,mx+vx*(1-split)/3,dx*1.012,dx,f);
  const yy=leg?cubic(0,-lift*(1+fan*.38),my-vy*split/3,my,f):
   cubic(my,my+vy*(1-split)/3,dy*.58,dy,f);
  const bend=4*p*(1-p);
  const s=1+(scale-1)*(leg?1-.75*f:.25*(1-f));
  const r=(1-p)*(fan*16+Math.sin(index*2.4)*2.2)*gather+
   bend*clamp(dy*.035,-9,9);
  const slide=(1-p)*gather*fan;
  frames.push({
   transform:move(x+xx+slide*rect.width*.16,y+yy+slide*rect.height*.18,
    s*(.68+.32*gather),r),
   opacity:Math.min(1,t*13)
  });
 }
 return frames;
}
// The sample stack opens explicitly, independently from opening a project.
function contactSheet(p,select,stripId,viewport,panel,realign,onHome=false,onChange){
 if(!p.images.length||(!onHome&&p.images.length<2))return null;
 const rail=el('div','case-thumb-rail');
 rail.id=stripId+'-samples';rail.hidden=true;
 rail.setAttribute('role','group');rail.setAttribute('aria-label','项目图片缩略图');
 const row=el('div','case-thumb-row'), toggle=el('button','case-thumb-toggle');
 const stack=el('span','case-thumb-stack'),caption=el('span','','展开样张');
 stack.setAttribute('aria-hidden','true');toggle.type='button';
 toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',rail.id);
 if(onHome)toggle.setAttribute('aria-description',p.title);
 if(!onHome)toggle.append(stack);
 toggle.append(caption);
 let pickup=[.46,.49];
 const animationOrigin=event=>{
  if(!onHome)return stack.getBoundingClientRect();
  const rect=frame.getBoundingClientRect();
  if(!open){
   pickup=event?.detail ? [
    Math.max(.26,Math.min(.59,(event.clientX-rect.left)/rect.width)),
    Math.max(.28,Math.min(.72,(event.clientY-rect.top)/rect.height))
   ] : [.46,.49];
  }
  return {cx:rect.left+rect.width*pickup[0],cy:rect.top+rect.height*pickup[1],
   width:Math.min(262,rect.width*.44,rect.height*.76)};
 };
 function preview(item){
  const im=el('img');im.alt='';im.draggable=false;im.decoding='async';
  const poster=posterFor(item.src);
  if(poster)im.addEventListener('error',()=>{im.src=item.src;},{once:true});
  im.src=poster||item.src;
  return im;
 }
 function createButton(item,index){
  const button=el('button','case-thumb'),sheet=el('span','case-thumb-sheet');
  button.type='button';button.setAttribute('aria-label','查看第 '+(index+1)+' 张图片');
  button.setAttribute('aria-controls',stripId);
  const im=preview(item);im.loading='lazy';sheet.append(im);
  const n=el('span','case-thumb-no',String(index+1).padStart(2,'0'));n.setAttribute('aria-hidden','true');
  button.append(n,sheet);row.append(button);
  button.addEventListener('click',()=>select(index));
  return button;
 }
 if(!onHome)stack.append(...p.images.slice(0,3).reverse().map(preview));
 rail.append(row);
 let buttons=[],active=0,open=false,finishMotion=null,reframe=null,turn=null;
 const frame=viewport.closest('.card-preview')||viewport;
 function stopFrame(){
  reframe?.cancel();reframe=null;
  frame.classList.remove('is-reframing');
 }
 function moveFrame(before,after){
  if(!before.width||!after.width||before.bottom<=0||before.top>=innerHeight)return;
  const dx=before.left-after.left,dy=before.top-after.top;
  if(Math.abs(dy)>innerHeight*.4)return;
  const scale=Math.min(before.width/after.width,before.height/after.height);
  frame.classList.add('is-reframing');
  const a=frame.animate([
   {transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')',opacity:1},
   {opacity:.56,offset:.43},
   {transform:'none',opacity:1}
  ],{duration:open?905:390,easing:open?'cubic-bezier(.62,.015,.22,1)':'cubic-bezier(.28,.68,.25,1)'});
  reframe=a;
  a.finished.then(()=>{
   if(reframe!==a)return;
   stopFrame();document.dispatchEvent(new Event('kekey-card-layout'));
  },()=>{});
 }
 function sync(index){
  if(index===active||!p.images[index])return;
  buttons[active]?.removeAttribute('aria-current');
  active=index;buttons[index]?.setAttribute('aria-current','true');
 }
 function setOpen(state){
  const animate=onHome&&frame.animate&&!lessMotion()&&panel.isConnected;
  const before=onHome&&(animate||!state)?frame.getBoundingClientRect():null;
  stopFrame();
  if(onHome)panel.classList.add('measuring-sheet');
  open=state;rail.hidden=!state;panel.classList.toggle('has-contact-sheet',state);
  toggle.setAttribute('aria-expanded',String(state));
  caption.textContent=state?'收起样张':'展开样张';
  onChange?.(state);realign();
  if(onHome){
   // When a long list collapses, keep the chosen picture in the same place.
   if(!state&&panel.isConnected){
    const bounds=panel.getBoundingClientRect();
    if(bounds.top<0&&before?.top>=0&&before.bottom>0)window.scrollBy({top:bounds.top,behavior:'instant'});
   }
   const after=frame.getBoundingClientRect();
   panel.classList.remove('measuring-sheet');
   if(animate)moveFrame(before,after);
   document.dispatchEvent(new Event('kekey-card-layout'));
  }
 }
 function fly(origin,reverse){
  if(!Element.prototype.animate||lessMotion())return false;
  // Measure the entire numbered sequence, not just the first screen.
  const targets=buttons.map(button=>button.querySelector('.case-thumb-sheet'))
   .map(sheet=>({sheet,rect:sheet.getBoundingClientRect()}));
  const scrollTarget=onHome?window:detail;
  const scrollTop=()=>onHome?window.scrollY:detail.scrollTop;
  const initialScroll=scrollTop();
  if(!targets.length)return false;
  const layer=el('div','case-thumb-flight-layer');layer.setAttribute('aria-hidden','true');
  (onHome?panel:detail).append(layer);
  const layerRect=layer.getBoundingClientRect();
  const animations=[];
  let done=false;
  const end=()=>{
   if(done)return;done=true;
   for(const a of animations)a.cancel();
   layer.remove();panel.classList.remove('contact-sheet-flying');
   scrollTarget.removeEventListener('scroll',stopIfScrolled);
   window.removeEventListener('resize',end);
   document.removeEventListener('kekey-effects-change',end);
   finishMotion=null;turn=null;
   if(reverse)setOpen(false);
   else if(reframe){stopFrame();document.dispatchEvent(new Event('kekey-card-layout'));}
  };
  function stopIfScrolled(){if(Math.abs(scrollTop()-initialScroll)>(onHome?innerHeight*.52:8))end();}
  scrollTarget.addEventListener('scroll',stopIfScrolled,{passive:true});
  window.addEventListener('resize',end);
  document.addEventListener('kekey-effects-change',end);
  finishMotion=end;
  panel.classList.add('contact-sheet-flying');
  const move=(x,y,s=1,r=0)=>'translate3d('+x+'px,'+y+'px,0) rotate('+r+'deg) scale('+s+')';
  const stagger=targets.length<=3?52:20;
  const total=1200+(targets.length-1)*stagger;
  // Equal total times keep the delayed labels and every image in phase on reversal.
  function track(node,frames,duration,delay,easing='linear'){
   const a=node.animate(frames,{duration,delay,endDelay:total-duration-delay,fill:'both',easing});
   animations.push(a);
  }
  targets.forEach(({sheet,rect},order)=>{
   const img=sheet.firstElementChild.cloneNode();img.loading='eager';
   const ghost=el('span','case-thumb-flight');ghost.style.width=rect.width+'px';ghost.style.height=rect.height+'px';
   ghost.append(img);layer.append(ghost);
   if(onHome){
    const path=sampleFlight(origin,rect,layerRect,order,targets.length,move);
    track(ghost,path,1200,order*stagger);
    const number=buttons[order].querySelector('.case-thumb-no');
    track(number,[{opacity:0,transform:'translateY(55%)'},{opacity:1,transform:'translateY(0)'}],
     370,515+order*45,'cubic-bezier(.26,.66,.26,1)');
    return;
   }
   const x=origin.left+(origin.width-rect.width)/2,y=origin.top+(origin.height-rect.height)/2;
   const rise=rect.top-y, run=rect.left-x;
   // Sample a continuous arc. Longer journeys bow further into the open space.
   const bow=Math.min(innerWidth*.24,166,Math.max(31,Math.sqrt(Math.abs(rise))*5.8),Math.max(0,Math.min(rect.left,x)-8));
   const tilt=Math.max(-6,6-order*1.5);
   const path=Array.from({length:25},(_,k)=>{
    const t=k/24, curve=4*t*(1-t);
    return {transform:move(x+run*t-bow*curve,y+rise*t*(.68+.32*t),
     1-.28*(1-t)+.15*curve,tilt*(1-t)-curve*(11-13*t)),opacity:Math.min(1,t*6)};
   });
   const index=reverse?targets.length-1-order:order;
   const duration=reverse?720:1130;
   animations.push(ghost.animate(reverse?path.reverse():path,{
    duration,delay:index*(reverse?17:23),fill:'both',easing:'cubic-bezier(.76,0,.21,1)'
   }));
   const label=buttons[order].querySelector('.case-thumb-no');
   const numbers=[{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}];
   animations.push(label.animate(reverse?numbers.reverse():numbers,{
    duration:reverse?160:310,delay:reverse?index*17:650+index*42,fill:'both',easing:'ease-out'
   }));
  });
  if(onHome){
   const clock=layer.animate([{opacity:1},{opacity:1}],{duration:total});
   animations.push(clock);
   const direction=(back,t)=>{
    reverse=back;
    toggle.setAttribute('aria-expanded',String(!back));
    caption.textContent=back?'展开样张':'收起样张';
    for(const a of animations){
     a.playbackRate=back?-1.35:1;
     a.currentTime=t;
     a.play();
    }
   };
   clock.onfinish=()=>{if(clock.playState==='finished')end();};
   turn=()=>direction(!reverse,Math.max(1,Math.min(total-1,clock.currentTime)));
   if(reverse)direction(true,total);
   return true;
  }
  if(!reverse)animations.push(viewport.animate([
   {opacity:.76,transform:'scale(.978)'},{opacity:1,transform:'scale(1)'}
  ],{duration:660,delay:135,fill:'backwards',easing:'cubic-bezier(.23,.72,.22,1)'}));
  Promise.allSettled(animations.map(a=>a.finished)).then(end);
  return true;
 }
 function expand(event){
  if(turn){turn();return;}
  finishMotion?.();
  if(open)return;
  const origin=animationOrigin(event);
  if(!buttons.length){
   buttons=p.images.map(createButton);
   buttons[active].setAttribute('aria-current','true');
  }
  setOpen(true);fly(origin,false);
 }
 toggle.addEventListener('click',()=>{
  if(turn){turn();return;}
  if(!open){expand();return;}
  finishMotion?.();
  const origin=animationOrigin();
  if(!open)return;
  toggle.setAttribute('aria-expanded','false');
  if(!fly(origin,true))setOpen(false);
 });
 return {rail,toggle,sync,expand,isOpen:()=>open&&toggle.getAttribute('aria-expanded')==='true',cancel:()=>{finishMotion?.();stopFrame();}};
}
function carousel(p,initial){
 const total=p.images.length;
 const panel=el('section','project-carousel');panel.setAttribute('aria-label','项目图片');
 const viewport=el('div','project-slides');viewport.tabIndex=0;
 const stripId='project-slides-'+p.id;viewport.id=stripId;viewport.setAttribute('role','group');
 viewport.setAttribute('aria-label',total>1?'左右滑动查看图片':'项目图片');
 const controls=el('div','project-slide-controls');
 const thumbs=isHome?null:contactSheet(p,index=>{if(!isInspect)update(index,true);},stripId,viewport,panel,()=>update(current,true));
 const button=(name,label)=>{const b=el('button','pill',name);b.type='button';b.setAttribute('aria-label',label||name);b.setAttribute('aria-controls',stripId);return b;};
 const prev=button('‹','上一张'),next=button('›','下一张'),zoom=button('放大细看');
 const counter=el('span','project-slide-count');counter.setAttribute('aria-live','polite');counter.setAttribute('aria-atomic','true');
 const inspect=el('div','case-inspect');inspect.hidden=true;
 const slides=p.images.map((i,n)=>artwork(p,i,n));viewport.append(...slides);
 let current=initial, isInspect=false, oldScroll=0;
 function update(index,position=false){
  current=Math.max(0,Math.min(total-1,index));rememberedSlides.set(p.id,current);
  panel.style.setProperty('--active-aspect',String(p.images[current].h/p.images[current].w));
  panel.dataset.slide=String(current+1);
  counter.textContent=(current+1)+' / '+total;
  thumbs?.sync(current);
  prev.setAttribute('aria-disabled',String(current===0));next.setAttribute('aria-disabled',String(current===total-1));
  loadSlide(slides,current);
  if(position)viewport.scrollTo({left:current*viewport.clientWidth,behavior:'instant'});
 }
 function step(delta){
  const target=Math.max(0,Math.min(total-1,current+delta));
  if(isInspect||target===current)return;
  prepareImage(slides[target]?.querySelector('img'),true);
  viewport.scrollTo({left:target*viewport.clientWidth,behavior:lessMotion()?'instant':'smooth'});
 }
 zoom.setAttribute('aria-pressed','false');
 zoom.addEventListener('click',()=>{
  thumbs?.cancel();
  isInspect=!isInspect;panel.classList.toggle('is-inspect',isInspect);
  zoom.textContent=isInspect?'返回全图':'放大细看';
  zoom.setAttribute('aria-label',zoom.textContent);
  zoom.setAttribute('aria-pressed',String(isInspect));
  if(isInspect){
   oldScroll=detail.scrollTop;
   const f=artwork(p,p.images[current],current);
   prepareImage(f.querySelector('img'),true);inspect.replaceChildren(f);inspect.hidden=false;viewport.hidden=true;
   inspect.dataset.tall=String(p.images[current].h>p.images[current].w);
   inspect.scrollLeft=(inspect.scrollWidth-inspect.clientWidth)/2;
  }else{
   viewport.hidden=false;inspect.hidden=true;inspect.replaceChildren();update(current,true);
   detail.scrollTo({top:oldScroll,behavior:'instant'});
  }
 });
 prev.addEventListener('click',()=>step(-1));next.addEventListener('click',()=>step(1));
 viewport.addEventListener('scroll',()=>{
  if(!viewport.clientWidth||isInspect)return;
  const i=snappedIndex(viewport);if(i!==current)update(i);
 },{passive:true});
 panel.addEventListener('keydown',e=>{
  if(!isInspect&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();step(e.key==='ArrowLeft'?-1:1);}
 });
 if(total>1)controls.append(prev,counter,next);
 if(thumbs)controls.append(thumbs.toggle);
 controls.append(zoom);panel.append(controls);
 const deck=el('div','case-art-deck');deck.append(viewport);
 if(thumbs)deck.append(thumbs.rail);
 panel.append(deck,inspect);update(initial);
 return {panel,index:()=>current,inspecting:()=>isInspect,jump:()=>update(current,true),cancelSheet:()=>thumbs?.cancel()};
}
function open(p){
 currentID=p.id;
 syncSelection();
 ++caseCycle;closing=false;viewer?.cancelSheet();
 let inner=el('div','inner case-layout'),summary=el('div','case-summary'),media=el('div','case-media');
 const heading=el('h2','',p.title);heading.id='project-title';detail.setAttribute('aria-labelledby','project-title');
 summary.append(el('div','section-kicker',p.cats.map(k=>labels[k]).join(' / ')),heading);
 if(caseNotes[p.id])summary.append(el('p','case-guide',caseNotes[p.id]));
 if(p.desc&&(!caseNotes[p.id]||p.id==='Le1r1A'))summary.append(el('p',caseNotes[p.id]?'case-original-note':'',p.desc));
 const links=el('div','credit-links');links.append(link('ArtStation 原项目','https://baibai.artstation.com/projects/'+p.id));
 if(p.video)links.append(link('查看预告片',p.video));
 if(p.cats.includes('karma'))links.append(link('KARMA on Steam','https://store.steampowered.com/app/1376200/'));
 summary.append(links);

 if(p.cats.includes('karma'))media.append(el('p','project-credit','KARMA: The Dark World and related content © POLLARD STUDIO LLC. All rights reserved.'));
 inner.append(summary,media);
 const opener=lastOpener?.dataset.project===p.id?lastOpener:null;
 const saved=opener?Number(opener.dataset.previewIndex||0):(rememberedSlides.get(p.id)||0);
 const previewIndex=Math.min(p.images.length-1,Math.max(0,saved));
 viewer=carousel(p,previewIndex);media.prepend(viewer.panel);
 const source=opener?.querySelector('.card-preview-strip')?.children[previewIndex]?.querySelector('img')||opener?.querySelector('.picture img');
 const origin=source?caseMotion?.fit(source):null;
 $('#detail-content').replaceChildren(inner);if(!detail.open)detail.showModal();detail.scrollTop=0;
 document.dispatchEvent(new CustomEvent('kekey-case-state',{detail:true}));
 viewer.jump();
 const strip=media.querySelector('.project-slides');
 const destination=strip?.children[previewIndex]?.querySelector('img')||media.querySelector('img');
 if(destination)destination.loading='eager';
 if(strip&&previewIndex>0){
  strip.scrollTo({left:previewIndex*strip.clientWidth,behavior:'instant'});
  strip.dispatchEvent(new Event('scroll'));
 }
 caseMotion?.open(detail,source,destination,origin);
 detail.querySelector('[data-close]').focus({preventScroll:true});
}
function syncSelection(){
 const hash=location.hash;
 const section=hash.startsWith('#work/')?'#projects':hash==='#selected'?'#world':hash|| (document.body.classList.contains('archive')?'#projects':'#world');
 document.querySelectorAll('.header nav a,.menu a').forEach(a=>{
  if(a.getAttribute('href')===section || (section==='#world' && a.getAttribute('href')==='./home.html'))a.setAttribute('aria-current','location');
  else a.removeAttribute('aria-current');
 });
 document.querySelectorAll('.card[aria-expanded="true"]').forEach(b=>b.setAttribute('aria-expanded','false'));
 if(currentID && lastOpener?.isConnected && lastOpener.dataset.project===currentID)lastOpener.setAttribute('aria-expanded','true');
}
function route(){
 const id=location.hash.startsWith('#work/')?location.hash.slice(6):null,p=id&&all.find(x=>x.id===id);
 if(p && (currentID!==id||!detail.open))open(p);
 if(!p&&detail.open){
  fromDetail=true;closing=false;
  if(lastOpener&&viewer)showPreview(lastOpener,viewer.index());
  else if(currentID&&viewer)rememberPreview(currentID,viewer.index());
  caseMotion?.stop();detail.close();
 }
 syncSelection();
}
detail.addEventListener('close',()=>{
 // Native close is queued. Leave a newer dialog or an already focused control alone.
 if(detail.open)return;
 viewer?.cancelSheet();closing=false;caseMotion?.stop();
 document.dispatchEvent(new CustomEvent('kekey-case-state',{detail:false}));
 delete detail.dataset.casePhase;currentID=null;viewer=null;
 if(!fromDetail&&location.hash.startsWith('#work/'))history.replaceState(null,'',returnHash);
 fromDetail=false;syncSelection();
 if(lastOpener?.isConnected){
  if(document.activeElement===document.body||detail.contains(document.activeElement))
   lastOpener.focus({preventScroll:true});
 }else if(location.hash==='#projects')$('#projects').scrollIntoView({behavior:'instant'});
 lastOpener=null;
});
window.addEventListener('hashchange',route);
if(photos.length){$('#photography').hidden=false;document.querySelectorAll('[data-photo-link]').forEach(a=>a.hidden=false);$('#photo-empty').hidden=true;for(const i of photos){const fig=el('figure');fig.append(image(i,i.alt||i.title||'摄影作品'));if(i.title)fig.append(el('figcaption','',i.title));$('#photo-grid').append(fig);}}
render();route();
})();
