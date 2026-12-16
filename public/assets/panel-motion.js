/* Optional, short UI transitions. No delays, DOM cloning or data changes. */
(()=>{'use strict';
const key='idv-panel-motion-v1',root=document.documentElement;
const media=typeof window.matchMedia==='function'?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
let enabled=true;try{enabled=localStorage.getItem(key)!=='off'}catch{}
const running=new Map();let pending=null;
const effective=()=>enabled&&!media?.matches&&!document.hidden;
function cancel(){stopWatching();for(const a of running.values())a.cancel();running.clear()}
function sync(){
 const on=effective();root.dataset.panelMotion=on?'on':'off';if(!on)cancel();
 const b=document.getElementById('panelMotionToggle');if(!b)return;
 b.setAttribute('aria-pressed',String(enabled));b.title=media?.matches?'Übergänge: reduzierte Bewegung im Betriebssystem aktiv':enabled?'Weiche Übergänge ausschalten':'Weiche Übergänge einschalten';
 b.setAttribute('aria-label',b.title);const label=b.querySelector('span');if(label)label.textContent='Übergänge '+(on?'an':'aus');
}
function set(value){enabled=Boolean(value);try{localStorage.setItem(key,enabled?'on':'off')}catch{}sync();return enabled}
function play(target,kind='page'){
 if(!effective()||!target?.isConnected||typeof target.animate!=='function')return;
 // Avoid overlapping animations of the same view or its parent/children.
 for(const [el,a] of running)if(!el.isConnected||el===target||el.contains(target)||target.contains(el)){a.cancel();running.delete(el)}
 // Keep content readable and interactive throughout; never animate layout or blur.
 const frames=[{opacity:kind==='menu'?.88:.86,transform:'translateY('+(kind==='page'?5:3)+'px)'},{opacity:1,transform:'translateY(0)'}];
 const a=target.animate(frames,{duration:kind==='page'?190:140,easing:'cubic-bezier(.2,.7,.25,1)'});
 running.set(target,a);const done=()=>{if(running.get(target)===a)running.delete(target)};
 a.onfinish=done;a.oncancel=done;
}
function stopWatching(){
 if(!pending)return;
 const p=pending;pending=null;p.observer?.disconnect();clearTimeout(p.timer);if(p.frame!==null)cancelAnimationFrame(p.frame);
}
// One animation per navigation, even when an asynchronous module replaces its shell.
function begin(target){
 stopWatching();if(!effective()||!target?.isConnected)return;
 const p={target,observer:null,timer:null,frame:null};pending=p;
 p.frame=requestAnimationFrame(()=>{
  if(pending!==p)return;
  p.frame=null;stopWatching();
  if(target.isConnected)play(target,'page');
 });
}
function visibility(){
 root.dataset.panelVisible=document.hidden?'no':'yes';
 if(document.hidden)cancel();
}
document.addEventListener('visibilitychange',visibility);
visibility();
function init(){const b=document.getElementById('panelMotionToggle');if(b)b.addEventListener('click',()=>set(!enabled));sync()}
 if(media?.addEventListener)media.addEventListener('change',sync);else if(media?.addListener)media.addListener(sync);
 window.addEventListener('storage',e=>{if(e.key===key){enabled=e.newValue!=='off';sync()}});
 window.IDVMotion={play,begin,set,isEnabled:effective};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();