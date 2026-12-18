(() => {
 'use strict';
 const hero=document.querySelector('.hero'), selectedHeading=document.querySelector('.selected-heading');
 const grids=[...document.querySelectorAll('#featured-works,#works')];
 // Touch phones, including landscape. A narrow mouse window keeps flat artwork.
 const phone=matchMedia('(pointer: coarse) and (hover: none) and (max-width: 600px) and (max-height: 1024px), (pointer: coarse) and (hover: none) and (max-height: 600px) and (max-width: 1024px)');
 const doc=document.documentElement;
 const tracked=new Map(), visible=new Set(), pool=[];
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 let frame=0;
 const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
 // Fixed viewport coordinates: the same band crosses every row of every image.
 const floorStart=.78,floorPeak=.985;
 const floorWeight=(screenY,viewH)=>smooth(floorStart,floorPeak,screenY/viewH);
 // Start from zero at first contact; arrive at full deformation after a short
 // distance, not after a timer. Reversing the same scroll retraces the ramp.
 const contactWeight=(top,height,viewH)=>{
  const lead=Math.min(height*.88,clamp(viewH*.135,62,128));
  return smooth(0,lead,viewH-top);
 };
 const railWeight=offset=>1-smooth(.002,.025,offset);
 const flatWeight=fold=>smooth(.0005,.021,fold);
 const surfaceOpacity=(peak,contact,blend)=>flatWeight(peak)*smooth(0,.32,contact)*blend;
 const canvasRatio=(width,height,pixelRatio)=>Math.min(pixelRatio,1.18,Math.sqrt(535000/(width*height)));
 const trim=(n)=>Math.round(n*1000)/1000;
 const vertex=`
 attribute vec2 aUV;
 varying vec2 uv;
 varying float sheen,fold;
 uniform vec2 size, bufferSize, push;
 uniform float pad, viewH, topY, meshBlend, reflectivity, edge;
 void main(){
  uv=aUV;
  float y=uv.y, x=uv.x*2.0-1.0;
  float across=1.0-x*x;
  float screenY=(topY+size.y*y)/viewH;
  float band=smoothstep(${floorStart.toFixed(3)},${floorPeak.toFixed(3)},screenY);
  float weight=band*meshBlend;
  float flare=mix(push.x,push.y,uv.x)*x*weight;
  float twist=edge*weight*(1.0-band)*min(16.0,size.x*.03);
  float bow=(across+.12*x*edge)*weight*min(10.0,size.y*.029);
  float hemLift=(1.0-across)*weight*min(4.0,size.y*.012);
  sheen=weight*band*reflectivity;
  fold=band;
  vec2 pos=vec2(pad+uv.x*size.x+flare+twist,pad+y*size.y+bow-hemLift);
  gl_Position=vec4(pos.x/bufferSize.x*2.0-1.0,1.0-pos.y/bufferSize.y*2.0,0.0,1.0);
 }`;
 const fragment=`
 precision mediump float;
 varying vec2 uv;
 varying float sheen,fold;
 uniform sampler2D picture;
 void main(){
  vec4 base=texture2D(picture,uv);
  float x=uv.x*2.0-1.0;
  // Soft spectral reflection on the sloping fabric; the artwork stays neutral when flat.
  float phase=fold*6.4+1.35*x*x+.35*x;
  vec3 spectrum=.50+.50*cos(phase+vec3(0.0,2.094,4.189));
  float crest=1.0-smoothstep(.0,.20,abs(fold-.84+.07*x*x));
  float reflection=.54+.38*crest;
  vec3 gleam=base.rgb+(1.0-base.rgb)*mix(spectrum,vec3(1.0),.22*crest)*min(.22,reflection*sheen*.33);
  gl_FragColor=vec4(gleam,base.a);
 }`;
 function makeSurface(){
  const canvas=document.createElement('canvas');
  canvas.className='cloth-surface';canvas.setAttribute('aria-hidden','true');
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:false,stencil:false,preserveDrawingBuffer:false});
  if(!gl)return null;
  const program=gl.createProgram(), shaders=[];
  for(const [kind,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(kind);gl.shaderSource(shader,code);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))return null;
   shaders.push(shader);gl.attachShader(program,shader);
  }
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
  shaders.forEach(s=>gl.deleteShader(s));gl.useProgram(program);
  const mesh=[], rows=52,cols=12;
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++) {
   const l=x/cols,r=(x+1)/cols,t=y/rows,b=(y+1)/rows;
   mesh.push(l,t,l,b,r,t,r,t,l,b,r,b);
  }
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh),gl.STATIC_DRAW);
  const attr=gl.getAttribLocation(program,'aUV');
  gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);
  const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
  for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
  for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
  const u=Object.fromEntries(['size','bufferSize','push','pad','viewH','topY','meshBlend','reflectivity','edge'].map(k=>[k,gl.getUniformLocation(program,k)]));
  const s={gl,canvas,u,count:mesh.length/2,bad:false,owner:null,img:null};
  canvas.addEventListener('webglcontextlost',()=>{
   s.bad=true;if(s.owner)release(s.owner);
   const i=pool.indexOf(s);if(i>=0)pool.splice(i,1);
   lostContexts++;if(lostContexts>2)gpuUnavailable=true;
   schedule();
  },{once:true});
  return s;
 }
 function release(card){
  const s=card.surface;
  if(!s)return;
  s.canvas.remove();s.owner=null;s.key=null;card.surface=null;card.box.removeAttribute('data-cloth');card.mount.style.removeProperty('--mesh-opacity');
 }
 let gpuUnavailable=false,lostContexts=0;
 const maxSurfaces=2;
 let openDialog=false, navValue, workValue;
 const blockedUploads=new WeakSet();
 function measure(card,vh,viewTop){
  if(card.mount.classList.contains('is-reframing'))return null;
  const rail=card.rail;let box=card.box,img=card.img,blend=1;
  if(rail){
   const width=Math.max(1,rail.clientWidth),left=rail.scrollLeft,slide=Math.round(left/width);
   blend=railWeight(Math.abs(left-slide*width)/width);
   if(blend<=0)return null;
   box=rail.children[slide];img=box?.querySelector('img');
  }
  if(!img?.complete||!img.naturalWidth||!img.classList.contains('art-ready')||blockedUploads.has(img))return null;
  const outer=img.getBoundingClientRect(),mount=card.mount.getBoundingClientRect();
  const iw=img.naturalWidth,ih=img.naturalHeight,fit=Math.min(outer.width/iw,outer.height/ih);
  const w=iw*fit,h=ih*fit,left=outer.left+(outer.width-w)*.5,top=outer.top+(outer.height-h)*.5;
  const screenTop=top-viewTop,screenBottom=screenTop+h;
  if(w<2||h<2||screenTop>vh+84||screenBottom<vh*floorStart-38)return null;
  const peak=floorWeight(Math.min(vh,screenBottom),vh);
  const contact=contactWeight(screenTop,h,vh),onScreen=screenTop<vh;
  const maxPush=Math.min(w*.19,h*.48,49)*(card.featured?1:.58);
  const pad=Math.ceil(maxPush+14);
  return {card,box,img,w,h,left,top,mount,blend,maxPush,pad,screenTop,peak,contact,onScreen,priority:!onScreen?2:peak>.0005?0:1};
 }
 function upload(s,item){
  const {img}=item,marks=window.KEKEY_ART_MARK,signed=marks?.ready()||false;
  if(s.img===img&&s.signed===signed)return true;
  try{
   const texture=signed?marks.texture(img,960):img;
   s.gl.texImage2D(s.gl.TEXTURE_2D,0,s.gl.RGBA,s.gl.RGBA,s.gl.UNSIGNED_BYTE,texture);
   // Do not switch away from the DOM image if the first GPU upload failed.
   if(s.gl.getError()!==s.gl.NO_ERROR)throw new Error('Cloth upload failed');
  }catch{blockedUploads.add(img);return false;}
  s.img=img;s.signed=signed;s.key=null;
  return true;
 }
 function paint(item,vh,vw){
  const {card,box,img,w,h,left,top,mount,blend,maxPush,pad,screenTop,peak,contact,onScreen}=item;
  const alpha=onScreen?surfaceOpacity(peak,contact,blend):0;
  if(card.box!==box){release(card);card.box=box;card.img=img;}
  if(!card.surface){
   let candidate=pool.find(s=>!s.owner&&s.img===img)||pool.find(s=>!s.owner);
   if(!candidate&&pool.length<maxSurfaces){
    candidate=makeSurface();if(!candidate){gpuUnavailable=true;return;}pool.push(candidate);
   }
   if(!candidate)return;
   candidate.owner=card;card.surface=candidate;
  }
  const s=card.surface,{gl,u,canvas}=s;
  if(!upload(s,item)){release(card);return;}
  if(alpha<=0){
   // Keep the warmed texture but do not attach its canvas or hide the original.
   if(canvas.isConnected){canvas.remove();card.box.removeAttribute('data-cloth');card.mount.style.removeProperty('--mesh-opacity');s.key=null;}
   return;
  }
  if(!canvas.isConnected)card.mount.append(canvas);
  const bw=w+pad*2,bh=h+pad*2,dpr=canvasRatio(bw,bh,devicePixelRatio);
  const pw=Math.max(1,Math.round(bw*dpr)),ph=Math.max(1,Math.round(bh*dpr));
  // Read geometry before touching any card; write size only on a true geometry change.
  const styleKey=[left-mount.left,top-mount.top,w,h,pad].map(trim).join('/');
  if(s.styleKey!==styleKey){
   s.styleKey=styleKey;
   Object.assign(canvas.style,{left:(left-mount.left-pad)+'px',top:(top-mount.top-pad)+'px',width:bw+'px',height:bh+'px'});
  }
  if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;gl.viewport(0,0,pw,ph);s.key=null;}
  const samples=!!card.mount.closest('.has-contact-sheet');
  const key=[styleKey,pw,ph,Math.round(screenTop*2),vh,vw,Math.round(blend*650),samples].join('/');
  const room=space=>Math.max(0,space-3);
  const leftPush=Math.min(maxPush,room(left)), rightPush=Math.min(maxPush,room(vw-left-w),samples?6:Infinity);
  if(s.key!==key){
   s.key=key;
   gl.uniform2f(u.size,w,h);gl.uniform2f(u.bufferSize,bw,bh);gl.uniform1f(u.pad,pad);
   gl.uniform2f(u.push,leftPush,rightPush);gl.uniform1f(u.topY,screenTop);gl.uniform1f(u.viewH,vh);
   const reflection=Math.sqrt(contact)*.76;
   gl.uniform1f(u.meshBlend,blend*contact);gl.uniform1f(u.reflectivity,reflection*(samples?.6:1));
   gl.uniform1f(u.edge,Math.sign(left+w/2-vw/2)*.25);
   gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,s.count);
  }
  const opacity=String(trim(alpha));
  if(canvas.style.opacity!==opacity)canvas.style.opacity=opacity;
  // Native content stays opaque during the short fade, avoiding a dip to black.
  const hidden=opacity==='1'?'1':'0';
  if(card.covered!==hidden||!card.box.hasAttribute('data-cloth')){
   card.covered=hidden;card.mount.style.setProperty('--mesh-opacity',hidden);
   card.box.setAttribute('data-cloth','');
  }
 }
 function update(){
  frame=0;
  if(doc.hasAttribute('data-less-effects')||document.hidden){
   hero?.style.removeProperty('--depart');selectedHeading?.style.removeProperty('--work-arrival');navValue=workValue=undefined;
   for(const card of visible)release(card);
   return;
  }
  if(openDialog){
   if(!phone.matches)for(const card of visible)release(card);
   return;
  }
  const view=window.visualViewport, viewTop=view?.offsetTop||0;
  const vh=view?.height||doc.clientHeight||innerHeight||1,vw=doc.clientWidth||innerWidth||1;
  const heroTop=hero?.getBoundingClientRect().top, workTop=selectedHeading?.getBoundingClientRect().top;
  // Read all geometry before writes, including the hero and the horizontal rails.
  const items=!phone.matches||gpuUnavailable?[]:[...visible].map(card=>measure(card,vh,viewTop)).filter(Boolean);
  items.sort((a,b)=>a.priority-b.priority||a.top-b.top);
  const active=items.slice(0,maxSurfaces), keep=new Set(active.map(item=>item.card));
  for(const card of visible)if(!keep.has(card))release(card);
  if(hero){const n=trim(smooth(.04,.86,-heroTop/vh));if(navValue!==n){navValue=n;hero.style.setProperty('--depart',n);}}
  if(selectedHeading){const n=trim(1-smooth(.50,.94,workTop/vh));if(workValue!==n){workValue=n;selectedHeading.style.setProperty('--work-arrival',n);}}
  for(const item of active)paint(item,vh,vw);
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(update);}
 const gate=new IntersectionObserver(entries=>{
  for(const e of entries){
   const card=tracked.get(e.target);if(!card)continue;
   if(e.isIntersecting)visible.add(card);else{visible.delete(card);release(card);}
  }
  schedule();
 },{rootMargin:'125px 0px'});
 const sizes=new ResizeObserver(schedule);
 function connect(){
  for(const [el,card] of tracked)if(!el.isConnected){gate.unobserve(el);sizes.unobserve(card.mount);release(card);visible.delete(card);tracked.delete(el);}
  for(const grid of grids)for(const item of grid.children){
   const el=item.matches('.card')?item:item.querySelector('.card');
   if(!el)continue;
   if(tracked.has(el))continue;
   const box=el.querySelector('.picture'),img=box?.querySelector('img');
   if(!img)continue;
   const rail=el.querySelector('.card-preview-strip');
   const mount=rail?.closest('.card-preview')||box;
   sizes.observe(mount);
   tracked.set(el,{box,img,rail,mount,featured:el.classList.contains('featured-card'),surface:null});
   rail?.addEventListener('scroll',schedule,{passive:true});
   (rail?[...rail.querySelectorAll('img')]:[img]).forEach(i=>i.addEventListener('kekey-image-ready',schedule,{once:true}));
   gate.observe(el);
  }
  schedule();
 }
 for(const grid of grids)new MutationObserver(connect).observe(grid,{childList:true});
 addEventListener('kekey-art-mark-ready',schedule);
 addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule,{passive:true});
 window.visualViewport?.addEventListener('resize',schedule,{passive:true});
 window.visualViewport?.addEventListener('scroll',schedule,{passive:true});
 phone.addEventListener('change',schedule);
 document.addEventListener('visibilitychange',schedule);
 document.addEventListener('kekey-effects-change',schedule);
 document.addEventListener('kekey-card-layout',schedule);
 document.addEventListener('kekey-case-state',e=>{openDialog=e.detail;schedule();});
 connect();
})();
