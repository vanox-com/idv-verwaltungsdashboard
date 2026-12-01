/* Optional, short UI transitions. No delays, DOM cloning or data changes. */
(()=>{'use strict';
const key='idv-panel-motion-v1',root=document.documentElement;
const media=typeof window.matchMedia==='function'?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
let enabled=true;try{enabled=localStorage.getItem(key)!=='off'}catch{}
const running=new Map();let pending=null;
const effective=()=>enabled&&!media?.matches;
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
 const frames=kind==='tab'?[{opacity:.32,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}]:[{opacity:.22,transform:'translateY(11px)'},{opacity:1,transform:'translateY(0)'}];
 const a=target.animate(frames,{duration:kind==='tab'?280:340,easing:'cubic-bezier(.22,.61,.36,1)'});
 running.set(target,a);const done=()=>{if(running.get(target)===a)running.delete(target)};
 a.onfinish=done;a.oncancel=done;
}
function stopWatching(){
 if(!pending)return;
 const p=pending;pending=null;p.observer?.disconnect();clearTimeout(p.timer);if(p.frame!==null)cancelAnimationFrame(p.frame);
}
// A navigation is the only trigger. Render immediately; give the first late
// content replacement its own entrance if the module initially shows a shell.
function begin(target){
 stopWatching();if(!effective()||!target?.isConnected)return;
 const p={target,observer:null,timer:null,frame:null,initialPlayed:false,late:false,contentReady:false};pending=p;
 function schedule(){
  if(p.frame!==null)return;
  p.frame=requestAnimationFrame(()=>{
   p.frame=null;if(pending!==p||!effective()||!target.isConnected){if(pending===p)stopWatching();return}
   play(target,'page');
   if(p.initialPlayed||p.contentReady){stopWatching();return}
   p.initialPlayed=true;
  });
 }
 if(typeof MutationObserver==='function'){
  p.observer=new MutationObserver(records=>{
   if(pending!==p)return;
   // Ignore text-only countdown/clock updates and insignificant row changes.
   const meaningful=records.some(r=>r.type==='childList'&&Array.from(r.addedNodes).some(n=>n.nodeType===1&&(n.matches('section,main,article,.box,.card,table,.forms-list,.review-layout')||n.querySelector('section,article,.box,.card,table,.forms-list,.review-layout')||n.childElementCount>=3)));
   if(!meaningful)return;
   if(p.initialPlayed){if(p.late)return;p.late=true;p.observer.disconnect();schedule();}
   else {p.contentReady=true;schedule();}
  });
  p.observer.observe(target,{childList:true,subtree:true});
 }
 p.timer=setTimeout(()=>{if(pending===p)stopWatching()},8000);
 schedule();
}
function init(){const b=document.getElementById('panelMotionToggle');if(b)b.addEventListener('click',()=>set(!enabled));sync()}
 if(media?.addEventListener)media.addEventListener('change',sync);else if(media?.addListener)media.addListener(sync);
 window.addEventListener('storage',e=>{if(e.key===key){enabled=e.newValue!=='off';sync()}});
 window.IDVMotion={play,begin,set,isEnabled:effective};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();