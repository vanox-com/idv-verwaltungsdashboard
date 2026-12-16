/* Opt-in app shell. Same routes, same server permissions, no account-wide changes. */
(()=>{'use strict';
const root=document.documentElement;
const keyPrefix='idv-workspace-mode-v1:';
const descriptions={
 uebersicht:'Deine Zentrale für den Dienstalltag.',
 personal:'Personal, Dienstzeiten und Laufbahnen.',
 organisation:'Vorlagen, Abläufe und Zusammenarbeit.',
 vorgaenge:'Entscheidungen, Regelwerk und Vorgänge.',
 ausbildung:'Lernen, unterrichten und prüfen.',
 verwaltung:'System, Rechte und Organisation.'
};
const colors={uebersicht:'119,161,239',personal:'102,173,237',organisation:'170,149,240',vorgaenge:'239,172,111',ausbildung:'110,201,170',verwaltung:'153,173,206'};
const metricColors={pers:'108,176,255',bef:'242,187,115',rout:'172,153,242',dis:'242,137,150'};
const widgetKeys=['metrics','favorites','recent','workspaces'],metricKeys=['pers','bef','rout','dis'];
const widgetNames={metrics:'Dienstlage',favorites:'Meine Favoriten',recent:'Zuletzt verwendet',workspaces:'Arbeitsbereiche'};
let account=null,mode='classic',user=null,current='dash',signature='',searchDialog=null,hub=null,favorites=[],recent=[],dashboard={},detailCatalog=[],preferences=normalizePreferences(null);
const el=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function identity(u){return u?.id!=null?String(u.id):u?.dienstnummer?'dn:'+String(u.dienstnummer):null}
function permitted(u){return MODS.filter(m=>panelCan(u,m[0]));}
function groups(u){
 const allowed=new Map(permitted(u).map(m=>[m[0],m]));
 return NAV_GRUPPEN.map(g=>({...g,items:g.module.filter(id=>allowed.has(id)).map(id=>allowed.get(id))})).filter(g=>g.items.length);
}
function stored(id){try{return id&&localStorage.getItem(keyPrefix+id)==='modern'?'modern':'classic'}catch{return 'classic'}}
function save(id,value){try{if(id)localStorage.setItem(keyPrefix+id,value);return true}catch{return false}}
const appDescriptions={pers:'Personalakten, Dienstgrade und Mitarbeiterverwaltung',bef:'Fällige Beförderungen und Rangänderungen',assessment:'Einstellungstests und Wiedereinstieg',dienstzeiten:'Dienststunden, Schichten und Anwesenheit',abm:'Abwesenheiten und Urlaubsübersicht',rout:'Regelmäßige Aufgaben und Rückgaben',statistik:'Entwicklung und Struktur der Mannschaft',chk:'Aufgaben und Checklisten verwalten',texte:'Vorlagen für den Dienstalltag',org:'Organisation und Zuständigkeiten',umfragen:'Abstimmungen erstellen und auswerten',bewerberportal:'Interne Stellen und Bewerbungen',kue:'Kündigungen und Rücknahmen',dis:'Disziplinarische Vorgänge bearbeiten',rl:'Richtlinien und Regelwerk',sperr:'Sperrfristen verwalten',bl:'Blacklist einsehen',ausbildung:'Ausbildungsstand und offene Module', 'ausbildung-pma':'Fortschritt der Polizeimeisteranwärter', 'ausbildung-pka':'Fortschritt im gehobenen Dienst','ausbildung-ausbilder':'Ausbilder und Kompetenzen verwalten','ausbildung-materialien':'Unterlagen und Präsentationen','ausbildung-unterricht':'Unterricht starten und dokumentieren','ausbildung-pruefungen':'Theorie- und Praxisprüfungen','ausbildung-statistik':'Ausbildungsaktivitäten und Ergebnisse',users:'Konten, Rollen und Rechte',design:'Oberfläche und persönliche Gestaltung',system:'Systemoptionen verwalten',backup:'Datensicherungen einsehen',log:'Änderungen nachvollziehen',benachrichtigungen:'Persönliche Hinweise einstellen'};
const prefKey=()=>keyPrefix+account+':shortcuts';
function cleanIds(ids,u,limit){const allowed=new Set(permitted(u).map(m=>m[0]));return Array.isArray(ids)?[...new Set(ids.filter(id=>typeof id==='string'&&id!=='dash'&&allowed.has(id)))].slice(0,limit):[];}
function normalizeOrder(value,keys){
 const chosen=Array.isArray(value)?[...new Set(value.filter(id=>keys.includes(id)))]:[];
 return [...chosen,...keys.filter(id=>!chosen.includes(id))];
}
function moveOrder(order,id,target){
 const from=order.indexOf(id),to=order.indexOf(target);
 if(from<0||to<0||from===to)return [...order];
 const next=[...order];next.splice(from,1);next.splice(to,0,id);return next;
}
function normalizePreferences(value){return {
 personal:value?.personal==='cards'?'cards':'list',metrics:value?.metrics!==false,recent:value?.recent!==false,
 detail:value?.detail!==false,examCards:value?.examCards!==false,showFavorites:value?.showFavorites!==false,
 widgetOrder:normalizeOrder(value?.widgetOrder,widgetKeys),metricOrder:normalizeOrder(value?.metricOrder,metricKeys),
 hiddenMetrics:Array.isArray(value?.hiddenMetrics)?[...new Set(value.hiddenMetrics.filter(id=>metricKeys.includes(id)))]:[],
 detailOrder:cleanDetailIds(value?.detailOrder),detailHidden:cleanDetailIds(value?.detailHidden)
};}
function cleanDetailIds(value){return Array.isArray(value)?[...new Set(value.filter(id=>typeof id==='string'&&/^(?:kpi|panel)-[a-z0-9-]{1,60}$/.test(id)))].slice(0,60):[]; }
function setDetailCatalog(items){
 detailCatalog=Array.isArray(items)?items.filter(item=>item&&cleanDetailIds([item.id]).length).filter((item,i,all)=>all.findIndex(x=>x.id===item.id)===i).map(item=>({id:item.id,label:String(item.label||item.id),locked:item.id==='panel-bekanntmachungen'})):[];
}
function detailOrder(){const ids=detailCatalog.map(item=>item.id);return mode==='modern'?normalizeOrder(preferences.detailOrder,ids):ids;}
function detailVisible(id){const item=detailCatalog.find(item=>item.id===id);return mode!=='modern'||!item||item.locked||!preferences.detailHidden.includes(id);}
function orderDetails(items){
 if(mode!=='modern')return items;
 const byId=new Map(items.map(item=>[item.id,item]));
 return normalizeOrder(detailOrder(),items.map(item=>item.id)).map(id=>byId.get(id)).filter(Boolean);
}
function applyDetailLayout(){
 if(current!=='dash'||!detailCatalog.length)return;
 const content=el('inhalt');if(!content||content.querySelector('.dash-editor'))return;
 const grid=content.querySelector('.dash-layout-grid');if(!grid)return;
 const cells=Array.from(grid.children).filter(node=>node.dataset.dashWidget);
 const byId=new Map(cells.map(node=>[node.dataset.dashWidget,node]));
 const sorted=normalizeOrder(detailOrder(),cells.map(node=>node.dataset.dashWidget)).map(id=>byId.get(id)).filter(Boolean);
 for(const cell of sorted){
   if(mode==='modern'&&!detailVisible(cell.dataset.dashWidget))cell.dataset.modernDetailHidden='true';
   else delete cell.dataset.modernDetailHidden;
 }
 // Only move original nodes when necessary; keep their events, values and DOM order.
 if(sorted.some((cell,i)=>cell!==cells[i]))for(const cell of sorted)grid.append(cell);
}
function toggleDetailWidget(id,visible){
 if(!account||mode!=='modern'||!detailCatalog.some(item=>item.id===id&&!item.locked))return false;
 const hidden=preferences.detailHidden.filter(key=>key!==id);if(!visible)hidden.push(id);
 return setPreference('detailHidden',hidden);
}
function readShortcuts(){let value={};try{value=JSON.parse(localStorage.getItem(prefKey())||'{}')||{}}catch{}favorites=Array.isArray(value.favorites)?value.favorites:[];recent=Array.isArray(value.recent)?value.recent:[];preferences=normalizePreferences(value.preferences);}
function writeShortcuts(){try{localStorage.setItem(prefKey(),JSON.stringify({favorites,recent,preferences}));}catch{}}
function refreshShortcuts(){if(mode!=='modern'||!user)return;const gs=groups(user);renderChrome(gs);if(current==='dash'||hub)renderLauncher(gs);}
function favorite(id){if(mode!=='modern'||!user||!panelCan(user,id)||id==='dash')return false;favorites=cleanIds(favorites,user,24);if(favorites.includes(id))favorites=favorites.filter(x=>x!==id);else if(favorites.length<24)favorites.push(id);writeShortcuts();refreshShortcuts();return favorites.includes(id);}
function beforeNavigate(id,options={}){
 if(mode!=='modern')return;
 if(!options.modernHub)hub=null;
 if(id!=='dash'&&!options.modernHub&&user&&panelCan(user,id)){recent=cleanIds([id,...recent],user,8);writeShortcuts();}
}
function openGroup(id){
 if(mode!=='modern'||!user)return false;
 const g=groups(user).find(g=>g.id===id);if(!g)return false;
 if(id==='uebersicht')return navigate('dash');
 hub=id;
 const route=panelCan(user,'dash')?'dash':g.items[0][0];
 const result=wechsleZuModul(route,{modernHub:true});if(!result){hub=null;return false;}
 return true;
}
// Motion is strictly presentation-only, tied to the existing accessibility toggle.
const motionAllowed=()=>root.dataset.workspaceMode==='modern'&&root.dataset.panelMotion==='on'&&window.IDVMotion?.isEnabled?.()&&typeof window.requestAnimationFrame==='function';
const motionFrames=new WeakMap(),visualAnimations=new Set(),nodeAnimations=new WeakMap();
function stopVisuals(){for(const a of visualAnimations)a.cancel();visualAnimations.clear();}
function animateVisual(node,frames,options){
 nodeAnimations.get(node)?.cancel();
 const a=node.animate(frames,options);nodeAnimations.set(node,a);visualAnimations.add(a);
 const done=()=>{visualAnimations.delete(a);if(nodeAnimations.get(node)===a)nodeAnimations.delete(node);};
 a.finished?.then(done,done);
}
if(typeof MutationObserver==='function')new MutationObserver(()=>{
 if(!motionAllowed())stopVisuals();
 const host=el('idvAusbildungModule');if(host)host.dataset.immersiveMotion=motionAllowed()?'on':'off';
}).observe(root,{attributes:true,attributeFilter:['data-panel-motion','data-workspace-mode']});
function launcherRects(area){
 const rects=new Map();if(!motionAllowed()||!area?.querySelectorAll)return rects;
 for(const node of area.querySelectorAll('[data-immersive-key]')){const r=node.getBoundingClientRect();if(r.width&&r.height)rects.set(node.dataset.immersiveKey,r);}
 return rects;
}
function revealLauncher(area,previous=new Map()){
 if(!area||typeof window.requestAnimationFrame!=='function')return;
 const generation=(motionFrames.get(area)||0)+1;motionFrames.set(area,generation);
 window.requestAnimationFrame(()=>{
  if(!motionAllowed()||area.hidden||!area.isConnected||motionFrames.get(area)!==generation)return;
  let stagger=0;
  for(const node of area.querySelectorAll('[data-immersive-key]')){
   if(typeof node.animate!=='function')continue;
   const r=node.getBoundingClientRect(),old=previous.get(node.dataset.immersiveKey);
   if(!r.width||!r.height||r.bottom<0||r.top>(window.innerHeight||800)+120)continue;
   if(old){const x=old.left-r.left,y=old.top-r.top;if(Math.abs(x)+Math.abs(y)>3)animateVisual(node,[{transform:`translate(${x}px,${y}px)`},{transform:'translate(0,0)'}],{duration:420,easing:'cubic-bezier(.16,1,.3,1)'});continue;}
   animateVisual(node,[{opacity:.55,transform:'translateY(16px) scale(.988)'},{opacity:1,transform:'translateY(0) scale(1)'}],{duration:420,delay:Math.min(stagger++*33,165),easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'});
  }
 });
}
function positionNavigation(){
 const nav=el('modernChrome')?.querySelector?.('.modern-groups'),active=nav?.querySelector('.is-active');
 if(!nav?.style)return;
 if(!active||!active.offsetWidth){delete nav.dataset.indicator;return;}
 nav.style.setProperty('--iv-nav-x',active.offsetLeft+'px');nav.style.setProperty('--iv-nav-width',active.offsetWidth+'px');nav.dataset.indicator='on';
 if(nav.scrollWidth>nav.clientWidth&&(active.offsetLeft<nav.scrollLeft||active.offsetLeft+active.offsetWidth>nav.scrollLeft+nav.clientWidth)){
  nav.scrollTo({left:Math.max(0,active.offsetLeft-(nav.clientWidth-active.offsetWidth)/2),behavior:motionAllowed()?'smooth':'instant'});
 }
}
function scheduleNavigation(){if(typeof window.requestAnimationFrame==='function')window.requestAnimationFrame(positionNavigation);}
window.addEventListener?.('resize',scheduleNavigation,{passive:true});
// Pointer-following illumination without layout thrashing or permanent animation loops.
let pointerCard=null,pointerFrame=null,pointerX=0,pointerY=0;
document.addEventListener('pointermove',e=>{
 if(!motionAllowed()||e.pointerType!=='mouse')return;
 const card=e.target.closest?.('#modernLauncher [data-immersive-key]');if(!card||!card.style)return;
 pointerCard=card;pointerX=e.clientX;pointerY=e.clientY;
 if(pointerFrame!==null)return;
 pointerFrame=window.requestAnimationFrame(()=>{
  pointerFrame=null;if(!motionAllowed()||!pointerCard?.isConnected)return;
  const b=pointerCard.getBoundingClientRect();if(!b.width||!b.height)return;
  pointerCard.style.setProperty('--iv-x',Math.round((pointerX-b.left)/b.width*100)+'%');pointerCard.style.setProperty('--iv-y',Math.round((pointerY-b.top)/b.height*100)+'%');
 });
},{passive:true});
function arrowIcon(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>';}
function greeting(){const now=new Date(),hour=Number(new Intl.DateTimeFormat('de-DE',{hour:'numeric',hourCycle:'h23',timeZone:'Europe/Berlin'}).format(now));return {label:hour<5||hour>=18?'Guten Abend':hour<11?'Guten Morgen':'Guten Tag',date:new Intl.DateTimeFormat('de-DE',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Berlin'}).format(now)};}
function button(id,label,cls=''){return '<button type="button" class="'+cls+'" data-modern-module="'+esc(id)+'" data-t="'+esc(id)+'">'+navIcon(id)+'<span>'+esc(label)+'</span></button>';}
function apply(){
 const changed=root.dataset.workspaceMode!==mode;
 root.dataset.workspaceMode=mode;
 const trainingHost=el('idvAusbildungModule');if(trainingHost){trainingHost.dataset.immersiveMode=mode;trainingHost.dataset.immersiveMotion=motionAllowed()?'on':'off';}
 if(mode!=='modern')stopVisuals();
 root.dataset.modernPersonal=mode==='modern'?preferences.personal:'list';
 root.dataset.modernExam=mode==='modern'&&preferences.examCards?'cards':'list';
 root.dataset.modernDetail=mode==='modern'&&!preferences.detail?'hidden':'visible';
 const app=el('app'),chrome=el('modernChrome'),launcher=el('modernLauncher');
 // Do not close the classic mobile drawer on ordinary menu redraws.
 if(changed){
   if(app)app.classList.remove('nav-open');
   root.classList.remove('nav-lock');
   const toggle=el('navToggle');if(toggle){toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Menü öffnen');}
 }
 if(chrome)chrome.hidden=mode!=='modern';
 root.dataset.modernHub=mode==='modern'&&hub?'on':'off';
 const view=mode==='modern'?(hub?'hub':current==='dash'?'home':'module'):'classic';
 const viewChanged=root.dataset.modernView!==view;root.dataset.modernView=view;
 if(viewChanged&&view!=='module'&&view!=='classic'&&launcher)revealLauncher(launcher);
 applyDetailLayout();
 if(launcher)launcher.hidden=mode!=='modern'||(!hub&&current!=='dash');
 document.querySelectorAll('button[data-workspace-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.workspaceMode===mode)));
}
function renderChrome(gs){
 const chrome=el('modernChrome');if(!chrome)return;
 const active=gs.find(g=>hub?g.id===hub:g.module.includes(current));
 const activeId=active?.id||'';
 const structure=JSON.stringify([account,gs.map(g=>[g.id,g.items.map(m=>m[0])])]);
 if(signature!==structure||!chrome.childElementCount){
   signature=structure;
   chrome.innerHTML='<div class="modern-top"><button class="modern-brand" type="button" data-modern-module="dash" data-t="dash"><img src="/assets/idv-polizei-logo-transparent.svg" alt="" width="58" height="25"><span><strong>Polizei-Verwaltungstool</strong><small>IdentityValley · GTA RP</small></span></button><div class="modern-top-actions"><button type="button" class="modern-search" data-modern-action="search" aria-label="Funktionen suchen">'+searchIcon()+'<span>Suchen</span><kbd>Strg K</kbd></button>'+ (panelCan(user,'design')?'<button type="button" class="modern-icon-button" data-modern-module="design" data-t="design" aria-label="Einstellungen">'+navIcon('design')+'<span>Einstellungen</span></button>':'')+'<button type="button" class="modern-profile" data-modern-action="account" aria-label="Kontomenü"><span class="modern-avatar"></span><span class="modern-profile-text"><b></b><small></small></span></button></div></div>'+
     '<nav class="modern-groups" aria-label="Arbeitsbereiche">'+gs.map(g=>'<button type="button" data-modern-group="'+esc(g.id)+'" style="--group-rgb:'+colors[g.id]+'">'+navIcon(g.items[0][0])+'<span>'+esc(g.id==='uebersicht'?'Start':g.titel)+'</span></button>').join('')+'</nav><nav class="modern-subnav" aria-label="Funktionen im Arbeitsbereich"></nav>';
 }
 const name=String(user?.anzeigename||'Dienstkonto');
 chrome.querySelector('.modern-avatar').textContent=name.trim().split(/\s+/).slice(0,2).map(s=>s[0]||'').join('').toUpperCase();
 chrome.querySelector('.modern-profile-text b').textContent=name;
 chrome.querySelector('.modern-profile-text small').textContent=user?.rolle||'';
 chrome.querySelector('.modern-brand').hidden=!panelCan(user,'dash');
 for(const b of chrome.querySelectorAll('[data-modern-group]')){
   const on=b.dataset.modernGroup===activeId;b.classList.toggle('is-active',on);b.setAttribute('aria-current',on?'true':'false');
 }
 const sub=chrome.querySelector('.modern-subnav');
 const subKey=activeId+':'+(active?.items||[]).map(m=>m[0]).join(',');
 if(sub.dataset.key!==subKey){sub.dataset.key=subKey;sub.innerHTML=active&&active.id!=='uebersicht'?active.items.map(m=>button(m[0],m[1],'modern-subbutton')).join(''):'';}
 sub.hidden=!sub.childElementCount||Boolean(hub);
 scheduleNavigation();
 for(const b of sub.querySelectorAll('[data-modern-module]')){
   const on=!hub&&b.dataset.modernModule===current;b.classList.toggle('is-active',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 }
}
function searchIcon(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4 4" stroke-linecap="round"/></svg>';}
function star(id){
 const on=favorites.includes(id);
 return '<button type="button" class="modern-pin" data-modern-favorite="'+esc(id)+'" aria-pressed="'+on+'" title="'+(on?'Aus Favoriten entfernen':'Als Favorit speichern')+'" aria-label="'+(on?'Aus Favoriten entfernen: ':'Als Favorit speichern: ')+esc(MODS.find(m=>m[0]===id)?.[1]||id)+'"><svg viewBox="0 0 24 24" fill="'+(on?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m12 3 2.8 5.7 6.3.9-4.5 4.4 1 6.3L12 17.4l-5.6 3 1-6.3-4.5-4.4 6.3-.9z"/></svg></button>';
}
function appCard(m,g){
 return '<article class="modern-app-card" data-immersive-key="app-'+esc(m[0])+'" style="--group-rgb:'+colors[g.id]+'"><button type="button" data-modern-module="'+esc(m[0])+'" data-t="'+esc(m[0])+'" class="modern-app-card-open"><span class="modern-app-icon">'+navIcon(m[0])+'</span><span class="modern-app-copy"><strong>'+esc(m[1])+'</strong><small>'+esc(appDescriptions[m[0]]||g.titel)+'</small></span><span class="modern-app-arrow" aria-hidden="true">'+arrowIcon()+'</span></button>'+star(m[0])+'</article>';
}
function quickList(ids,gs){const map=new Map(gs.flatMap(g=>g.items.map(m=>[m[0],[m,g]])));return ids.map(id=>map.get(id)).filter(Boolean).map(([m,g])=>appCard(m,g)).join('');}
function metrics(summary,u){
 return [['pers','Aktive Beschäftigte','aktiv'],['bef','Fällige Beförderungen','faelligeBef'],['rout','Offene Rückgaben','offeneRueckgaben'],['dis','Disziplinarfälle','disziplinFaelle']].filter(([id,,key])=>panelCan(u,id)&&summary?.[key]!=null&&summary[key]!==''&&Number.isFinite(Number(summary[key]))).map(([id,label,key])=>({id,label,value:Number(summary[key])}));
}
function renderLauncher(gs){
 const area=el('modernLauncher');if(!area)return;
 const items=gs.filter(g=>g.id!=='uebersicht'),active=items.find(g=>g.id===hub);
 if(hub&&!active)hub=null;
 const byId=new Map(metrics(dashboard,user).map(m=>[m.id,m]));
 const stats=preferences.metrics?preferences.metricOrder.filter(id=>!preferences.hiddenMetrics.includes(id)&&byId.has(id)).map(id=>byId.get(id)):[];
 const sig=JSON.stringify([account,user?.anzeigename,hub,items.map(g=>[g.id,g.items.map(m=>m[0])]),favorites,recent,stats,preferences]);
 if(area.dataset.key===sig&&area.childElementCount)return;
 const old=area.dataset.immersiveRoute===(hub||'home')?launcherRects(area):new Map();
 area.dataset.immersiveRoute=hub||'home';area.dataset.key=sig;
 if(active){
   area.innerHTML='<div class="modern-hub-hero" data-immersive-key="hub-hero" style="--group-rgb:'+colors[active.id]+'"><button class="modern-back" type="button" data-modern-module="dash" data-t="dash" '+(!panelCan(user,'dash')?'hidden':'')+'>‹ Alle Arbeitsbereiche</button><div class="modern-hub-hero-inner"><span class="modern-hub-icon">'+navIcon(active.items[0][0])+'</span><div><p class="modern-eyebrow">ARBEITSBEREICH</p><h1>'+esc(active.titel)+'</h1><p>'+esc(descriptions[active.id])+'</p></div></div><span class="modern-hub-count">'+active.items.length+' Funktionen</span><div class="modern-hub-ambient" aria-hidden="true"></div></div><div class="modern-section-heading"><h2>Apps &amp; Funktionen</h2><span>Mit dem Stern zu Favoriten hinzufügen</span></div><div class="modern-app-grid">'+active.items.map(m=>appCard(m,active)).join('')+'</div>';
   revealLauncher(area,old);return;
 }
 const first=String(user?.anzeigename||'').trim().split(/\s+/)[0]||'',welcome=greeting();
 const pinned=quickList(favorites,gs),last=quickList(recent.filter(id=>!favorites.includes(id)).slice(0,4),gs);
 const sections={
  metrics:(stats.length?'<div class="modern-kpi-grid">'+stats.map(s=>'<button type="button" class="modern-kpi" data-immersive-key="kpi-'+esc(s.id)+'" style="--group-rgb:'+metricColors[s.id]+'" data-modern-module="'+esc(s.id)+'" data-t="'+esc(s.id)+'"><span>'+esc(s.label)+'</span><strong>'+esc(s.value)+'</strong><span class="modern-kpi-icon">'+navIcon(s.id)+'</span></button>').join('')+'</div>':''),
  favorites:preferences.showFavorites?('<div class="modern-section-heading"><h2>Meine Favoriten</h2><span>Persönliche Schnellzugriffe</span></div>'+(pinned?'<div class="modern-app-grid modern-shortcuts">'+pinned+'</div>':'<button type="button" class="modern-empty-favorites" data-immersive-key="empty-favorites" data-modern-action="search"><span class="modern-empty-icon">'+navIcon('bef')+'</span><span class="modern-empty-copy"><strong>Favoriten hinzufügen</strong><small>Markiere häufig genutzte Funktionen mit einem Stern.</small></span><span class="modern-empty-arrow">'+arrowIcon()+'</span></button>')):'',
  recent:(last&&preferences.recent?'<div class="modern-section-heading"><h2>Zuletzt verwendet</h2></div><div class="modern-app-grid modern-shortcuts">'+last+'</div>':''),
  workspaces:'<div class="modern-section-heading"><h2>Arbeitsbereiche</h2><span>'+items.reduce((n,g)=>n+g.items.length,0)+' verfügbare Funktionen</span></div><div class="modern-bento">'+items.map(g=>'<section class="modern-tile" data-immersive-key="group-'+esc(g.id)+'" style="--group-rgb:'+colors[g.id]+'"><button type="button" class="modern-tile-head" data-modern-group="'+esc(g.id)+'"><span class="modern-tile-icon">'+navIcon(g.items[0][0])+'</span><span><strong>'+esc(g.titel)+'</strong><small>'+esc(descriptions[g.id]||'')+'</small></span><span class="modern-arrow" aria-hidden="true">'+arrowIcon()+'</span></button><div class="modern-tile-apps">'+g.items.slice(0,4).map(m=>button(m[0],m[1],'modern-app-link')).join('')+'</div><button class="modern-more" type="button" data-modern-group="'+esc(g.id)+'">Arbeitsbereich öffnen <span aria-hidden="true">›</span></button></section>').join('')+'</div>'
 };
 area.innerHTML='<div class="modern-welcome" data-immersive-key="welcome"><div class="modern-welcome-copy"><p class="modern-eyebrow">'+esc(welcome.date)+'</p><h1>'+esc(welcome.label)+(first?', <span>'+esc(first)+'</span>':'')+'.</h1><div class="modern-welcome-actions"><button type="button" class="modern-launch-search modern-primary" data-modern-action="search">'+searchIcon()+'<span>Funktion öffnen</span><kbd>Strg K</kbd></button><button type="button" class="modern-launch-search modern-customize" data-modern-action="customize">'+navIcon('design')+'<span>Anpassen</span></button></div></div><div class="modern-welcome-art" aria-hidden="true"><div class="modern-orb modern-orb-outer"></div><div class="modern-orb modern-orb-inner"></div><div class="modern-orb-core">'+navIcon('sonder')+'</div></div></div>'+
 preferences.widgetOrder.map(id=>sections[id]||'').join('')+
 '<div class="modern-section-heading modern-status-heading"><h2>Dienstlage im Detail</h2><div class="modern-detail-actions"><button class="modern-more" type="button" data-modern-action="customize">Widgets anpassen</button><button class="modern-more" type="button" data-modern-action="detail">'+(preferences.detail?'Ausblenden':'Einblenden')+'</button></div></div>';
 revealLauncher(area,old);
}
function sync(u,tab,summary){
 const id=identity(u);
 if(id!==account){stopVisuals();if(searchDialog?.open)searchDialog.close();searchDialog=null;account=id;mode=stored(id);signature='';hub=null;detailCatalog=[];readShortcuts();dashboard={};}
 user=u;current=tab;if(summary)dashboard=summary;
 if(!u){clear();return;}
 if(mode==='classic'){apply();return;}
 favorites=cleanIds(favorites,u,24);recent=cleanIds(recent,u,8);
 if(mode==='modern'){
   const gs=groups(u);if(hub&&!gs.some(g=>g.id===hub))hub=null;
   renderChrome(gs);if(current==='dash'||hub)renderLauncher(gs);
 }
 apply();
}
function choose(next){
 if(!account||!['modern','classic'].includes(next)||mode===next)return;
 mode=next;if(mode==='classic')hub=null;const persisted=save(account,mode);
 if(searchDialog?.open)searchDialog.close();
 sync(user,current);
 const status=el('workspaceModeStatus');if(status)status.textContent=persisted?'Für dieses Konto in diesem Browser gespeichert.':'Für diese Sitzung aktiv. Browserspeicher nicht verfügbar.';
 if(mode==='modern')window.IDVMotion?.play(el('modernChrome'),'page');
}
function clear(){
 user=null;account=null;mode='classic';signature='';current='dash';hub=null;favorites=[];recent=[];dashboard={};detailCatalog=[];preferences=normalizePreferences(null);
 if(searchDialog?.open)searchDialog.close();apply();
 for(const id of ['modernChrome','modernLauncher']){const n=el(id);if(n){n.replaceChildren();delete n.dataset.key;delete n.dataset.immersiveRoute;}}
}
function navigate(id){
 if(!user||!panelCan(user,id))return false;
 if(searchDialog?.open)searchDialog.close();
 return wechsleZuModul(id);
}
function settingsHTML(){
 return '<section class="box workspace-mode-settings"><h3>Oberfläche</h3><p class="mut">Wähle deine Oberfläche für das Polizei-Verwaltungstool. Die Einstellung gilt nur für dein Konto in diesem Browser.</p><div class="workspace-mode-options">'+['classic','modern'].map(v=>'<button type="button" data-workspace-mode="'+v+'" aria-pressed="'+(mode===v)+'"><span class="workspace-mode-preview '+v+'" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span><strong>'+(v==='classic'?'Klassische Steuerung':'Moderne Steuerung')+'</strong><small>'+(v==='classic'?'Vertraute Seitenleiste und bisherige Oberfläche.':'Räumliche Startseite, flüssige Navigation und persönliche Arbeitsbereiche · Beta')+'</small></span></button>').join('')+'</div><p class="mut" id="workspaceModeStatus" role="status">Du kannst jederzeit zurückwechseln.</p></section>';
}
function updatePreferences(value){
 if(!account||mode!=='modern')return false;
 preferences=normalizePreferences(value);writeShortcuts();apply();refreshShortcuts();
 for(const button of document.querySelectorAll('button[data-modern-personal]'))button.setAttribute('aria-pressed',String(button.dataset.modernPersonal===preferences.personal));
 return true;
}
function setPreference(key,value){
 if(!Object.hasOwn(preferences,key))return false;
 return updatePreferences({...preferences,[key]:value});
}
function moveWidget(kind,id,target){
 if(!account||mode!=='modern'||!user)return false;
 if(kind==='widgetOrder'||kind==='metricOrder'){
   if(kind==='metricOrder'&&(!panelCan(user,id)||!panelCan(user,target)))return false;
   const order=preferences[kind];if(!order.includes(id)||!order.includes(target)||id===target)return false;
   return setPreference(kind,moveOrder(order,id,target));
 }
 if(kind==='detailOrder'){
   const order=detailOrder();if(!order.includes(id)||!order.includes(target)||id===target)return false;
   return setPreference(kind,moveOrder(order,id,target));
 }
 if(kind==='favorites'){
   const allowed=cleanIds(favorites,user,24);
   if(!allowed.includes(id)||!allowed.includes(target)||id===target)return false;
   favorites=moveOrder(allowed,id,target);writeShortcuts();refreshShortcuts();return true;
 }
 return false;
}
function toggleMetric(id,visible){
 if(!account||mode!=='modern'||!user||!metricKeys.includes(id)||!panelCan(user,id))return false;
 const hidden=preferences.hiddenMetrics.filter(key=>key!==id);
 if(!visible)hidden.push(id);
 return setPreference('hiddenMetrics',hidden);
}
function resetWidgets(){
 return updatePreferences({...preferences,widgetOrder:widgetKeys,metricOrder:metricKeys,hiddenMetrics:[],detailOrder:[],detailHidden:[],metrics:true,showFavorites:true,recent:true});
}
function personalControls(){
 if(mode!=='modern')return '';
 return '<div class="modern-personal-tools" aria-label="Ansicht wechseln"><button type="button" data-modern-personal="list" aria-pressed="'+(preferences.personal==='list')+'">☰ Liste</button><button type="button" data-modern-personal="cards" aria-pressed="'+(preferences.personal==='cards')+'">▦ Karten</button></div>';
}

function orderEditor(container,{kind,items,getOrder,getVisible,onVisible}){
 let dragged=null;
 const list=document.createElement('div');list.className='modern-order-list';container.append(list);
 const clearDrag=()=>{dragged=null;for(const row of list.querySelectorAll('.modern-order-row'))row.classList.remove('is-dragging','is-drop-target');};
 function draw(focusId,focusDirection){
   list.replaceChildren();const values=items(),order=getOrder().filter(id=>values.some(x=>x.id===id));
   order.forEach((id,index)=>{
     const item=values.find(x=>x.id===id),row=document.createElement('div');row.className='modern-order-row';row.dataset.orderId=id;
     const grip=document.createElement('span');grip.className='modern-order-grip';grip.textContent='⠿';grip.draggable=true;grip.title='Ziehen und verschieben';grip.setAttribute('aria-hidden','true');
     grip.addEventListener('dragstart',e=>{dragged=id;row.classList.add('is-dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',id);});
     grip.addEventListener('dragend',clearDrag);
     row.addEventListener('dragover',e=>{if(!dragged||dragged===id)return;e.preventDefault();e.dataTransfer.dropEffect='move';row.classList.add('is-drop-target');});
     row.addEventListener('dragleave',e=>{if(!row.contains(e.relatedTarget))row.classList.remove('is-drop-target');});
     row.addEventListener('drop',e=>{if(!dragged)return;e.preventDefault();const source=dragged;clearDrag();if(moveWidget(kind,source,id))draw();});
     const label=document.createElement(item.locked||!onVisible?'span':'label');label.className='modern-order-label';
     if(onVisible&&!item.locked){const check=document.createElement('input');check.type='checkbox';check.checked=getVisible(id);check.addEventListener('change',()=>onVisible(id,check.checked));label.append(check);}
     const name=document.createElement('span');name.textContent=item.label;label.append(name);if(item.locked){const note=document.createElement('small');note.textContent='Immer sichtbar';label.append(note);}
     const controls=document.createElement('div');controls.className='modern-order-buttons';
     for(const [delta,symbol,word] of [[-1,'↑','nach oben'],[1,'↓','nach unten']]){
       const b=document.createElement('button');b.type='button';b.textContent=symbol;b.setAttribute('aria-label',item.label+' '+word);b.title=word;b.disabled=!order[index+delta];b.dataset.direction=String(delta);
       b.addEventListener('click',()=>{if(moveWidget(kind,id,order[index+delta]))draw(id,delta);});controls.append(b);
     }
     row.append(grip,label,controls);list.append(row);
     if(id===focusId){const next=Array.from(controls.children).find(b=>!b.disabled&&b.dataset.direction===String(focusDirection))||Array.from(controls.children).find(b=>!b.disabled);next?.focus();}
   });
 }
 draw();return draw;
}
function showCustomize(){
 if(!user||mode!=='modern')return;
 if(searchDialog?.open)searchDialog.close();
 const dialog=document.createElement('dialog');dialog.className='modern-dialog modern-customize-dialog';dialog.setAttribute('aria-label','Arbeitsplatz anpassen');searchDialog=dialog;
 const head=document.createElement('h2');head.textContent='Dein Arbeitsplatz';dialog.append(head);
 const intro=document.createElement('p');intro.textContent='Ordne die Startseite nach deinen Wünschen. Ziehe die Griffe oder nutze die Pfeile. Änderungen gelten sofort für dein Konto in diesem Browser.';dialog.append(intro);
 function section(label){const box=document.createElement('section');box.className='modern-widget-settings';const title=document.createElement('h3');title.textContent=label;box.append(title);dialog.append(box);return box;}
 const sectionsBox=section('Startseitenbereiche');
 const visibleKey={metrics:'metrics',favorites:'showFavorites',recent:'recent'};
 const redrawSections=orderEditor(sectionsBox,{kind:'widgetOrder',items:()=>widgetKeys.map(id=>({id,label:widgetNames[id],locked:id==='workspaces'})),getOrder:()=>preferences.widgetOrder,getVisible:id=>preferences[visibleKey[id]],onVisible:(id,v)=>{if(visibleKey[id])setPreference(visibleKey[id],v);}});
 let redrawMetrics=()=>{};
 if(metrics(dashboard,user).length){
   const metricsBox=section('Einzelne Kennzahlen');
   redrawMetrics=orderEditor(metricsBox,{kind:'metricOrder',items:()=>metrics(dashboard,user),getOrder:()=>preferences.metricOrder,getVisible:id=>!preferences.hiddenMetrics.includes(id),onVisible:toggleMetric});
 }
 if(favorites.length>1){
   const favoritesBox=section('Favoritenreihenfolge');
   orderEditor(favoritesBox,{kind:'favorites',items:()=>permitted(user).filter(m=>favorites.includes(m[0])).map(m=>({id:m[0],label:m[1]})),getOrder:()=>favorites});
 }
 let redrawDetails=()=>{};
 if(detailCatalog.length){
   const detailBox=section('Widgets der ausführlichen Dienstlage');
   const note=document.createElement('p');note.className='modern-detail-settings-note';note.textContent='Nur die zentral freigegebenen Widgets. Deine Reihenfolge und Sichtbarkeit ändern nicht das Administrator-Layout.';detailBox.append(note);
   redrawDetails=orderEditor(detailBox,{kind:'detailOrder',items:()=>detailCatalog,getOrder:detailOrder,getVisible:detailVisible,onVisible:toggleDetailWidget});
 }
 const reset=document.createElement('button');reset.type='button';reset.className='modern-widget-reset';reset.textContent='Standard-Widgetlayout wiederherstellen';reset.onclick=()=>{if(resetWidgets()){redrawSections();redrawMetrics();redrawDetails();}};dialog.append(reset);
 const viewBox=section('Weitere Ansichten');
 for(const [key,label,desc] of [['detail','Ausführliche Dienstlage','Bisheriges Dashboard unter der modernen Startseite'],['examCards','Prüfungen als Karten','Prüfungszentrum und Assessment Center als Karten statt Tabelle']]){
   const row=document.createElement('label');row.className='modern-preference';const text=document.createElement('span');const title=document.createElement('strong');title.textContent=label;const small=document.createElement('small');small.textContent=desc;text.append(title,small);
   const input=document.createElement('input');input.type='checkbox';input.checked=preferences[key];input.addEventListener('change',()=>setPreference(key,input.checked));row.append(text,input);viewBox.append(row);
 }
 const done=document.createElement('button');done.type='button';done.className='p';done.textContent='Fertig';done.onclick=()=>dialog.close();dialog.append(done);
 dialog.addEventListener('close',()=>{if(searchDialog===dialog)searchDialog=null;dialog.remove();},{once:true});document.body.append(dialog);dialog.showModal();
}
function showSearch(accountMenu=false,groupId=null){
 if(!user||mode!=='modern')return;
 if(searchDialog?.open)searchDialog.close();
 const dialog=document.createElement('dialog');dialog.className='modern-dialog '+(accountMenu?'modern-account-dialog':'modern-command-dialog');dialog.setAttribute('aria-label',accountMenu?'Konto':'Funktionen suchen');searchDialog=dialog;
 const header=document.createElement('div');header.className='modern-dialog-head';
 const title=document.createElement('h2');title.textContent=accountMenu?'Mein Konto':(groups(user).find(g=>g.id===groupId)?.titel||'Funktion öffnen');header.append(title);
 const close=document.createElement('button');close.type='button';close.textContent='Schließen';close.onclick=()=>dialog.close();header.append(close);dialog.append(header);
 if(accountMenu){
   const info=document.createElement('p');info.textContent=(user.anzeigename||'Dienstkonto')+' · '+(user.rolle||'');dialog.append(info);
   if(panelCan(user,'design')){const b=document.createElement('button');b.type='button';b.textContent='Einstellungen öffnen';b.onclick=()=>navigate('design');dialog.append(b);}
   const customize=document.createElement('button');customize.type='button';customize.textContent='Arbeitsplatz anpassen';customize.onclick=showCustomize;dialog.append(customize);
   const back=document.createElement('button');back.type='button';back.textContent='Zur klassischen Steuerung wechseln';back.onclick=()=>choose('classic');dialog.append(back);
   const logout=document.createElement('button');logout.type='button';logout.textContent='Abmelden';logout.onclick=()=>{dialog.close();el('abmelden')?.click();};dialog.append(logout);
   const legal=document.createElement('p');legal.innerHTML='<a href="/datenschutz" target="_blank" rel="noopener noreferrer">Datenschutz</a> · <a href="/start" target="_blank" rel="noopener noreferrer">Über das Portal</a>';dialog.append(legal);
 }else{
   const input=document.createElement('input');input.type='search';input.placeholder='Personal, Prüfungen, Dienstzeiten …';input.setAttribute('aria-label','Funktionen filtern');dialog.append(input);
   const results=document.createElement('div');results.className='modern-search-results';dialog.append(results);
   const draw=()=>{const q=input.value.toLocaleLowerCase('de-DE').trim();results.innerHTML=groups(user).filter(g=>!groupId||g.id===groupId).flatMap(g=>g.items.filter(m=>(m[1]+' '+g.titel+' '+(appDescriptions[m[0]]||'')).toLocaleLowerCase('de-DE').includes(q)).map(m=>'<div class="modern-search-row"><button type="button" data-modern-module="'+esc(m[0])+'" data-t="'+esc(m[0])+'">'+navIcon(m[0])+'<span><b>'+esc(m[1])+'</b><small>'+esc(g.titel)+'</small></span><span class="modern-result-arrow" aria-hidden="true">'+arrowIcon()+'</span></button>'+(m[0]==='dash'?'':star(m[0]))+'</div>')).join('')||'<p class="mut">Keine passende Funktion gefunden.</p>';};dialog._redraw=draw;
   const resultButtons=()=>Array.from(results.querySelectorAll('button[data-modern-module]'));
   input.addEventListener('input',draw);input.addEventListener('keydown',e=>{const buttons=resultButtons();if(e.key==='Enter'){e.preventDefault();buttons[0]?.click();}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();(e.key==='ArrowDown'?buttons[0]:buttons[buttons.length-1])?.focus();}});
   results.addEventListener('keydown',e=>{if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;const buttons=resultButtons(),at=buttons.indexOf(e.target);if(at<0)return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:at+(e.key==='ArrowDown'?1:-1);if(next<0||next>=buttons.length)input.focus();else buttons[next]?.focus();});
   const help=document.createElement('div');help.className='modern-command-help';help.textContent='↑ ↓ navigieren · Enter öffnen · Esc schließen';dialog.append(help);draw();
 }
 dialog.addEventListener('close',()=>{if(searchDialog===dialog)searchDialog=null;dialog.remove();},{once:true});document.body.append(dialog);dialog.showModal();dialog.querySelector('input')?.focus();
}
document.addEventListener('click',e=>{
 const target=e.target.closest?.('button[data-workspace-mode],button[data-modern-module],button[data-modern-group],button[data-modern-action],button[data-modern-favorite],button[data-modern-personal]');if(!target||!user)return;
 if(target.dataset.workspaceMode){e.preventDefault();choose(target.dataset.workspaceMode);return;}
 if(mode!=='modern')return;
 if(target.dataset.modernPersonal){e.preventDefault();setPreference('personal',target.dataset.modernPersonal);return;}
 if(target.dataset.modernFavorite){e.preventDefault();favorite(target.dataset.modernFavorite);searchDialog?._redraw?.();return;}
 if(target.dataset.modernModule){e.preventDefault();navigate(target.dataset.modernModule);return;}
 if(target.dataset.modernGroup){e.preventDefault();openGroup(target.dataset.modernGroup);return;}
 if(target.dataset.modernAction){e.preventDefault();if(target.dataset.modernAction==='customize'){showCustomize();return;}if(target.dataset.modernAction==='detail'){setPreference('detail',!preferences.detail);return;}showSearch(target.dataset.modernAction==='account',target.dataset.modernAction==='group-search'?target.dataset.groupId:null);}
});
document.addEventListener('keydown',e=>{if(mode==='modern'&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();showSearch();}});
window.IDVModern={sync,clear,settingsHTML,choose,groups,beforeNavigate,openGroup,favorite,metrics,personalControls,setPreference,moveWidget,toggleMetric,resetWidgets,setDetailCatalog,orderDetails,detailVisible,toggleDetailWidget,preferences:()=>normalizePreferences(preferences),shortcuts:()=>({favorites:[...favorites],recent:[...recent]}),hub:()=>hub,mode:()=>mode};
})();
