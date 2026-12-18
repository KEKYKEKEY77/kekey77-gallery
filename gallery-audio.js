(() => {
 'use strict';
 const audio=document.querySelector('#gallery-score'),button=document.querySelector('#gallery-audio-toggle');
 if(!audio||!button)return;
 const hero=document.querySelector('#hero-video'),label=button.querySelector('.gallery-audio-label');
 const notice=document.querySelector('#gallery-audio-status');
 const tracks=[
  {src:'./media/jade-rabbit.mp3',title:'Jade Rabbit (feat. Mindy Meng Wang) (Snippets) · 马海平 MHP'},
  {src:'./media/yu-ambience.mp3',title:'Yu Ambience · Garage Heathen'}
 ];
 const key='kekey-music-v1';
 let enabled=true, active=true, index=-1, attempt=0, waiting=false, failed=0;
 function read(){
  try{return JSON.parse(sessionStorage.getItem(key))||{};}catch{return {};}
 }
 function save(){
  try{sessionStorage.setItem(key,JSON.stringify({enabled,index,position:audio.currentTime}));}catch{}
 }
 function sync(){
  const playing=!audio.paused&&!audio.ended&&!audio.error;
  button.setAttribute('aria-pressed',String(playing));
  button.title=(playing?'暂停':'播放')+'背景音乐 · '+tracks[index].title;
  label.textContent=playing?'音乐开启':enabled&&waiting?'开启音乐':'音乐关闭';
 }
 function pick(next,position=0){
  attempt++;
  index=next;
  audio.src=tracks[index].src;
  if(Number.isFinite(position)&&position>0)audio.currentTime=position;
  waiting=false;
  sync();save();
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
   if(token===attempt){waiting=false;failed=0;notice.textContent='';}
  }catch(error){
   if(token!==attempt)return;
   if(error.name==='NotAllowedError')waiting=true;
   else if(error.name!=='AbortError'&&!audio.error)notice.textContent='音乐未能播放，请重试。';
  }
  if(token===attempt)sync();
 }
 function nextTrack(){
  // A shuffled two-song rotation never repeats a song back to back.
  pick((index+1)%tracks.length);
  start();
 }
 function restore(fresh){
  const saved=read();
  enabled=saved.enabled!==false;
  if(!fresh&&Number.isInteger(saved.index)&&tracks[saved.index])pick(saved.index,saved.position);
  else pick(Math.floor(Math.random()*tracks.length));
  start();
 }
 audio.addEventListener('playing',()=>{waiting=false;sync();});
 audio.addEventListener('pause',sync);
 audio.addEventListener('ended',nextTrack);
 audio.addEventListener('error',()=>{
  if(!audio.error)return;
  if(++failed<tracks.length){nextTrack();return;}
  notice.textContent='音乐暂时无法播放，请重试。';
  sync();
 });
 button.addEventListener('click',()=>{
  if(!audio.paused&&!audio.ended){
   enabled=false;waiting=false;pause();
  }else{
   enabled=true;failed=0;notice.textContent='';
   if(audio.error)pick(index);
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
