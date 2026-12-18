(() => {
 'use strict';
 const link=document.querySelector('.poem-mark');
 const canvas=link.querySelector('canvas'), source=link.querySelector('img');
 const span=1.67, grid=112;
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
 const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u);};
 const aim=[0,0,0,0], pose=[0,0,0,0], velocity=[0,0,0,0];
 let center, unit, quiet=false, present=true, request=0, prev=0, time=0;
 let launch=null, navigation, painter, failed=false, lastDraw=0;
 let state=77;
 function random(){
  state=(Math.imul(state,1664525)+1013904223)>>>0;
  return state/4294967296;
 }

 // Measure distance to the outline once, including the cuts through the two Ks.
 // The gradient gives each surface grain the outward direction of its own stroke.
 function strokeGeometry(mask,w,h){
  const d=new Float32Array(w*h),tmp=new Float32Array(d.length);
  const diagonal=Math.SQRT2;
  for(let i=0;i<d.length;i++)d[i]=mask[4*i+3]>120?1000:0;
  for(let i=w+1;i<d.length-w-1;i++){
   if(d[i])d[i]=Math.min(d[i-1]+1,d[i-w]+1,d[i-w-1]+diagonal,d[i-w+1]+diagonal);
  }
  for(let i=d.length-w-2;i>w;i--){
   if(d[i])d[i]=Math.min(d[i],d[i+1]+1,d[i+w]+1,d[i+w-1]+diagonal,d[i+w+1]+diagonal);
  }
  // Suppress single-pixel notches so neighbouring fibres move in unison.
  for(let pass=0;pass<3;pass++){
   for(let i=3;i<d.length-3;i++)tmp[i]=(d[i-3]+d[i-2]+d[i-1]+d[i]+d[i+1]+d[i+2]+d[i+3])/7;
   for(let i=w*3;i<d.length-w*3;i++)d[i]=(tmp[i-3*w]+tmp[i-2*w]+tmp[i-w]+tmp[i]+tmp[i+w]+tmp[i+2*w]+tmp[i+3*w])/7;
  }
  return d;
 }

 // Use the original brush silhouette for every grain that leaves the seal.
 function sampleSeal(){
  const buffer=document.createElement('canvas');
  const w=buffer.width=398,h=buffer.height=365;
  const ctx=buffer.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(source,0,0,w,h);
  let mask;
  try{mask=ctx.getImageData(0,0,w,h).data;}
  catch{
   // The local vector version also works when file URLs block pixel reads.
   buffer.width=w;
   ctx.setTransform(1.66,0,0,1.66,0,2);
   ctx.fill(new Path2D('M15 54 L21 40 L37 31 L75 28 L119 23 L164 27 L203 31 L218 40 L225 54 L216 66 L190 64 L145 61 L94 61 L50 64 L24 66Z'));
   const arm=new Path2D('M28 53 L69 52 L66 99 L91 78 L105 75 L113 86 L108 97 L83 118 L108 145 L111 158 L101 172 L88 170 L65 145 L66 160 L79 182 L60 187 L30 187 L21 181 L28 164 L31 112Z');
   ctx.fill(arm);ctx.translate(240,0);ctx.scale(-1,1);ctx.fill(arm);
   mask=ctx.getImageData(0,0,w,h).data;
  }
  const distance=strokeGeometry(mask,w,h);
  const coarse=matchMedia('(pointer: coarse)').matches;
  const count=coarse?63000:104000;
  const points=new Float32Array(count*9);
  let used=0;
  for(let n=0;n<count*6&&used<points.length;n++){
   const x=random()*w,y=random()*h,i=(x|0)+(y|0)*w;
   if(mask[4*i+3]<=random()*255)continue;
   const nx=distance[i-2]-distance[i+2],ny=distance[i-2*w]-distance[i+2*w];
   const inv=1/Math.max(1.75,Math.sqrt(nx*nx+ny*ny));
   points[used++]=x/w-.5;
   points[used++]=(y-h*.48)/w;
   points[used++]=nx*inv;
   points[used++]=ny*inv;
   points[used++]=distance[i]/w;
   points[used++]=random();
   points[used++]=random()*2-1;
   points[used++]=random()*2-1;
   points[used++]=((x/w*grid)|0)+((y/h*grid)|0)*grid;
  }
  return points.subarray(0,used);
 }
 // A travelling height field modulates the same strokes at several scales.
 const table=Float32Array.from({length:4096},()=>random()*2-1);
 function noise(x,y){
  const a=Math.floor(x),b=Math.floor(y),dx=x-a,dy=y-b;
  const i=(a+b*137)&4095,fx=dx*dx*(3-2*dx),fy=dy*dy*(3-2*dy);
  const top=table[i]+(table[(i+1)&4095]-table[i])*fx;
  const base=table[(i+137)&4095]+(table[(i+138)&4095]-table[(i+137)&4095])*fx;
  return top+(base-top)*fy;
 }
 function renderer(){
  const ctx=canvas.getContext('2d',{alpha:true});
  if(!ctx)return null;
  const grains=sampleSeal();
  if(!grains.length)return null;
  const field=new Float32Array(grid*grid*10);
  const occupied=new Uint8Array(grid*grid);
  for(let j=8;j<grains.length;j+=9)occupied[grains[j]]=1;
  const cells=[];
  for(let i=0;i<occupied.length;i++)if(occupied[i])cells.push(i);

  // Store light intensity separately so subpixel grains can accumulate.
  const silver=new Uint8Array(4096);
  for(let i=1;i<silver.length;i++){
   silver[i]=Math.round(255*(1-Math.exp(-i/411))**1.055);
  }
  let image,pixels,energy,side,lastPaint=-1;
  function add(x,y,light){
   if(x<0||y<0||x>=side-1||y>=side-1)return;
   const i=x|0,j=y|0,k=i+j*side,fx=x-i,fy=y-j;
   const a=light*(1-fy),b=light*fy;
   energy[k]+=a*(1-fx);energy[k+1]+=a*fx;
   energy[k+side]+=b*(1-fx);energy[k+side+1]+=b*fx;
  }

  return function paint(open){
   if(side!==canvas.width){
    side=canvas.width;
    image=ctx.createImageData(side,side);
    pixels=new Uint32Array(image.data.buffer);
    energy=new Float32Array(side*side);
   }
   energy.fill(0);
   const t=time,near=pose[2],press=pose[3];
   const fadeIn=1-smooth(0,.84,t);
   const start=smooth(0,.20,open),release=smooth(.18,.98,open);
   const squeeze=.085*Math.sin(Math.PI*smooth(0,.31,open));
   const scale=side/span*(1+.038*near-.064*press-squeeze);
   const originX=side*.5+scale*pose[0]*.083*(1-start);
   const originY=side*.5+scale*pose[1]*.035*(1-start);
   const gain=scale*scale/(grains.length/9)*96;
   const drift=t*.73,beat=.5+.5*Math.sin(3.1*drift+.64*Math.sin(drift*2.7));
   const eyeX=pose[0]*.94,eyeY=pose[1]*.85;
   const jitterX=Math.cos(1.52*drift),jitterY=Math.sin(1.61*drift);
   // Briefly expose the fine structure beneath the moving dust, without
   // interrupting the silhouette or restarting the noise field.
   const phase=t%5;
   const thin=smooth(2.77,3,phase)-smooth(3,3.29,phase);
   const appear=(1-.85*release)*(1-.42*fadeIn);

   for(const cell of cells){
    const x=(cell%grid+.5)/grid-.5,y=((Math.floor(cell/grid)+.5)/grid-.48)*.917;
    const dx=x-eyeX,dy=y-eyeY;
    const touch=near*Math.exp(-45*(dx*dx+dy*dy));
    const u=noise(3.6*x-.66*drift,4.4*y+17+.30*drift);
    const v=noise(5*y+.58*drift,4*x+31+.34*drift);
    const band=noise(x*8+u*.60-drift*.96,y*7+v*.5+drift*.34);
    const fibre=noise(x*18+v+.65*drift,y*21+u-drift*.87);
    const speck=noise(x*58+v*1.4-drift*1.9,y*61+u*1.5+drift);
    const peak=Math.max(0,.43+.46*band+.29*fibre+.32*speck+.14*beat);
    const wave=.74+.41*beat+.76*touch;
    const accent=.5+.5*Math.sin(7*x+5*y+2.45*drift+1.46*band+.73*v);
    const k=cell*10;
    field[k]=(.013*u+.0046*band+.0017*fibre)*wave-dx*touch*.22;
    field[k+1]=(.013*v+.004*fibre+.0016*speck)*wave-dy*touch*.22;
    field[k+2]=(.004+.058*peak*peak+.009*speck+.019*accent*accent)*wave;
    field[k+3]=.002+.003*Math.abs(fibre)+.004*peak+.009*touch;
    field[k+4]=Math.max(.19,.95+.52*u+.33*band+.14*fibre+.14*speck+.34*touch);
    const wash=smooth(.10,.67,open-.17*x+.04*band);
    field[k+5]=wash;
    field[k+6]=(.18+.04*u+.021*fibre+.09*noise(107*y,19+drift*.56))*wash;
    // Displace and illuminate in distance-to-edge coordinates. This carries
    // highlights across the bridge and into each arm rather than across the page.
    field[k+7]=.037+.017*v+.014*band+.0049*fibre+.014*Math.sin(2.3*drift+6*x+5*y);
    field[k+8]=Math.max(.06,.18+1.58*accent*accent+.48*fibre+.27*v+.19*speck+.62*touch);
    field[k+9]=.018*u+.003*fibre+.013*Math.sin(12*x+8*y+drift*2.34);
   }
   for(let j=0;j<grains.length;j+=9){
    const x=grains[j],y=grains[j+1],nx=grains[j+2],ny=grains[j+3],d=grains[j+4];
    const z=grains[j+5],a=grains[j+6],b=grains[j+7],k=grains[j+8]*10;
    const loose=z*z*z, wash=field[k+5], outer=Math.max(0,1-19*d);
    const across=d-field[k+7], ridge=1/(1+19000*across*across);
    const dip=across-.018,slot=1/(1+13500*dip*dip);
    const glint=d-.008-.54*field[k+9],line=1/(1+148000*glint*glint);
    const height=outer*(field[k+2]*(loose-.042)+field[k+9]*.45);
    const spread=field[k+3]*(.19+1.42*loose)+fadeIn*(.006+.091*loose);
    const moved=.48+.80*z;
    let px=x+field[k]*moved+nx*height+a*spread+b*jitterX*.0016;
    let py=y+field[k+1]*moved+ny*height+b*spread+a*jitterY*.0016;
    px+=field[k+6]*(.12+1.5*z)+wash*a*.068-fadeIn*.063*z;
    py-=wash*(.025+.097*loose+.045*b)+fadeIn*.064*b;
    const shine=.40+1.03*a*a+.49*b*b;
    const density=field[k+4]*(1-.67*slot)*(1-.81*thin)+
     (.26+field[k+8])*(ridge*(1.12-.55*thin)+line*(.55+thin*1.38));
    const light=gain*appear*density*shine*(1-.34*loose)*(1+.72*wash);
    add(originX+scale*px,originY+scale*py,light);
    // A few sources produce short spectral fibres normal to the brush edge.
    if(d<.016&&z>.89&&field[k+2]>.016){
     const length=field[k+2]*(.73+.62*a)+.010;
     const intensity=light*(.34+.44*field[k+8])*(1-wash);
     for(let n=1;n<=10;n++){
      const dist=length*(n/10-.48);
      add(originX+scale*(px+nx*dist),originY+scale*(py+ny*dist),intensity*(1-n/11));
     }
    }
   }
   // A short exposure softens one-frame sparkle, without lag during entry.
   const hold=lastPaint<0||t<=lastPaint?0:Math.exp((lastPaint-t)/.019)*(1-.78*start);
   lastPaint=t;
   for(let i=0;i<pixels.length;i++){
    const fresh=silver[Math.min(4095,energy[i]|0)];
    const alpha=fresh+((pixels[i]>>>24)-fresh)*hold;
    pixels[i]=(alpha<<24)|0xffffff;
   }
   ctx.putImageData(image,0,0);
  };
 }
 function layout(){
  const b=link.getBoundingClientRect();
  center=[b.left+b.width/2,b.top+b.height/2];
  unit=canvas.offsetWidth/span;
  const limit=matchMedia('(pointer: coarse)').matches?448:624;
  const side=Math.round(clamp(canvas.offsetWidth*Math.min(devicePixelRatio||1,2),192,limit));
  if(canvas.width!==side){canvas.width=side;canvas.height=side;}
 }
 function resetAim(){aim.fill(0);}
 function follow(e){
  if(quiet||!center||launch!==null)return;
  const x=e.clientX-center[0],y=e.clientY-center[1];
  aim[0]=Math.tanh(x/(unit*.94));aim[1]=Math.tanh(y/(unit*.85));
  aim[2]=1-smooth(.41,.82,Math.hypot(x,y)/unit);
 }
 function tick(now){
  request=0;
  if(!present||quiet||!painter||document.hidden)return;
  request=requestAnimationFrame(tick);
  if(now-lastDraw<15)return;
  lastDraw=now;
  const dt=clamp((now-prev)*.001,0,.05);
  prev=now;time+=dt;
  for(let i=0;i<4;i++){
   const speed=i===3?24:14;
   velocity[i]+=(aim[i]-pose[i])*speed*speed*dt;
   velocity[i]*=Math.exp(-speed*1.36*dt);pose[i]+=velocity[i]*dt;
  }
  painter(launch===null?0:clamp((now-launch)/920));
  if(!link.hasAttribute('data-live'))link.setAttribute('data-live','');
 }
 function resume(){
  quiet=document.documentElement.hasAttribute('data-less-effects');
  if(quiet||document.hidden||!present||failed){
   cancelAnimationFrame(request);request=0;link.removeAttribute('data-live');return;
  }
  if(!source.naturalWidth||request)return;
  layout();
  try{painter ||= renderer();}catch{failed=true;}
  if(painter){prev=performance.now();request=requestAnimationFrame(tick);}
 }
 link.addEventListener('pointerdown',e=>{if(e.button===0){follow(e);aim[3]=1;}});
 addEventListener('pointermove',follow,{passive:true});
 for(const type of ['pointerup','pointercancel'])addEventListener(type,e=>{
  aim[3]=0;if(e.pointerType==='touch')resetAim();
 });
 document.documentElement.addEventListener('pointerleave',resetAim);
 window.addEventListener('blur',resetAim);
 link.addEventListener('keydown',e=>{
  if(e.key===' '&&!e.repeat){e.preventDefault();link.click();}
 });
 link.addEventListener('click',e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0||quiet)return;
  e.preventDefault();
  if(launch!==null)return;
  launch=performance.now();aim[3]=0;
  document.body.classList.add('is-entering');
  navigation=setTimeout(()=>location.assign(link.href),painter?920:720);
 });
 window.addEventListener('pagehide',()=>{
  clearTimeout(navigation);launch=null;present=false;time=0;
  document.body.classList.remove('is-entering');resetAim();pose.fill(0);velocity.fill(0);resume();
 });
 window.addEventListener('pageshow',()=>{present=true;resume();});
 document.addEventListener('visibilitychange',resume);
 document.addEventListener('kekey-effects-change',resume);
 source.addEventListener('load',resume,{once:true});
 source.addEventListener('error',()=>{source.src='./identity/seal-gray.svg?v=52';},{once:true});
 window.addEventListener('resize',layout);
 window.addEventListener('scroll',()=>{if(center)center[1]=link.getBoundingClientRect().top+link.offsetHeight/2;},{passive:true});
 resume();
})();
