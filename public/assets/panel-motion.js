/* Optional, short UI transitions. No delays, DOM cloning or data changes. */
(()=>{'use strict';
const key='idv-panel-motion-v1',root=document.documentElement;
const media=typeof window.matchMedia==='function'?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
let enabled=true;try{enabled=localStorage.getItem(key)!=='off'}catch{}
const running=new Map();let pending=null,activeSwap=null,swapGeneration=0;
const effective=()=>enabled&&!media?.matches&&!document.hidden;
function cancel(){stopWatching();finishSwap();for(const a of running.values())a.cancel();running.clear()}
function sync(){
 const on=effective();root.dataset.panelMotion=on?'on':'off';if(!on)cancel();
 const b=document.getElementById('panelMotionToggle');if(!b)return;
 b.setAttribute('aria-pressed',String(enabled));b.title=media?.matches?'Übergänge: reduzierte Bewegung im Betriebssystem aktiv':enabled?'Weiche Übergänge ausschalten':'Weiche Übergänge einschalten';
 b.setAttribute('aria-label',b.title);const label=b.querySelector('span');if(label)label.textContent='Übergänge '+(on?'an':'aus');
}
function set(value){enabled=Boolean(value);try{localStorage.setItem(key,enabled?'on':'off')}catch{}sync();return enabled}
function play(target,kind='page'){
 if(!effective()||!target?.isConnected||typeof target.animate!=='function')return;
 if(activeSwap?.target&&(activeSwap.target===target||activeSwap.target.contains(target)||activeSwap.target.contains(target.getRootNode?.()?.host||target)))return;
 // Avoid overlapping animations of the same view or its parent/children.
 for(const [el,a] of running)if(!el.isConnected||el===target||el.contains(target)||target.contains(el)){a.cancel();running.delete(el)}
 // A restrained, continuous ease-out with no blank frame or animated layout.
 const variants={
   page:{from:.81,y:7,ms:260},
   tab:{from:.86,y:5,ms:230},
   menu:{from:.84,y:4,ms:220},
   title:{from:.78,y:4,ms:220}
 };
 const immersive=root.dataset.workspaceMode==='modern';
 const modernVariants={page:{from:.88,y:7,ms:320,scale:1},tab:{from:.88,y:5,ms:270,scale:1},menu:{from:.85,y:5,ms:270,scale:1},title:{from:.85,y:4,ms:270,scale:1}};
 const v=(immersive?modernVariants:variants)[kind]||variants.tab;
 const frames=[{opacity:v.from,transform:'translateY('+v.y+'px)'+(immersive?' scale('+(v.scale||1)+')':'')},{opacity:1,transform:'translateY(0)'+(immersive?' scale(1)':'')}];
 const a=target.animate(frames,{duration:v.ms,easing:immersive?'cubic-bezier(.16,1,.3,1)':'cubic-bezier(.22,1,.36,1)'});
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
// Snapshot only the workspace; navigation, wallpaper and controls remain live.
function finishSwap(){
 const current=activeSwap;if(!current)return;
 activeSwap=null;current.transition?.skipTransition?.();
 delete root.dataset.panelSwap;
 current.target.removeAttribute('data-motion-swap');
 // A visibility/motion change must not discard an already requested navigation.
 current.commit();
}
function swap(target,update,kind='page'){
 stopWatching();
 const generation=++swapGeneration;
 if(activeSwap){
   const old=activeSwap;activeSwap=null;old.transition?.skipTransition?.();
   old.target.removeAttribute('data-motion-swap');delete root.dataset.panelSwap;
 }
 let committed=false;
 const commit=()=>{if(committed||generation!==swapGeneration)return;committed=true;update();};
 const fallback=()=>{commit();play(target,kind);};
 if(!effective()||!target?.isConnected){commit();return;}
 // Huge scrollable surfaces can produce expensive snapshots. Use one cheap
 // compositor animation instead, and never wait for an animation before rendering.
 const maxHeight=Math.max(700,window.innerHeight||800)*2.5;
 const canSnapshot=root.dataset.workspaceMode!=='modern'&&kind==='page'&&target.id==='inhalt'&&typeof document.startViewTransition==='function'
   &&target.scrollHeight<=maxHeight&&target.clientWidth<=2200;
 if(!canSnapshot){fallback();return;}
 for(const [el,a] of running)if(el===target||target.contains(el)){a.cancel();running.delete(el);}
 const state={target,commit,transition:null};activeSwap=state;
 root.dataset.panelSwap='on';target.setAttribute('data-motion-swap','workspace');
 try{
   const transition=document.startViewTransition(commit);state.transition=transition;
   const cleanup=()=>{
     if(activeSwap!==state)return;
     activeSwap=null;delete root.dataset.panelSwap;target.removeAttribute('data-motion-swap');
   };
   transition.ready?.catch(()=>{});
   transition.updateCallbackDone?.catch(()=>{});
   transition.finished.then(cleanup,()=>{try{commit();}finally{cleanup();}});
 }catch(err){
   if(activeSwap===state){activeSwap=null;delete root.dataset.panelSwap;target.removeAttribute('data-motion-swap');}
   fallback();
 }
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
 window.IDVMotion={play,begin,swap,finishSwap,set,isEnabled:effective};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
