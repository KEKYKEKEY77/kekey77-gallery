(() => {
'use strict';
const canvas=document.getElementById('scene'),stage=document.getElementById('stage'),reduce=matchMedia('(prefers-reduced-motion:reduce)');
const S=`
precision highp float;
uniform vec2 res, camera, pointer;
uniform vec3 drop;
uniform float tm, approach;
float box(vec3 p,vec3 b){vec3 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,max(d.y,d.z)),0.);}
float ar(vec2 p, float r, float h){p.y-=h;return length(vec2(p.x,max(p.y,0.)))-r;}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
vec2 nearM(vec2 a,float d,float m){return d<a.x?vec2(d,m):a;}
vec2 scene(vec3 p){
  float openings=min(ar(vec2(p.z+1.0,p.y),1.09,2.06),ar(vec2(p.z+3.18,p.y),.74,1.86));
  float left=max(box(p-vec3(-3.35,2.71,-2.53),vec3(.22,5.6,5.9)),-openings);
  float w1=box(p-vec3(.85,2.05,-6.2),vec3(.39,1.04,1.));
  float w2=box(p-vec3(2.53,3.25,-6.2),vec3(.69,1.46,1.));
  float rear=max(box(p-vec3(.55,2.72,-6.2),vec3(7.2,5.6,.22)),-min(w1,w2));
  vec2 r=vec2(min(left,rear),1.);
  r=nearM(r,box(p-vec3(.50,.46,-5.54),vec3(5.1,.47,.55)),2.);
  for(int i=0;i<7;i++){float f=float(i); r=nearM(r,box(p-vec3(-.57,.055+f*.064,-4.18-f*.155),vec3(1.14,.068+f*.064,.86-f*.133))-.018,2.);}
  r=nearM(r,length(p-vec3(1.55,1.49,-5.17))-.56,3.);
  vec3 a=(p-vec3(1.54,.06,-2.37))/vec3(.73,.46,.61);
  float ad=(length(a)-1.)*.51+(noise(p.xz*5.0+p.y*3.)-.5)*.095+(noise(p.xz*12.+p.y*6.)-.5)*.025;
  vec3 b=(p-vec3(3.24,.04,-.46))/vec3(.96,.31,.75);
  float bd=(length(b)-1.)*.30+(noise(p.xz*5.0+p.y*3.)-.5)*.06;
  r=nearM(r,min(ad,bd),4.);
  return r;
}
vec2 trace(vec3 ro,vec3 rd,float limit){float d=0.;vec2 s;for(int i=0;i<59;i++){s=scene(ro+rd*d);if(s.x<.0025+d*.0009)return vec2(d,s.y);d+=max(.003,s.x*.94);if(d>limit)break;}return vec2(limit,0.);}
vec3 nrm(vec3 p){vec2 e=vec2(.004,0);return normalize(vec3(scene(p+e.xyy).x-scene(p-e.xyy).x,scene(p+e.yxy).x-scene(p-e.yxy).x,scene(p+e.yyx).x-scene(p-e.yyx).x));}
vec3 sky(vec3 rd){float h=rd.y;vec3 c=mix(vec3(.34,.42,.54),vec3(.074,.105,.17),smoothstep(-.08,.39,h));float a=atan(rd.z,rd.x);float hills=-.065+sin(a*3.+1.)*.046+sin(a*7.+1.)*.044+sin(a*16.)*.017;float farh=-.045+sin(a*5.9-1.)*.05+sin(a*3.2)*.032; c=mix(c,vec3(.20,.253,.33),.73*(1.-smoothstep(farh-.008,farh+.014,h)));c=mix(c,vec3(.10,.144,.225),.8*(1.-smoothstep(hills-.010,hills+.004,h)));return mix(c,vec3(.51,.49,.46),.075*noise(vec2(a*5.,h*18.))*(1.-smoothstep(.0,.32,h)));}
vec3 shade(vec3 ro,vec3 rd,vec2 hit){
 if(hit.y<.5)return sky(rd);
 vec3 p=ro+rd*hit.x, n=nrm(p);
 vec3 light=normalize(vec3(-.5,.72,.6));
 float dif=max(.0,dot(n,light));
 float f=pow(1.-abs(dot(-rd,n)),2.);
 float broad=smoothstep(-.25,.22,p.x+.26*p.y+.12*p.z+.6);
 float tone=.70+.21*dif;
 vec3 c=vec3(.23,.25,.28)*tone;
 float tex=(noise(p.xz*19.+p.y*14.)-.5)*.018+(noise(p.xy*3.+p.z*2.)-.5)*.031;
 if(hit.y<2.5){c=mix(vec3(.12,.144,.19)*(.89+.18*dif),vec3(.33,.32,.313)*(.84+.20*dif),broad);c+=tex; if(hit.y>1.5)c=mix(c,vec3(.49,.45,.39)*(.62+.27*dif),.46);else{float arches=min(abs(ar(vec2(p.z+1.0,p.y),1.09,2.06)),abs(ar(vec2(p.z+3.18,p.y),.74,1.86)));float nearEdge=p.x<-3.04?max(0.,1.-arches/.21):max(0.,1.-min(abs(box(p-vec3(.85,2.05,-6.2),vec3(.39,1.04,1.))),abs(box(p-vec3(2.53,3.25,-6.2),vec3(.69,1.46,1.))))/.14);vec3 rim=mix(vec3(.52,.39,.27),vec3(.25,.44,.62),smoothstep(.05,.95,nearEdge));c=mix(c,rim,.40*nearEdge);}}
 if(hit.y>2.5&&hit.y<3.5){vec3 pearl=mix(vec3(.29,.33,.41),vec3(.77,.70,.57),pow(dif,.7));c=mix(pearl,vec3(.37,.53,.68),.53*f);c+=vec3(.25,.21,.16)*pow(max(0.,dot(n,normalize(light-rd))),13.);}
 if(hit.y>3.5){float str=noise(p.xy*7.+p.z*5.);c=mix(vec3(.105,.14,.19),vec3(.29,.29,.295),.4+.3*dif+.27*str)+tex;}
 if(hit.y<2.5){vec2 sh=(p.xz-vec2(1.78,-5.29))/vec2(.64,.40); float sphereShade=exp(-dot(sh,sh)*1.6)*smoothstep(.45,.89,p.y); c*=1.-.21*sphereShade;}
 float fade=clamp(hit.x*.012,0.,.24);return mix(c,vec3(.095,.124,.174),fade*.72);
}
void main(){
 vec2 uv=(2.*gl_FragCoord.xy-res)/res.y;
 float zoom=1.62+approach*.36;
 float az=camera.x-.12+pointer.x*.047;
 float el=camera.y-.105+pointer.y*.035;
 vec3 fw=normalize(vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el)));
 vec3 rt=normalize(cross(fw,vec3(0,1,0))), up=cross(rt,fw);
 vec3 ro=vec3(.24+camera.x*.34,1.95+camera.y*.19,3.45-approach*.9);
 vec3 rd=normalize(fw*zoom+uv.x*rt+uv.y*up);
 vec2 h=trace(ro,rd,34.);
 float wt=rd.y<-.004?-ro.y/rd.y:150.;
 vec3 c;
 if(wt<h.x&&wt<34.){
  vec3 wp=ro+rd*wt;
  float d=length(wp.xz-drop.xy),age=drop.z;
  float ring=sin(d*20.-age*9.)*.19*exp(-d*1.8-age*.8)*exp(-abs(d-age*1.3)*3.5);
  float sx=cos(wp.x*2.3+wp.z*5.7+tm*1.3)*.012+cos(wp.z*12.+wp.x*3.-tm*2.)*.007;
  float sy=sin(wp.x*5.2+wp.z*13.+tm*1.7)*.009+cos(wp.z*7.-tm*.94)*.013;
  vec3 wn=normalize(vec3(sx+ring,1.,sy+ring*.62));
  vec3 rr=reflect(rd,wn);vec3 refl=shade(wp+vec3(0,.025,0),rr,trace(wp+vec3(0,.025,0),rr,23.));
  float fres=.64+.27*pow(1.-abs(dot(wn,rd)),1.8);
  c=mix(vec3(.061,.076,.106),refl,fres*.88)+.028*pow(max(0.,dot(rr,normalize(vec3(-.45,.55,-.42)))),7.);
  vec2 rrk=(wp.xz-vec2(1.54,-2.37))/vec2(1.02,.73); c*=1.-.19*exp(-dot(rrk,rrk)*1.25);
  c+=sin((wp.z+.3*wp.x)*11.+tm)*.007;
 }else{c=shade(ro,rd,h);}
 vec2 p=gl_FragCoord.xy/res;
 float vign=1.-.13*dot(p-.5,p-.5)*2.;c*=vign;
 c+=.019*(hash(gl_FragCoord.xy+floor(tm*13.))-.5);
 for(int i=0;i<9;i++){float k=float(i);vec2 s=vec2(fract(hash(vec2(k,14.))+sin(tm*.2+k)*.028),fract(hash(vec2(3.,k))-tm*(.004+hash(vec2(k,7.))*.010)));float d=length((p-s)*vec2(res.x/res.y,1.));c+=vec3(.52,.60,.69)*(.19*exp(-d*650.)+.07*exp(-d*160.));}
 c=mix(c,vec3(.038,.048,.067),.045);
 gl_FragColor=vec4(c,1.);
}`;
const mobile=matchMedia('(max-width: 660px), (pointer: coarse)').matches || window.self!==window.top;
const explore=document.getElementById('explore');
let wants3D=!mobile&&!reduce.matches;
let gl,p,u={},booted=false,queued=false;
function boot(){
 if(booted||!wants3D)return;
 booted=true;
 try{
 gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance'});
 if(!gl)throw Error('no WebGL');
 function shader(kind,src){const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
 p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,'attribute vec2 xy; void main(){gl_Position=vec4(xy,0.,1.);}'));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,S));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const a=gl.getAttribLocation(p,'xy');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);for(const k of ['res','camera','pointer','drop','tm','approach'])u[k]=gl.getUniformLocation(p,k);
 }catch(error){ console.warn('Water Gallery: using illustrated fallback.',error.message);gl=null;stage.dataset.render='fallback'; }
}
function scheduleBoot(){
 if(booted||queued||!wants3D||drag)return;
 queued=true;
 // The illustration, project navigation and entry buttons paint before driver compilation.
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  setTimeout(()=>{queued=false;if(inView)boot();},mobile?360:100);
 }));
}
let yaw=0,pitch=0,dyaw=0,dpitch=0,px=0,py=0,tx=0,ty=0,v=0,w=0,step=0,zoom=0,tap=[0,0,-999],drag=null,inView=true,raf=0,lastDrop=0,lastFrame=0;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const move=(dx,dy)=>{dyaw=clamp(dyaw-dx,-.69,.72);dpitch=clamp(dpitch+dy,-.27,.27);};
function ripple(e){let b=stage.getBoundingClientRect(),x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height;const aspect=b.width/b.height,az=yaw-.12+px*.047,el=pitch-.105+py*.035,zoomF=1.62+zoom*.36,ux=(2*x-1)*aspect,uy=1-2*y;
 const rdY=Math.sin(el)*zoomF+uy*Math.cos(el);if(rdY>=-.08)return;
 const rdX=Math.sin(az)*Math.cos(el)*zoomF+ux*Math.cos(az)-uy*Math.sin(az)*Math.sin(el);
 const rdZ=-Math.cos(az)*Math.cos(el)*zoomF+ux*Math.sin(az)+uy*Math.cos(az)*Math.sin(el);
 const t=-(1.95+pitch*.19)/rdY;tap=[clamp(.24+yaw*.34+rdX*t,-8,8),clamp(3.45-zoom*.9+rdZ*t,-9,7),performance.now()/1000];stage.dataset.ripple=String(Math.round(tap[2]*1000));}
stage.addEventListener('pointerdown',e=>{if(e.button!==0||drag)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};v=w=0;stage.setPointerCapture(e.pointerId);stage.dataset.moving='true';ripple(e);});
stage.addEventListener('pointermove',e=>{const b=stage.getBoundingClientRect();tx=(e.clientX-b.left)/b.width*2-1;ty=1-(e.clientY-b.top)/b.height*2;if(drag?.id===e.pointerId){v=(e.clientX-drag.x)/b.width*1.42;w=(e.clientY-drag.y)/b.height*.65;move(v,w);drag.x=e.clientX;drag.y=e.clientY;}if(performance.now()-lastDrop>170&&(e.pointerType==='mouse'||drag)){ripple(e);lastDrop=performance.now();}});
function enableScene(){
 if(wants3D)return;
 wants3D=true;scheduleBoot();
}
function release(e){if(drag?.id!==e.pointerId)return;drag=null;stage.dataset.moving='false';if(e.type==='pointerup'&& Math.abs(dyaw-yaw)>.018)enableScene();if(e.type!=='pointerup'||reduce.matches)v=w=0;}
stage.addEventListener('pointerup',release);stage.addEventListener('pointercancel',release);stage.addEventListener('lostpointercapture',release);stage.addEventListener('pointerleave',()=>{tx=ty=0;});
stage.addEventListener('keydown',e=>{const d={ArrowLeft:[.115,0],ArrowRight:[-.115,0],ArrowUp:[0,.073],ArrowDown:[0,-.073]}[e.key];if(d){e.preventDefault();move(...d);}else if(e.key==='Home'){e.preventDefault();dyaw=dpitch=0;}});
explore.addEventListener('click',()=>{enableScene();stage.focus({preventScroll:true});dyaw=Math.abs(dyaw)>.12?0:-.32;v=w=0;});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();gl=null;stage.dataset.render='fallback';});
function frame(ts){
 raf=requestAnimationFrame(frame);
 if(!inView||document.hidden)return;
 if(ts-lastFrame<31)return;
 const dt=Math.min((ts-lastFrame)||33,66);lastFrame=ts;
 if(!drag){move(v*.55,w*.55);v*=.76;w*=.76;}
 step=reduce.matches?1:1-Math.pow(.86,dt/16.7);
 yaw+=(dyaw-yaw)*step;pitch+=(dpitch-pitch)*step;px+=(tx-px)*step;py+=(ty-py)*step;zoom+=(0-zoom)*(reduce.matches?1:.066);
 stage.dataset.view=yaw.toFixed(3)+','+pitch.toFixed(3);
 if(!gl){scheduleBoot();stage.style.backgroundPosition=(50+yaw*14)+'% '+(50+pitch*13)+'%';return;}
 const b=stage.getBoundingClientRect(),scale=Math.min(1,(mobile?335:810)/b.width,(mobile?520:575)/b.height),cw=Math.max(2,Math.round(b.width*scale)),ch=Math.max(2,Math.round(b.height*scale));
 if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;gl.viewport(0,0,cw,ch);}
 gl.uniform2f(u.res,cw,ch);gl.uniform2f(u.camera,yaw,pitch);gl.uniform2f(u.pointer,reduce.matches?0:px,reduce.matches?0:py);gl.uniform3f(u.drop,tap[0],tap[1],reduce.matches?99:Math.min(99,ts/1000-tap[2]));gl.uniform1f(u.tm,reduce.matches?0:ts/1000);gl.uniform1f(u.approach,zoom);gl.drawArrays(gl.TRIANGLES,0,3);
 if(stage.dataset.render!=='webgl'){stage.dataset.render='webgl';explore.querySelector('span').textContent='拖动探索';}
}
if(mobile)explore.querySelector('span').textContent='点此开启 3D';
new IntersectionObserver(e=>{inView=e[0].isIntersecting;}).observe(stage);
raf=requestAnimationFrame(frame);
})();
