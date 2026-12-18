(() => {
 'use strict';
 const video=document.querySelector('#hero-video'), play=document.querySelector('#video-toggle'), sound=document.querySelector('#sound');
 const lessMotion=()=>document.documentElement.hasAttribute('data-less-effects');
 let wantsPlay=!lessMotion(), visible=false, caseOpen=false, manuallyPaused=false;
 function sync(){
  const playing=!video.paused&&!video.ended;
  const action=(playing?'暂停':'播放')+'首页视频';
  play.dataset.playing=String(playing);
  play.setAttribute('aria-label',action);play.title=action;
  const audio=(video.muted?'打开':'关闭')+'视频声音';
  sound.setAttribute('aria-pressed',String(!video.muted));
  sound.setAttribute('aria-label',audio);sound.title=audio;
 }
 function update(){
  if(wantsPlay&&visible&&!document.hidden&&!caseOpen){if(video.paused)video.play().catch(sync);}
  else if(!video.paused){video.pause();}
  sync();
 }
 play.addEventListener('click',()=>{
  wantsPlay=video.paused;
  manuallyPaused=!wantsPlay;
  if(wantsPlay){video.play().catch(sync);}else{video.pause();}
  sync();
 });
 sound.addEventListener('click',()=>{video.muted=!video.muted;sync();});
 for(const event of ['play','pause','volumechange','ended'])video.addEventListener(event,sync);
 function fail(){play.hidden=true;sound.hidden=true;}
 video.addEventListener('error',fail);
 video.querySelector('source').addEventListener('error',fail);
 video.addEventListener('loadedmetadata',()=>{play.hidden=false;sound.hidden=false;});
 if(video.readyState>=1){play.hidden=false;sound.hidden=false;}
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update();},{threshold:0}).observe(video);
 document.addEventListener('visibilitychange',update);
 document.addEventListener('kekey-case-state',e=>{caseOpen=e.detail;update();});
 function motionChanged(){
  wantsPlay=!lessMotion()&&!manuallyPaused;
  update();
 }
 document.addEventListener('kekey-effects-change',motionChanged);
 sync();
})();
