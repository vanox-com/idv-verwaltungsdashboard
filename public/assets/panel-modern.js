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
let account=null,mode='classic',user=null,current='dash',signature='',searchDialog=null;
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
function button(id,label,cls=''){return '<button type="button" class="'+cls+'" data-modern-module="'+esc(id)+'" data-t="'+esc(id)+'">'+navIcon(id)+'<span>'+esc(label)+'</span></button>';}
function apply(){
 const changed=root.dataset.workspaceMode!==mode;
 root.dataset.workspaceMode=mode;
 const app=el('app'),chrome=el('modernChrome'),launcher=el('modernLauncher');
 // Do not close the classic mobile drawer on ordinary menu redraws.
 if(changed){
   if(app)app.classList.remove('nav-open');
   root.classList.remove('nav-lock');
   const toggle=el('navToggle');if(toggle){toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Menü öffnen');}
 }
 if(chrome)chrome.hidden=mode!=='modern';
 if(launcher)launcher.hidden=mode!=='modern'||current!=='dash';
 document.querySelectorAll('[data-workspace-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.workspaceMode===mode)));
}
function renderChrome(gs){
 const chrome=el('modernChrome');if(!chrome)return;
 const active=gs.find(g=>g.module.includes(current));
 const activeId=active?.id||'';
 const structure=JSON.stringify([account,gs.map(g=>[g.id,g.items.map(m=>m[0])])]);
 if(signature!==structure||!chrome.childElementCount){
   signature=structure;
   chrome.innerHTML='<div class="modern-top"><button class="modern-brand" type="button" data-modern-module="dash" data-t="dash"><img src="/assets/idv-polizei-logo-transparent.svg" alt="" width="58" height="25"><span><strong>CopNet</strong><small>IdentityValley</small></span></button><div class="modern-top-actions"><button type="button" class="modern-search" data-modern-action="search" aria-label="Funktionen suchen">'+searchIcon()+'<span>Suchen</span><kbd>Strg K</kbd></button>'+ (panelCan(user,'design')?'<button type="button" class="modern-icon-button" data-modern-module="design" data-t="design" aria-label="Einstellungen">'+navIcon('design')+'<span>Einstellungen</span></button>':'')+'<button type="button" class="modern-profile" data-modern-action="account" aria-label="Kontomenü"><span class="modern-avatar"></span><span class="modern-profile-text"><b></b><small></small></span></button></div></div>'+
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
 sub.hidden=!sub.childElementCount;
 for(const b of sub.querySelectorAll('[data-modern-module]')){
   const on=b.dataset.modernModule===current;b.classList.toggle('is-active',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 }
}
function searchIcon(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4 4" stroke-linecap="round"/></svg>';}
function renderLauncher(gs){
 const area=el('modernLauncher');if(!area)return;
 const items=gs.filter(g=>g.id!=='uebersicht');
 const sig=JSON.stringify([account,user?.anzeigename,items.map(g=>[g.id,g.items.map(m=>m[0])])]);
 if(area.dataset.key===sig&&area.childElementCount)return;
 area.dataset.key=sig;
 const first=String(user?.anzeigename||'').trim().split(/\s+/)[0]||'';
 area.innerHTML='<div class="modern-welcome"><div><p class="modern-eyebrow">DEIN DIGITALER ARBEITSPLATZ</p><h1>Willkommen'+(first?', '+esc(first):'')+'.</h1><p>Alles, was du für deinen Dienst brauchst. An einem Ort.</p></div><button type="button" class="modern-launch-search" data-modern-action="search">'+searchIcon()+'<span>Funktion öffnen</span></button></div><div class="modern-section-heading"><h2>Arbeitsbereiche</h2><span>'+items.reduce((n,g)=>n+g.items.length,0)+' verfügbare Funktionen</span></div><div class="modern-bento">'+items.map(g=>'<section class="modern-tile" style="--group-rgb:'+colors[g.id]+'"><button type="button" class="modern-tile-head" data-modern-group="'+esc(g.id)+'"><span class="modern-tile-icon">'+navIcon(g.items[0][0])+'</span><span><strong>'+esc(g.titel)+'</strong><small>'+esc(descriptions[g.id]||'')+'</small></span><span class="modern-arrow" aria-hidden="true">↗</span></button><div class="modern-tile-apps">'+g.items.slice(0,4).map(m=>button(m[0],m[1],'modern-app-link')).join('')+'</div><button class="modern-more" type="button" data-modern-action="group-search" data-group-id="'+esc(g.id)+'">Alle '+g.items.length+' Funktionen <span aria-hidden="true">›</span></button></section>').join('')+'</div><div class="modern-section-heading modern-status-heading"><h2>Dienstlage</h2><span>Dein bestehendes Dashboard</span></div>';
}
function sync(u,tab){
 const id=identity(u);
 if(id!==account){account=id;mode=stored(id);signature='';}
 user=u;current=tab;
 if(!u){clear();return;}
 if(mode==='modern'){
   const gs=groups(u);renderChrome(gs);if(current==='dash')renderLauncher(gs);
 }
 apply();
}
function choose(next){
 if(!account||!['modern','classic'].includes(next)||mode===next)return;
 mode=next;const persisted=save(account,mode);
 if(searchDialog?.open)searchDialog.close();
 sync(user,current);
 const status=el('workspaceModeStatus');if(status)status.textContent=persisted?'Für dieses Konto in diesem Browser gespeichert.':'Für diese Sitzung aktiv. Browserspeicher nicht verfügbar.';
 if(mode==='modern')window.IDVMotion?.play(el('modernChrome'),'page');
}
function clear(){
 user=null;account=null;mode='classic';signature='';current='dash';
 if(searchDialog?.open)searchDialog.close();apply();
 for(const id of ['modernChrome','modernLauncher']){const n=el(id);if(n){n.replaceChildren();delete n.dataset.key;}}
}
function navigate(id){
 if(!user||!panelCan(user,id))return false;
 if(searchDialog?.open)searchDialog.close();
 return wechsleZuModul(id);
}
function settingsHTML(){
 return '<section class="box workspace-mode-settings"><h3>Oberfläche</h3><p class="mut">Wähle, wie du CopNet bedienen möchtest. Die Einstellung gilt nur für dein Konto in diesem Browser.</p><div class="workspace-mode-options">'+['classic','modern'].map(v=>'<button type="button" data-workspace-mode="'+v+'" aria-pressed="'+(mode===v)+'"><span class="workspace-mode-preview '+v+'" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span><strong>'+(v==='classic'?'Klassische Steuerung':'Moderne Steuerung')+'</strong><small>'+(v==='classic'?'Vertraute Seitenleiste und bisherige Oberfläche.':'App-Startseite, Arbeitsbereiche und moderne Navigation · Experiment')+'</small></span></button>').join('')+'</div><p class="mut" id="workspaceModeStatus" role="status">Du kannst jederzeit zurückwechseln.</p></section>';
}
function showSearch(accountMenu=false,groupId=null){
 if(!user||mode!=='modern')return;
 if(searchDialog?.open)searchDialog.close();
 const dialog=document.createElement('dialog');dialog.className='modern-dialog';dialog.setAttribute('aria-label',accountMenu?'Konto':'Funktionen suchen');searchDialog=dialog;
 const header=document.createElement('div');header.className='modern-dialog-head';
 const title=document.createElement('h2');title.textContent=accountMenu?'Mein Konto':(groups(user).find(g=>g.id===groupId)?.titel||'Funktion öffnen');header.append(title);
 const close=document.createElement('button');close.type='button';close.textContent='Schließen';close.onclick=()=>dialog.close();header.append(close);dialog.append(header);
 if(accountMenu){
   const info=document.createElement('p');info.textContent=(user.anzeigename||'Dienstkonto')+' · '+(user.rolle||'');dialog.append(info);
   if(panelCan(user,'design')){const b=document.createElement('button');b.type='button';b.textContent='Einstellungen öffnen';b.onclick=()=>navigate('design');dialog.append(b);}
   const back=document.createElement('button');back.type='button';back.textContent='Zur klassischen Steuerung wechseln';back.onclick=()=>choose('classic');dialog.append(back);
   const logout=document.createElement('button');logout.type='button';logout.textContent='Abmelden';logout.onclick=()=>{dialog.close();el('abmelden')?.click();};dialog.append(logout);
   const legal=document.createElement('p');legal.innerHTML='<a href="/datenschutz" target="_blank" rel="noopener noreferrer">Datenschutz</a> · <a href="/start" target="_blank" rel="noopener noreferrer">Über das Portal</a>';dialog.append(legal);
 }else{
   const input=document.createElement('input');input.type='search';input.placeholder='Personal, Prüfungen, Dienstzeiten …';input.setAttribute('aria-label','Funktionen filtern');dialog.append(input);
   const results=document.createElement('div');results.className='modern-search-results';dialog.append(results);
   const draw=()=>{const q=input.value.toLocaleLowerCase('de-DE').trim();results.innerHTML=groups(user).filter(g=>!groupId||g.id===groupId).flatMap(g=>g.items.filter(m=>(m[1]+' '+g.titel).toLocaleLowerCase('de-DE').includes(q)).map(m=>'<button type="button" data-modern-module="'+esc(m[0])+'" data-t="'+esc(m[0])+'">'+navIcon(m[0])+'<span><b>'+esc(m[1])+'</b><small>'+esc(g.titel)+'</small></span><span aria-hidden="true">↗</span></button>')).join('')||'<p class="mut">Keine passende Funktion gefunden.</p>';};
   input.addEventListener('input',draw);input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();results.querySelector('button')?.click();}});draw();
 }
 dialog.addEventListener('close',()=>{if(searchDialog===dialog)searchDialog=null;dialog.remove();},{once:true});document.body.append(dialog);dialog.showModal();dialog.querySelector('input')?.focus();
}
document.addEventListener('click',e=>{
 const target=e.target.closest?.('[data-workspace-mode],[data-modern-module],[data-modern-group],[data-modern-action]');if(!target||!user)return;
 if(target.dataset.workspaceMode){e.preventDefault();choose(target.dataset.workspaceMode);return;}
 if(mode!=='modern')return;
 if(target.dataset.modernModule){e.preventDefault();navigate(target.dataset.modernModule);return;}
 if(target.dataset.modernGroup){e.preventDefault();const g=groups(user).find(g=>g.id===target.dataset.modernGroup);if(g?.items.length){const id=g.module.includes(current)?current:g.items[0][0];navigate(id);}return;}
 if(target.dataset.modernAction){e.preventDefault();showSearch(target.dataset.modernAction==='account',target.dataset.modernAction==='group-search'?target.dataset.groupId:null);}
});
document.addEventListener('keydown',e=>{if(mode==='modern'&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();showSearch();}});
window.IDVModern={sync,clear,settingsHTML,choose,groups,mode:()=>mode};
})();
