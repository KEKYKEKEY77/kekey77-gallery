(() => {
 'use strict';
 const audio=document.querySelector('#gallery-score'),button=document.querySelector('#gallery-audio-toggle');
 if(!audio||!button)return;
 const hero=document.querySelector('#hero-video'),label=button.querySelector('.gallery-audio-label');
 const notice=document.querySelector('#gallery-audio-status');
 const track='./media/yu-ambience.mp3';
 audio.loop=true;
 const key='kekey-music-v1';
 let enabled=true, active=true, attempt=0, waiting=false, resumeAt=0;
 function read(){
  try{return JSON.parse(sessionStorage.getItem(key))||{};}catch{return {};}
 }
 function save(){
  try{sessionStorage.setItem(key,JSON.stringify({enabled,track,position:resumeAt||audio.currentTime}));}catch{}
 }
 function sync(){
  const playing=!audio.paused&&!audio.ended&&!audio.error;
  button.setAttribute('aria-pressed',String(playing));
  button.title=(playing?'暂停':'播放')+'背景音乐 · Yu Ambience · Garage Heathen';
  label.textContent=playing?'音乐开启':enabled&&waiting?'开启音乐':'音乐关闭';
 }
 function pause(){
  attempt++;
  audio.pause();
  sync();
 }
 function available(){
  return enabled&&active&&!document.hidden&&(!hero||hero.muted);
 }
 async function start(){
  if(!available()||!audio.paused||audio.error)return;
  const token=++attempt;
  try{
   await audio.play();
   if(token===attempt){waiting=false;notice.textContent='';}
  }catch(error){
   if(token!==attempt)return;
   if(error.name==='NotAllowedError')waiting=true;
   else if(error.name!=='AbortError'&&!audio.error)notice.textContent='音乐未能播放，请重试。';
  }
  if(token===attempt)sync();
 }
 // A cold mobile load can discard a seek made before the stream is seekable.
 function resumePosition(){
  if(!resumeAt)return;
  if(resumeAt>=audio.duration){resumeAt=0;return;}
  const ranges=audio.seekable;
  for(let i=0;i<ranges.length;i++){
   if(ranges.start(i)<=resumeAt&&resumeAt<=ranges.end(i)){
    audio.currentTime=resumeAt;
    resumeAt=0;
    break;
   }
  }
 }
 for(const event of ['loadedmetadata','progress','canplay','timeupdate'])audio.addEventListener(event,resumePosition);
 function restore(fresh){
  const saved=read();
  enabled=saved.enabled!==false;
  // The previous two-track player stored this track at index 1.
  const sameTrack=saved.track===track||(!saved.track&&saved.index===1);
  resumeAt=!fresh&&sameTrack&&Number.isFinite(saved.position)&&saved.position>0?saved.position:0;
  audio.src=track;
  sync();save();start();
 }
 audio.addEventListener('playing',()=>{waiting=false;sync();});
 audio.addEventListener('pause',sync);
 audio.addEventListener('error',()=>{
  if(!audio.error)return;
  notice.textContent='音乐暂时无法播放，请重试。';
  sync();
 });
 button.addEventListener('click',()=>{
  if(!audio.paused&&!audio.ended){
   enabled=false;waiting=false;pause();
  }else{
   enabled=true;notice.textContent='';
   if(audio.error)audio.load();
   if(hero&&!hero.muted)hero.muted=true;
   start();
  }
  save();
 });
 // Retry directly in a user gesture when autoplay was blocked.
 function unlock(event){
  if(!event.isTrusted||event.target.closest?.('#gallery-audio-toggle,#sound'))return;
  if(event.type==='keydown'&&(event.repeat||!['Enter',' '].includes(event.key)))return;
  if(audio.paused)start();
 }
 document.addEventListener('click',unlock,true);
 document.addEventListener('keydown',unlock,true);
 hero?.addEventListener('volumechange',()=>{if(hero.muted)start();else pause();});
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(active)save();pause();}
  else start();
 });
 window.addEventListener('pagehide',()=>{save();active=false;pause();});
 window.addEventListener('pageshow',e=>{if(e.persisted){active=true;restore(false);}});
 restore(performance.getEntriesByType('navigation')[0]?.type==='reload');
 button.hidden=false;
})();
