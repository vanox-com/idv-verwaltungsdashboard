(()=>{'use strict';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const btn=(text,fn,cls='')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b};
const fmt=n=>Math.max(0,Number(n)||0).toLocaleString('de-DE',{maximumFractionDigits:0});
function duration(n){n=Math.max(0,Math.round(Number(n)||0));return Math.floor(n/60)+' h '+String(n%60).padStart(2,'0')+' min'}
function dgl(row){return (Array.isArray(row.kategorien)?row.kategorien:[]).filter(c=>c.key==='dgl').reduce((n,c)=>n+(Number(c.minuten)||0),0)}
const dglLabel=p=>Array.isArray(p.kategorien)&&p.kategorien.length?duration(dgl(p)):'–';
const day=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')?d.split('-').reverse().join('.'):String(d||'–');
const stamp=t=>{const d=new Date(t?.iso||t||'');return Number.isNaN(d.getTime())?'–':d.toLocaleString('de-DE',{timeZone:'Europe/Berlin',dateStyle:'short',timeStyle:'short'})};
const iso=d=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
async function api(path,params={},body){const url='/api/dienstzeiten/'+path+(Object.keys(params).length?'?'+new URLSearchParams(params):'');const r=await fetch(url,{credentials:'same-origin',cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(typeof j.error==='string'?j.error:'HTTP '+r.status);return j}
function card(title,sub){const x=el('section',undefined,'duty-card');x.append(el('h3',title));if(sub)x.append(el('p',sub,'mut'));return x}
function field(parent,title,e){const l=el('label',title);l.append(e);parent.append(l);return e}
function metric(label,value,sub=''){const x=el('div',undefined,'duty-metric');x.append(el('span',label,'mut'),el('strong',value));if(sub)x.append(el('small',sub,'mut'));return x}
function table(headers){const wrap=el('div',undefined,'duty-table-wrap'),t=el('table',undefined,'duty-table'),head=el('thead'),r=el('tr');headers.forEach(x=>r.append(el('th',x)));head.append(r);const body=el('tbody');t.append(head,body);wrap.append(t);return{wrap,body}}
function row(body,values){const r=el('tr');for(const v of values){const td=el('td');if(typeof v==='object'&&v!==null)td.append(v);else td.textContent=String(v??'–');r.append(td)}body.append(r)}
function open(host){
 const mount=el('div',undefined,'duty-panel');host.replaceChildren(mount);const head=el('header',undefined,'duty-head'),intro=el('div');intro.append(el('div','IDENTITYVALLEY / PERSONAL & DIENST','duty-kicker'),el('h1','Dienstzeiten'),el('p','Ingame-Dienstzeiten, DGL-Tätigkeit und aktuelle Besetzung.','mut'));const conn=el('span','Verbindung wird geprüft …','duty-connection');head.append(intro,conn);
 const nav=el('nav',undefined,'duty-tabs'),note=el('p','','duty-note'),main=el('div',undefined,'duty-main');note.setAttribute('role','status');mount.append(head,nav,note,main);
 let config=null,tab='summary',sub='summary',page=1,selected='',from=iso(new Date(Date.now()-6*86400000)),to=iso(new Date()),seq=0,busy=false,roster=new Map(),timer=null;
 function message(t='',bad=false){note.textContent=t;note.className='duty-note '+(bad?'duty-error':'mut')}
 function remember(rows){for(const p of rows)if(p?.citizenid)roster.set(String(p.citizenid),p.name||p.citizenid)}
 function drawNav(){nav.replaceChildren();for(const [id,title] of [['summary','Summen & Tageswerte'],['sessions','Einzelne Dienstzeiten'],['live','Aktuell im Dienst'],...(config?.admin?[['config','API-Verbindung']]:[])]){const b=btn(title,()=>{if(tab===id)return;tab=id;page=1;drawNav();void load(true)},tab===id?'duty-active':'');b.setAttribute('aria-pressed',String(tab===id));nav.append(b)}}
 function status(){conn.textContent=config?.bereit?'API eingerichtet':'API nicht eingerichtet';conn.className='duty-connection '+(config?.bereit?'ready':'')}
 function filterBox(){
  const b=el('div',undefined,'duty-filter');const presets=el('div',undefined,'duty-presets');
  for(const [label,start] of [['Heute',()=>iso(new Date())],['7 Tage',()=>iso(new Date(Date.now()-6*86400000))],['30 Tage',()=>iso(new Date(Date.now()-29*86400000))],['Dieser Monat',()=>iso(new Date()).slice(0,8)+'01']])presets.append(btn(label,()=>{from=start();to=iso(new Date());page=1;void load()}));
  b.append(presets);const fields=el('div',undefined,'duty-filter-fields'),f=el('input'),t=el('input');f.type=t.type='date';f.value=from;t.value=to;f.max=t.max=iso(new Date());field(fields,'Von',f);field(fields,'Bis',t);
  const sel=el('select');const all=el('option','Alle Polizisten');all.value='';sel.append(all);
  for(const [id,name] of [...roster].sort((a,b)=>a[1].localeCompare(b[1],'de'))){const o=el('option',name+' · '+id);o.value=id;sel.append(o)}
  if(selected&&!roster.has(selected)){const o=el('option',selected);o.value=selected;sel.append(o)}sel.value=selected;field(fields,tab==='summary'&&sub==='summary'?'Polizist (angezeigte Seite)':'Polizist / Charakter',sel);
  const id=el('input');id.placeholder='Optional: Citizen-ID';id.value=selected;field(fields,'Charakter-ID',id);sel.onchange=()=>{id.value=sel.value};fields.append(btn('Anwenden',()=>{from=f.value;to=t.value;selected=id.value.trim();page=1;void load()},'p'));b.append(fields);return b
 }
 function pagination(box,meta){const last=Math.max(1,Number(meta?.letzte_seite)||1),p=el('div',undefined,'duty-page');p.append(btn('← Zurück',()=>{if(page>1){page--;void load()}}),el('span','Seite '+page+' von '+last),btn('Weiter →',()=>{if(page<last){page++;void load()}}));p.firstChild.disabled=page<=1;p.lastChild.disabled=page>=last;box.append(p)}
 function updated(r){return el('p','Datenstand: '+stamp(r.meta?.stand)+(r.cache?' · Zwischenspeicher':'')+' · Aktualisierung ca. alle 2 Minuten','mut duty-updated')}
 function categories(p){const x=el('div',undefined,'duty-categories');for(const c of p.kategorien||[])x.append(el('span',(c.label||c.key)+': '+duration(c.minuten),c.key==='dgl'?'duty-dgl':''));if(!x.childNodes.length)x.append(el('span','Keine Aufteilung geliefert','mut'));return x}
 function renderSummary(r){const rows=r.data;remember(rows);const visible=selected?rows.filter(p=>String(p.citizenid)===selected):rows;const grid=el('div',undefined,'duty-metrics');grid.append(metric('Dienstzeit',duration(visible.reduce((n,p)=>n+(Number(p.minuten)||0),0)),'Angezeigte Personen'),metric('DGL-Zeit',duration(visible.reduce((n,p)=>n+dgl(p),0)),'Nur erfasste DGL-Minuten'),metric('Polizisten',fmt(visible.length),'Auf dieser Seite'),metric('Diensttage',fmt(visible.reduce((n,p)=>n+(Number(p.tage)||0),0)),'Summe der Personentage'));main.append(grid);
  const box=card('Stundenübersicht','DGL-Zeit ist Teil der Dienstzeit und wird nicht zusätzlich addiert. Ein Strich bedeutet: keine Tätigkeitsaufteilung geliefert.');const t=table(['Polizist / Rang','Gesamtdienstzeit','DGL-Zeit','Tage','Tätigkeiten','Verlauf']);const max=Math.max(1,...visible.map(p=>Number(p.minuten)||0));
  for(const p of visible){const name=el('div',undefined,'duty-person');name.append(el('strong',p.name||p.citizenid),el('small',p.rang?.name||'Kein aktueller Rang','mut'));const total=el('div',undefined,'duty-bar-cell');total.append(el('strong',duration(p.minuten)));const bar=el('div',undefined,'duty-bar'),fill=el('div');fill.style.width=Math.max(0,Math.min(100,(Number(p.minuten)||0)*100/max))+'%';bar.append(fill);total.append(bar);row(t.body,[name,total,dglLabel(p),fmt(p.tage),categories(p),btn('Tageswerte',()=>{selected=String(p.citizenid);sub='days';page=1;void load(true)})])}
  box.append(t.wrap);if(!visible.length)box.append(el('p','Keine Dienstzeiten auf dieser Seite für die Auswahl.','mut'));pagination(box,r.meta);box.append(updated(r));main.append(box);
 }
 function renderDays(r){remember(r.data);const box=card('Tageswerte','Dienstzeiten je Kalendertag · Europe/Berlin.');const t=table(['Datum','Polizist','Dienstzeit','DGL-Zeit','Tätigkeiten','Stand']);for(const p of r.data)row(t.body,[day(p.datum),p.name,duration(p.minuten),dglLabel(p),categories(p),p.live?'Laufend eingerechnet':'Erfasst']);box.append(t.wrap);if(!r.data.length)box.append(el('p','Keine Tageswerte im Zeitraum.','mut'));pagination(box,r.meta);box.append(updated(r));main.append(box)}
 function renderSessions(r){remember(r.data);const box=card('Einzelne Dienstzeiten','Ein- und Ausstempelvorgänge nach Zeitraum und Charakter. DGL-Minuten werden bei diesen Einzelvorgängen laut API nicht separat geliefert.');const t=table(['Polizist','Eingestempelt','Ausgestempelt','Dauer','Status']);for(const p of r.data)row(t.body,[p.name,stamp(p.start),p.ende?stamp(p.ende):'–',duration(p.dauer_minuten),el('span',p.laeuft?'Im Dienst':'Beendet','duty-badge '+(p.laeuft?'ready':''))]);box.append(t.wrap);if(!r.data.length)box.append(el('p','Keine Dienstzeiten im Zeitraum.','mut'));pagination(box,r.meta);box.append(updated(r));main.append(box)}
 function renderLive(r){remember(r.data);const grid=el('div',undefined,'duty-metrics');grid.append(metric('Aktuell eingestempelt',fmt(r.data.length),'Stand der Schnittstelle'),metric('Laufende Dienstzeit gesamt',duration(r.data.reduce((n,p)=>n+(Number(p.dauer_minuten)||0),0))));main.append(grid);const box=card('Aktuell im Dienst','Automatische Aktualisierung alle 120 Sekunden. Der Live-Endpunkt meldet keine aktuelle DGL-Funktion.');const t=table(['Polizist','Rang','Seit','Dienstzeit','Status']);for(const p of r.data)row(t.body,[p.name,p.rang?.name||'–',stamp(p.seit),duration(p.dauer_minuten),el('span','Im Dienst','duty-badge ready')]);box.append(t.wrap);if(!r.data.length)box.append(el('p','Aktuell ist niemand als eingestempelt gemeldet.','mut'));box.append(updated(r));main.append(box)}
 function setup(){const box=card('UCP-Verbindung','Der API-Schlüssel liegt in einer privaten Serverdatei außerhalb des Webverzeichnisses. Er wird nie an den Browser zurückgegeben.');main.append(box);if(!config?.admin){box.append(el('p','Bitte einen Administrator um Einrichtung der Schnittstelle.','mut'));return}const link=el('a','API-Zugang im UCP öffnen');link.href='https://v2.ucp.identityvalley.de/job-management';link.target='_blank';link.rel='noopener noreferrer';box.append(link,el('p','Benötigte Rechte: arbeitszeit:read, arbeitszeit:sessions, arbeitszeit:live.','mut'));
  if(config.env){box.append(el('p','Der Schlüssel wird über IDV_API_KEY auf dem Server verwaltet.','mut'))}
  else{const input=el('input');input.type='password';input.autocomplete='new-password';input.placeholder='idvk_…';field(box,'API-Schlüssel',input);box.append(btn('Verbindung prüfen & speichern',async()=>{if(busy)return;busy=true;message('Verbindung wird geprüft …');try{const r=await api('config',{}, {aktion:'speichern',apiKey:input.value.trim()});input.value='';config=r;status();message('Verbindung erfolgreich eingerichtet.');tab='summary';drawNav();await load()}catch(e){message(e.message,true)}finally{busy=false}},'p'));if(config.bereit)box.append(btn('Verbindung entfernen',async()=>{if(busy||!confirm('Gespeicherten Schlüssel aus dem Panel entfernen?'))return;busy=true;try{config=await api('config',{}, {aktion:'entfernen'});status();drawNav();await load()}catch(e){message(e.message,true)}finally{busy=false}}))}
  if(config.bereit)box.append(btn('Verbindung testen',async()=>{try{const r=await api('me');message('Fraktion: '+r.job+' · '+r.scopes.length+' Berechtigungen.')}catch(e){message(e.message,true)}}));
 }
 async function load(animate=false,quiet=false){
  const current=++seq;if(timer){clearTimeout(timer);timer=null}
  if(!quiet){main.replaceChildren();message()}
  if(!config?.bereit||tab==='config'){main.replaceChildren();setup();return}
  const path=tab==='summary'?sub:tab;const params=path==='live'?{}:{from,to,page,...(path!=='summary'&&selected?{citizenid:selected}:{})};
  if(!quiet)main.append(el('p','Dienstzeiten werden geladen …','mut'));
  try{
   // Load a character directory when entering sessions directly. It shares the summary cache.
   if(path!=='summary'&&path!=='live'&&!roster.size){try{const directory=await api('summary',{from,to,page:1});remember(directory.data)}catch{}}
   const r=await api(path,params);if(current!==seq||!mount.isConnected)return;if(!Array.isArray(r.data))throw Error('Unerwartete API-Daten.');
   remember(r.data);main.replaceChildren();if(tab==='summary'){const switcher=el('div',undefined,'duty-subtabs');for(const [id,label] of [['summary','Summen pro Mitarbeiter'],['days','Tageswerte']])switcher.append(btn(label,()=>{sub=id;page=1;void load(true)},sub===id?'duty-active':''));main.append(switcher)}
   if(tab!=='live')main.append(filterBox());if(path==='summary')renderSummary(r);else if(path==='days')renderDays(r);else if(path==='sessions')renderSessions(r);else renderLive(r);
   if(animate)window.IDVMotion?.play(main,'tab');message();
  }catch(e){if(current!==seq||!mount.isConnected)return;message(e.message,true);if(!quiet){main.replaceChildren();if(tab!=='live')main.append(filterBox());main.append(btn('Erneut versuchen',()=>void load()))}}
  finally{if(current===seq&&mount.isConnected&&tab==='live')timer=setTimeout(()=>{if(mount.isConnected)void load(false,true)},120000)}
 }
 (async()=>{try{config=await api('config');if(!mount.isConnected)return;status();drawNav();await load()}catch(e){message(e.message,true)}})();
}
window.IDVDutyTimes={open,duration,dgl};
})();