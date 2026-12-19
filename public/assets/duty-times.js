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
const num=x=>Math.max(0,Number(x)||0);
const norm=x=>String(x??'').toLocaleLowerCase('de-DE').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const dateAdd=(value,n)=>{const d=new Date(value+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const rangeDays=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000)+1;
function aggregateDays(rows){const map=new Map();for(const p of rows){const key=p.datum;if(!key)continue;const x=map.get(key)||{datum:key,minuten:0,dgl:0,classified:0,count:0};x.minuten+=num(p.minuten);x.dgl+=dgl(p);x.classified+=Array.isArray(p.kategorien)&&p.kategorien.length?1:0;x.count++;map.set(key,x)}return [...map.values()].sort((a,b)=>a.datum.localeCompare(b.datum))}
function sortPeople(rows,key,dir){return [...rows].sort((a,b)=>{let diff=key==='name'?String(a.name||'').localeCompare(String(b.name||''),'de'):key==='dgl'?dgl(a)-dgl(b):num(a[key])-num(b[key]);return diff*(dir==='asc'?1:-1)||String(a.name||'').localeCompare(String(b.name||''),'de')})}
function open(host){
 const mount=el('div',undefined,'duty-panel duty-v2');host.replaceChildren(mount);
 const head=el('header',undefined,'duty-head'),intro=el('div');intro.append(el('div','PERSONAL & DIENST / ZEITERFASSUNG','duty-kicker'),el('h1','Dienstzeiten'),el('p','Dienstaktivität, Führungszeiten und aktuelle Besetzung im Überblick.','mut'));
 const headActions=el('div',undefined,'duty-head-actions'),conn=el('span','Verbindung wird geprüft …','duty-connection'),refresh=btn('↻ Aktualisieren',()=>void load(false));headActions.append(conn,refresh);head.append(intro,headActions);
 const nav=el('nav',undefined,'duty-tabs'),filters=el('section',undefined,'duty-controls'),note=el('p','','duty-note'),main=el('div',undefined,'duty-main');note.setAttribute('role','status');mount.append(head,nav,filters,note,main);
 let config=null,tab='summary',sub='summary',page=1,selected='',from=dateAdd(iso(new Date()),-6),to=iso(new Date()),seq=0,busy=false,roster=new Map(),timer=null;
 const eventState={start:EVENT_START,end:EVENT_END,ran:false};
 let result=null,sort='minuten',order='desc',textFilter='',sessionFilter='all',chartMode='both',summaryCache=null,activePreset='7',pageSize=15,localPage=1;
 const alive=()=>mount.isConnected;
 function message(t='',bad=false){note.textContent=t;note.className='duty-note '+(bad?'duty-error':'mut')}
 function remember(rows){for(const p of rows)if(p?.citizenid)roster.set(String(p.citizenid),String(p.name||p.citizenid))}
 function status(){conn.textContent=config?.bereit?'API eingerichtet':'API nicht eingerichtet';conn.className='duty-connection '+(config?.bereit?'ready':'')}
 function drawNav(){nav.replaceChildren();for(const [id,title,subtext] of [['summary','Summen & Tageswerte','Dienst- und DGL-Zeiten'],['sessions','Einzelne Dienstzeiten','Ein- und Ausstempelungen'],['event','Sonderdienste','Teilnehmer und Dienstzeit auswerten'],['live','Aktuell im Dienst','Live-Besetzung'],...(config?.admin?[['config','API-Verbindung','Einstellungen']]:[])]){const b=btn('',()=>{if(tab===id)return;tab=id;page=localPage=1;result=null;textFilter='';drawNav();drawFilters();void load(true)},tab===id?'duty-active':'');b.append(el('strong',title),el('small',subtext));b.setAttribute('aria-pressed',String(tab===id));nav.append(b)}}
 function resetPage(){page=localPage=1}
 function setRange(a,b,preset){if(!a||!b||a>b||b>iso(new Date())||rangeDays(a,b)>92){message('Bitte einen gültigen Zeitraum von maximal 92 Tagen wählen.',true);return}from=a;to=b;activePreset=preset;result=null;resetPage();drawFilters();void load(true)}
 function choosePerson(id){selected=id;resetPage();drawFilters();if(tab==='summary'&&sub==='summary'&&result?.complete){render();return}void load(true)}
 function picker(parent){
  const wrap=el('div',undefined,'duty-picker'),label=el('span','Polizist','duty-control-label'),trigger=btn('',()=>{pop.hidden=!pop.hidden;trigger.setAttribute('aria-expanded',String(!pop.hidden));if(!pop.hidden)search.focus()});trigger.className='duty-picker-trigger';trigger.setAttribute('aria-expanded','false');
  trigger.append(el('span',selected?(roster.get(selected)||selected):'Alle Polizisten'),el('span','⌄','mut'));const pop=el('div',undefined,'duty-picker-pop');pop.hidden=true;
  const search=el('input');search.type='search';search.placeholder='Name oder Charakter-ID suchen …';search.setAttribute('aria-label','Polizisten suchen');const list=el('div',undefined,'duty-picker-list');pop.append(search,list);
  function options(){list.replaceChildren();const q=norm(search.value.trim());if(!q)list.append(btn('Alle Polizisten',()=>choosePerson(''),!selected?'duty-active':''));const entries=[...roster].filter(([id,name])=>!q||norm(name+' '+id).includes(q)).sort((a,b)=>a[1].localeCompare(b[1],'de'));for(const [id,name] of entries.slice(0,100)){const b=btn('',()=>choosePerson(id),id===selected?'duty-active':'');b.append(el('strong',name),el('small',id,'mut'));list.append(b)}
   if(!entries.length&&q){list.append(el('p','Keine passenden Namen.','mut'));const id=search.value.trim();if(/^[A-Za-z0-9_-]{1,100}$/.test(id))list.append(btn('Charakter-ID verwenden: '+id,()=>choosePerson(id)))}
   if(entries.length>100)list.append(el('p','Weitere Treffer: Suche verfeinern.','mut'));
  }search.oninput=options;search.onkeydown=e=>{if(e.key==='Escape'){pop.hidden=true;trigger.setAttribute('aria-expanded','false');trigger.focus()}if(e.key==='Enter'){e.preventDefault();const hits=[...roster].filter(([id,name])=>norm(name+' '+id).includes(norm(search.value.trim())));if(hits.length===1)choosePerson(hits[0][0])}};wrap.addEventListener('focusout',e=>{if(e.relatedTarget&&!wrap.contains(e.relatedTarget)){pop.hidden=true;trigger.setAttribute('aria-expanded','false')}});options();wrap.append(label,trigger,pop);parent.append(wrap)
 }
 function drawFilters(){
  filters.replaceChildren();filters.hidden=!config?.bereit||tab==='config'||tab==='live'||tab==='event';if(filters.hidden)return;
  const first=el('div',undefined,'duty-filter-top'),preset=el('div',undefined,'duty-presets');
  const today=iso(new Date()),month=today.slice(0,8)+'01',prevMonth=dateAdd(month,-1);
  for(const [id,label,a,b] of [['today','Heute',today,today],['7','7 Tage',dateAdd(today,-6),today],['30','30 Tage',dateAdd(today,-29),today],['month','Dieser Monat',month,today],['last','Letzter Monat',prevMonth.slice(0,8)+'01',prevMonth]]){const button=btn(label,()=>setRange(a,b,id),activePreset===id?'duty-active':'');button.setAttribute('aria-pressed',String(activePreset===id));preset.append(button)}
  first.append(preset,el('span',day(from)+' – '+day(to)+' · '+rangeDays(from,to)+' Tage','duty-range-label'));filters.append(first);
  const fields=el('div',undefined,'duty-filter-fields'),f=el('input'),t=el('input');f.type=t.type='date';f.value=from;t.value=to;f.max=t.max=today;
  field(fields,'Von',f);field(fields,'Bis',t);const apply=btn('Zeitraum anwenden',()=>setRange(f.value,t.value,'custom'));fields.append(apply);picker(fields);
  fields.append(btn('Filter zurücksetzen',()=>{selected='';textFilter='';sessionFilter='all';sort='minuten';order='desc';setRange(dateAdd(today,-6),today,'7')},'duty-reset'));filters.append(fields);
  if(selected){const chip=el('div',undefined,'duty-filter-chip');chip.append(el('span','Auswahl: '+(roster.get(selected)||selected)),btn('×',()=>choosePerson('')));filters.append(chip)}
 }
 function updated(r){return el('p','Datenstand: '+stamp(r.meta?.stand)+(r.cache?' · Zwischenspeicher':'')+(tab==='live'?' · Automatisch alle 2 Minuten':' · API-Cache bis zu 2 Minuten'),'mut duty-updated')}
 function categories(p){const x=el('div',undefined,'duty-categories');for(const c of Array.isArray(p.kategorien)?p.kategorien:[])x.append(el('span',(c.label||c.key)+': '+duration(c.minuten),c.key==='dgl'?'duty-dgl':''));if(!x.childNodes.length)x.append(el('span','Keine Aufteilung geliefert','mut'));return x}
 function badge(text,ready=false){return el('span',text,'duty-badge '+(ready?'ready':''))}
 function person(p,clickable=false){const x=el('div',undefined,'duty-person'),avatar=el('span',String(p.name||'?').trim().split(/\s+/).slice(0,2).map(s=>s[0]||'').join('').toUpperCase(),'duty-avatar'),name=el('div');name.append(el('strong',p.name||p.citizenid),el('small',p.rang?.name||p.citizenid||'','mut'));x.append(avatar,name);if(clickable){const b=btn('',()=>{selected=String(p.citizenid);sub='days';tab='summary';resetPage();drawNav();drawFilters();void load(true)},'duty-person-link');b.append(x);return b}return x}
 function pager(box,current,last,onPage){const p=el('div',undefined,'duty-page');const prev=btn('← Zurück',()=>onPage(current-1)),next=btn('Weiter →',()=>onPage(current+1));prev.disabled=current<=1;next.disabled=current>=last;p.append(prev,el('span','Seite '+current+' / '+last),next);box.append(p)}
 function totals(rows){return {minutes:rows.reduce((n,p)=>n+num(p.minuten),0),dgl:rows.reduce((n,p)=>n+dgl(p),0),days:rows.reduce((n,p)=>n+num(p.tage),0),classified:rows.filter(p=>Array.isArray(p.kategorien)&&p.kategorien.length).length}}
 function bars(rows,kind='people'){const box=card(kind==='days'?'Dienstzeiten im Tagesverlauf':'Dienstzeit im Vergleich',kind==='days'?'Tageswerte der geladenen API-Seite · weitere Werte über die Seitennavigation.':'Die zehn höchsten Werte der aktuellen Auswahl.');
  const controls=el('div',undefined,'duty-chart-tools');for(const [key,label] of [['both','Gesamt & DGL'],['total','Gesamt'],['dgl','Nur DGL']])controls.append(btn(label,()=>{chartMode=key;render()},chartMode===key?'duty-active':''));box.append(controls);
  const data=kind==='days'?rows:sortPeople(rows,chartMode==='dgl'?'dgl':'minuten','desc').slice(0,10);
  const val=p=>chartMode==='dgl'?(kind==='days'?p.dgl:dgl(p)):num(p.minuten),max=Math.max(1,...data.map(val));const chart=el('div',undefined,kind==='days'?'duty-day-chart':'duty-rank-chart');
  for(const p of data){const total=num(p.minuten),d=kind==='days'?num(p.dgl):Math.max(0,dgl(p)),known=kind==='days'?p.classified>0:Array.isArray(p.kategorien)&&p.kategorien.length>0;
   const name=kind==='days'?day(p.datum).slice(0,5):p.name||p.citizenid,bar=el('div',undefined,'duty-chart-track'),fill=el('div',undefined,'duty-chart-fill');fill.style.width=(val(p)/max*100)+'%';const part=el('div',undefined,'duty-chart-dgl');part.style.width=(chartMode==='dgl'?100:total?Math.min(100,d/total*100):0)+'%';if(chartMode!=='total'&&known)fill.append(part);bar.append(fill);
   const item=btn('',()=>{if(kind==='days'){setRange(p.datum,p.datum,'custom')}else choosePerson(String(p.citizenid))},'duty-chart-row');item.append(el('span',name,'duty-chart-name'),bar,el('strong',duration(val(p)),'duty-chart-value'));item.title=name+' · Gesamt: '+duration(total)+' · DGL: '+(known?duration(d):'nicht geliefert');item.setAttribute('aria-label',item.title+' · filtern');chart.append(item)}
  if(!data.length)chart.append(el('p','Keine Daten für diese Auswahl.','mut'));box.append(chart);const legend=el('div',undefined,'duty-legend');legend.append(el('span','Gesamtdienstzeit','duty-legend-total'),el('span','DGL-Anteil','duty-legend-dgl'));box.append(legend);return box
 }
 function searchToolbar(parent,placeholder,change){const b=el('div',undefined,'duty-table-tools'),input=el('input');input.type='search';input.placeholder=placeholder;input.value=textFilter;input.setAttribute('aria-label',placeholder);input.oninput=()=>{textFilter=input.value;localPage=1;change()};b.append(input);parent.append(b);return b}
 function renderSummary(r){const selectedRows=r.data.filter(p=>!selected||String(p.citizenid)===selected),s=totals(selectedRows),grid=el('div',undefined,'duty-metrics');grid.append(metric('Gesamtdienstzeit',duration(s.minutes),'Gewählter Zeitraum'),metric('DGL-Dienstzeit',s.classified?duration(s.dgl):'–','Erfasste DGL-Minuten'),metric('Polizisten',fmt(selectedRows.length),'Mit gelieferten Daten'),metric('Ø Dienstzeit',selectedRows.length?duration(s.minutes/selectedRows.length):'–','Je erfasster Person'));main.append(grid);
  const layout=el('div',undefined,'duty-chart-layout');layout.append(bars(selectedRows));const side=card('Tätigkeitsaufteilung','DGL ist Teil der Gesamtdienstzeit.');const ratio=s.minutes?Math.min(100,s.dgl/s.minutes*100):0;const ring=el('div',undefined,'duty-ring');ring.style.background='conic-gradient(var(--dgl) '+ratio+'%, var(--duty-accent) 0)';const inner=el('div');inner.append(el('strong',s.classified&&s.minutes?ratio.toLocaleString('de-DE',{maximumFractionDigits:1})+' %':'–'),el('small','DGL-Anteil','mut'));ring.append(inner);side.append(ring,metric('Diensttage',fmt(s.days),'Personentage'),el('p',s.classified<selectedRows.length?'Tätigkeitsdaten sind bei '+(selectedRows.length-s.classified)+' Personen nicht geliefert.':'Aufteilung entsprechend der API.','mut'));layout.append(side);main.append(layout);
  const box=card('Dienstzeiten pro Mitarbeiter','Sortieren, suchen oder auf einen Namen klicken, um Tageswerte aufzurufen.');const toolbar=searchToolbar(box,'Name oder Rang suchen …',draw);const sortSelect=el('select');for(const [key,label] of [['minuten','Dienstzeit'],['dgl','DGL-Zeit'],['tage','Diensttage'],['name','Name']]){const o=el('option',label);o.value=key;sortSelect.append(o)}sortSelect.value=sort;sortSelect.onchange=()=>{sort=sortSelect.value;order=sort==='name'?'asc':'desc';localPage=1;draw()};toolbar.append(sortSelect,btn(order==='asc'?'↑ Aufsteigend':'↓ Absteigend',function(){order=order==='asc'?'desc':'asc';this.textContent=order==='asc'?'↑ Aufsteigend':'↓ Absteigend';localPage=1;draw()}));const tableArea=el('div');box.append(tableArea);
  function draw(){tableArea.replaceChildren();const rows=sortPeople(selectedRows.filter(p=>norm((p.name||'')+' '+(p.rang?.name||'')+' '+p.citizenid).includes(norm(textFilter))),sort,order),last=Math.max(1,Math.ceil(rows.length/pageSize));localPage=Math.min(localPage,last);const t=table(['Polizist / Rang','Gesamtdienstzeit','DGL-Zeit','Diensttage','Tätigkeiten']);for(const p of rows.slice((localPage-1)*pageSize,localPage*pageSize))row(t.body,[person(p,true),duration(p.minuten),dglLabel(p),fmt(p.tage),categories(p)]);tableArea.append(t.wrap);if(!rows.length)tableArea.append(el('p','Keine passenden Dienstzeiten.','mut'));pager(tableArea,localPage,last,n=>{localPage=n;draw()})}draw();box.append(updated(r));main.append(box)
 }
 function renderDays(r){const rows=r.data,days=aggregateDays(rows),s=totals(rows),grid=el('div',undefined,'duty-metrics');grid.append(metric('Dienstzeit',duration(s.minutes),'Geladene API-Seite'),metric('DGL-Zeit',s.classified?duration(s.dgl):'–','Erfasste Kategorie'),metric('Erfasste Tage',fmt(days.length),'Kalendertage mit Daten'),metric('Ø je Kalendertag',days.length?duration(s.minutes/days.length):'–','Tage mit Daten'));main.append(grid,bars(days,'days'));const box=card('Tageswerte im Detail','Gruppiert nach Datum · Europe/Berlin.');const area=el('div');searchToolbar(box,'Polizisten suchen …',draw);box.append(area);
  function draw(){area.replaceChildren();const filtered=rows.filter(p=>norm(p.name+' '+p.citizenid).includes(norm(textFilter))),t=table(['Datum','Polizist','Dienstzeit','DGL-Zeit','Tätigkeiten','Stand']);for(const p of [...filtered].sort((a,b)=>String(b.datum).localeCompare(String(a.datum))))row(t.body,[day(p.datum),person(p),duration(p.minuten),dglLabel(p),categories(p),p.live?'Laufend eingerechnet':'Erfasst']);area.append(t.wrap);if(!filtered.length)area.append(el('p','Keine Tageswerte für diese Auswahl.','mut'))}draw();pager(box,page,Math.max(1,Number(r.meta?.letzte_seite)||1),n=>{page=n;void load()});box.append(updated(r));main.append(box)
 }
 function renderSessions(r){const rows=r.data,grid=el('div',undefined,'duty-metrics');grid.append(metric('Dienstvorgänge',fmt(rows.length),'Geladene Seite'),metric('Dienstzeit',duration(rows.reduce((n,p)=>n+num(p.dauer_minuten),0)),'Summe der geladenen Vorgänge'),metric('Noch im Dienst',fmt(rows.filter(p=>p.laeuft).length),'Laufende Vorgänge'));main.append(grid);const box=card('Dienstzeitprotokoll','Ein- und Ausstempelungen. DGL-Zeit wird bei Einzelvorgängen nicht separat geliefert.');const toolbar=searchToolbar(box,'Polizisten suchen …',draw);for(const [key,label] of [['all','Alle'],['running','Laufend'],['done','Beendet']])toolbar.append(btn(label,()=>{sessionFilter=key;render()},sessionFilter===key?'duty-active':''));const area=el('div',undefined,'duty-session-list');box.append(area);
  function draw(){area.replaceChildren();const filtered=rows.filter(p=>norm(p.name+' '+p.citizenid).includes(norm(textFilter))&&(sessionFilter==='all'||(sessionFilter==='running'?p.laeuft:!p.laeuft)));for(const p of filtered){const x=el('article',undefined,'duty-session'),times=el('div',undefined,'duty-session-times');times.append(el('div','Eingestempelt · '+stamp(p.start)),el('div',p.ende?'Ausgestempelt · '+stamp(p.ende):'Dienst läuft noch','mut'));const end=el('div',undefined,'duty-session-end');end.append(el('strong',duration(p.dauer_minuten)),badge(p.laeuft?'Im Dienst':'Beendet',p.laeuft));x.append(person(p),times,end);area.append(x)}if(!filtered.length)area.append(el('p','Keine passenden Dienstvorgänge.','mut'))}draw();pager(box,page,Math.max(1,Number(r.meta?.letzte_seite)||1),n=>{page=n;void load()});box.append(updated(r));main.append(box)
 }
 function renderLive(r){const rows=r.data,grid=el('div',undefined,'duty-metrics');grid.append(metric('Aktuell eingestempelt',fmt(rows.length),'Aktive Dienstvorgänge'),metric('Laufende Dienstzeit',duration(rows.reduce((n,p)=>n+num(p.dauer_minuten),0)),'Gesamt'),metric('Ø bisher im Dienst',rows.length?duration(rows.reduce((n,p)=>n+num(p.dauer_minuten),0)/rows.length):'–','Pro Person'));main.append(grid);const box=card('Live-Besetzung','Automatische Aktualisierung alle zwei Minuten. Aktuelle DGL-Funktion wird von der API nicht geliefert.');const area=el('div',undefined,'duty-live-grid');searchToolbar(box,'Name oder Rang suchen …',draw);box.append(area);
  function draw(){area.replaceChildren();const filtered=rows.filter(p=>norm(p.name+' '+(p.rang?.name||'')).includes(norm(textFilter)));for(const p of [...filtered].sort((a,b)=>num(b.dauer_minuten)-num(a.dauer_minuten))){const x=el('article',undefined,'duty-live-person');x.append(person(p),badge('Im Dienst',true),el('strong',duration(p.dauer_minuten),'duty-live-duration'),el('small','Seit '+stamp(p.seit),'mut'));area.append(x)}if(!filtered.length)area.append(el('p','Keine passenden eingestempelten Personen.','mut'))}draw();box.append(updated(r));main.append(box)
 }
 function render(){if(!result||!alive())return;main.replaceChildren();if(tab==='summary'){const switcher=el('div',undefined,'duty-subtabs');for(const [id,label] of [['summary','Summen pro Mitarbeiter'],['days','Tageswerte']]){const b=btn(label,()=>{if(sub===id)return;sub=id;resetPage();result=null;void load(true)},sub===id?'duty-active':'');b.setAttribute('aria-pressed',String(sub===id));switcher.append(b)}main.append(switcher);if(sub==='summary')renderSummary(result);else renderDays(result)}else if(tab==='sessions')renderSessions(result);else if(tab==='live')renderLive(result)}
 function setup(){const box=card('UCP-Verbindung','Der API-Schlüssel liegt in einer privaten Serverdatei außerhalb des Webverzeichnisses. Er wird nie an den Browser zurückgegeben.');main.append(box);if(config?.hinweis)box.append(el('p',config.hinweis,'mut'));if(!config?.admin){box.append(el('p','Bitte einen Administrator um Einrichtung der Schnittstelle.','mut'));return}const link=el('a','API-Zugang im UCP öffnen');link.href='https://v2.ucp.identityvalley.de/job-management';link.target='_blank';link.rel='noopener noreferrer';box.append(link,el('p','Benötigte Rechte: arbeitszeit:read, arbeitszeit:sessions, arbeitszeit:live.','mut'));
  if(config.env){box.append(el('p','Der Schlüssel wird über IDV_API_KEY auf dem Server verwaltet.','mut'))}
  else{const input=el('input');input.type='password';input.autocomplete='new-password';input.placeholder='idvk_…';field(box,'API-Schlüssel',input);box.append(btn('Verbindung prüfen & speichern',async()=>{if(busy)return;busy=true;message('Verbindung wird geprüft …');try{const r=await api('config',{}, {aktion:'speichern',apiKey:input.value.trim()});input.value='';config=r;status();message('Verbindung erfolgreich eingerichtet.');tab='summary';drawNav();await load()}catch(e){message(e.message,true)}finally{busy=false}},'p'));if(config.bereit)box.append(btn('Verbindung entfernen',async()=>{if(busy||!confirm('Gespeicherten Schlüssel aus dem Panel entfernen?'))return;busy=true;try{config=await api('config',{}, {aktion:'entfernen'});status();drawNav();await load()}catch(e){message(e.message,true)}finally{busy=false}}))}
  if(config.bereit)box.append(btn('Verbindung testen',async()=>{try{const r=await api('me');message('Fraktion: '+r.job+' · '+r.scopes.length+' Berechtigungen.')}catch(e){message(e.message,true)}}));
 }

 async function load(animate=false,quiet=false){
  const current=++seq;if(timer){clearTimeout(timer);timer=null}
  if(!quiet){message();drawFilters();}
  if(!config?.bereit||tab==='config'){main.replaceChildren();setup();return}
  if(tab==='event'){main.replaceChildren();mountEvent(main,()=>typeof can==='function'&&can('pers')&&typeof D!=='undefined'&&Array.isArray(D?.personal)?D.personal:[],()=>alive()&&current===seq&&tab==='event'&&(typeof can!=='function'||can('dienstzeiten')),eventState);return}
  const path=tab==='summary'?sub:tab,params=path==='live'?{}:{from,to,page,...(path!=='summary'&&selected?{citizenid:selected}:{})};
  const key=from+'|'+to;
  if(!quiet){result=null;main.replaceChildren();main.append(el('p','Dienstzeiten werden geladen …','duty-loading'))}
  try{
   let r;
   // Fetch the complete employee summary before applying client-side person/sort filters.
   // API permits 200 per page; do not silently report partial totals.
   if(path==='summary'){
    if(summaryCache?.key===key&&Date.now()-summaryCache.at<120000&&animate)r=summaryCache.result;
    else{const first=await api('summary',{from,to,page:1});if(!Array.isArray(first.data))throw Error('Unerwartete API-Daten.');const rows=[...first.data],last=Math.max(1,Number(first.meta?.letzte_seite)||1);if(last>25)throw Error('Zu viele Mitarbeiterseiten. Bitte kürzeren Zeitraum auswählen.');
     for(let i=2;i<=last;i++){if(current!==seq||!alive())return;const next=await api('summary',{from,to,page:i});if(!Array.isArray(next.data))throw Error('Unvollständige API-Daten.');rows.push(...next.data)}
     r={...first,data:rows,complete:true};summaryCache={key,at:Date.now(),result:r}
    }
   }else{
    // Character list follows the requested time range; keep known IDs from other periods.
    if(path!=='live'&&(!summaryCache||summaryCache.key!==key)){try{const directory=await api('summary',{from,to,page:1});if(Array.isArray(directory.data))remember(directory.data)}catch{}}
    if(current!==seq||!alive())return;r=await api(path,params)
   }
   if(current!==seq||!alive())return;if(!Array.isArray(r.data))throw Error('Unerwartete API-Daten.');remember(r.data);result=r;if(!quiet)drawFilters();render();if(animate)window.IDVMotion?.play(main,'tab');message();
  }catch(e){if(current!==seq||!alive())return;message(e.message,true);if(!quiet){main.replaceChildren();main.append(btn('Erneut versuchen',()=>void load()))}}
  finally{if(current===seq&&alive()&&tab==='live')timer=setTimeout(()=>{if(alive())void load(false,true)},120000)}
 }
 (async()=>{try{config=await api('config');if(!alive())return;status();drawNav();drawFilters();await load()}catch(e){message(e.message,true)}})();
}

/* Read-only activity for a personnel dossier. UCP uses a character ID, not a duty number. */
const recordName=s=>String(s??'').trim().replace(/\s+/g,' ').normalize('NFC').toLocaleLowerCase('de-DE');
function resolveRecord(person,personnel,directory){
 const name=recordName([person.vorname,person.nachname].filter(Boolean).join(' '));
 if(!person.vorname||!person.nachname||!name)return {error:'Für diese Akte fehlt ein vollständiger Name.'};
 if(personnel.filter(p=>recordName([p.vorname,p.nachname].filter(Boolean).join(' '))===name).length!==1)return {error:'Der Name ist im Personalstamm nicht eindeutig. Es werden keine fremden Dienstzeiten angezeigt.'};
 const matches=new Map(directory.filter(p=>p.citizenid&&recordName(p.name)===name).map(p=>[String(p.citizenid),p]));
 if(matches.size!==1)return {error:matches.size?'Mehrere UCP-Charaktere haben diesen Namen. Eine eindeutige Zuordnung ist nicht möglich.':'In den letzten 92 Tagen wurde kein UCP-Charakter mit exakt diesem Namen gefunden.'};
 return {id:[...matches.keys()][0]};
}
async function recordPages(path,params){
 const first=await api(path,{...params,page:1});
 if(!Array.isArray(first.data))throw Error('Unerwartete API-Daten.');
 const last=Math.max(1,Number(first.meta?.letzte_seite??1));
 if(!Number.isSafeInteger(last)||last<1||last>25)throw Error('Die Dienstzeitdaten konnten nicht vollständig geladen werden.');
 const rows=[...first.data];
 for(let page=2;page<=last;page++){
  const result=await api(path,{...params,page});
  if(!Array.isArray(result.data))throw Error('Unvollständige API-Daten.');
  rows.push(...result.data);
 }
 return {...first,data:rows};
}
function mountRecord(host,person,personnel){
 if(!host||host.dataset.activityMounted)return;
 host.dataset.activityMounted='1';
 const content=host.querySelector('[data-record-activity-content]');
 if(!content)return;
 const wrap=el('div',undefined,'duty-panel duty-v2'), filters=el('div',undefined,'duty-presets'), main=el('div',undefined,'duty-main');
 const note=el('p','Zuordnung über den eindeutigen, vollständigen Namen im UCP.','mut');
 const range=el('p','','duty-range-label');
 main.setAttribute('aria-live','polite');wrap.append(note,filters,range,main);content.replaceChildren(wrap);
 let selected='30',seq=0,started=false,directory=null,directoryDate='';
 const presets=[['7','7 Tage'],['30','30 Tage'],['month','Dieser Monat'],['last','Letzter Monat']];
 for(const [key,label] of presets){
  const b=btn(label,()=>{selected=key;void loadRecord()});b.dataset.period=key;filters.append(b);
 }
 filters.append(btn('Aktualisieren',()=>{directory=null;void loadRecord()}));
 function draw(data,from,to){
  main.replaceChildren();
  const days=aggregateDays(data.data);
  const total=days.reduce((n,p)=>n+p.minuten,0),dglTotal=days.reduce((n,p)=>n+p.dgl,0),active=days.filter(p=>p.minuten>0),known=days.length>0&&days.every(p=>p.classified===p.count);
  const grid=el('div',undefined,'duty-metrics');
  grid.append(metric('Dienstzeit',duration(total),'Im gewählten Zeitraum'),metric('DGL-Zeit',known?duration(dglTotal):'–',known?'In der Dienstzeit enthalten':'Keine vollständige Aufteilung geliefert'),metric('Diensttage',fmt(active.length),'Tage mit erfasster Dienstzeit'),metric('Letzter Diensttag',active.length?day(active.at(-1).datum):'–','Im gewählten Zeitraum'));
  main.append(grid);
  if(!days.length){main.append(el('p','Für den zugeordneten Charakter liegen in diesem Zeitraum keine Tageswerte vor.','mut'));return;}
  const chartCard=card('Aktivität im Tagesverlauf','Dienstzeit pro Tag · DGL-Anteil in Gold, sofern geliefert.');
  const chart=el('div',undefined,'duty-day-chart'),max=Math.max(1,...days.map(p=>p.minuten));
  for(let date=from;date<=to;date=dateAdd(date,1)){
   const p=days.find(x=>x.datum===date),minutes=p?.minuten||0,classified=!!p&&p.classified===p.count;
   const item=el('div',undefined,'duty-chart-row'),track=el('div',undefined,'duty-chart-track'),fill=el('div',undefined,'duty-chart-fill');
   fill.style.width=(minutes/max*100)+'%';
   if(classified&&minutes){const part=el('div',undefined,'duty-chart-dgl');part.style.width=(Math.min(100,p.dgl/minutes*100))+'%';fill.append(part);}
   track.append(fill);item.append(el('span',day(date),'duty-chart-name'),track,el('strong',p?duration(minutes):'–','duty-chart-value'));
   item.title=day(date)+' · '+(p?duration(minutes):'Keine Tageswerte')+' · DGL: '+(classified?duration(p.dgl):'nicht geliefert');item.tabIndex=0;item.setAttribute('aria-label',item.title);chart.append(item);
  }
  chartCard.append(chart);
  const legend=el('div',undefined,'duty-legend');legend.append(el('span','Dienstzeit','duty-legend-total'),el('span','DGL-Anteil','duty-legend-dgl'));chartCard.append(legend);main.append(chartCard);
  main.append(el('p','Datenstand: '+stamp(data.meta?.stand)+(data.cache?' · Zwischenspeicher':''),'mut duty-updated'));
 }
 async function loadRecord(){
  const current=++seq,today=iso(new Date()),month=today.slice(0,8)+'01',prev=dateAdd(month,-1);
  const from=selected==='month'?month:selected==='last'?prev.slice(0,8)+'01':dateAdd(today,selected==='7'?-6:-29),to=selected==='last'?prev:today;
  const alive=()=>host.isConnected&&current===seq;
  for(const b of filters.querySelectorAll('[data-period]')){const active=b.dataset.period===selected;b.classList.toggle('duty-active',active);b.setAttribute('aria-pressed',String(active));}
  range.textContent=day(from)+' – '+day(to);
  main.replaceChildren(el('p','Aktivität wird geladen …','duty-loading'));
  try{
   const config=await api('config');if(!alive())return;
   if(!config?.bereit){main.replaceChildren(el('p','Die UCP-Schnittstelle für Dienstzeiten ist noch nicht eingerichtet.','mut'));return;}
   if(!directory||directoryDate!==today){
    const data=await recordPages('summary',{from:dateAdd(today,-91),to:today});if(!alive())return;directory=data.data;directoryDate=today;
   }
   const match=resolveRecord(person,personnel,directory);
   if(match.error){main.replaceChildren(el('p',match.error,'duty-note'));return;}
   const result=await recordPages('days',{from,to,citizenid:match.id});if(!alive())return;
   if(result.data.some(p=>String(p.citizenid)!==match.id||!/^\d{4}-\d{2}-\d{2}$/.test(p.datum)||p.datum<from||p.datum>to))throw Error('Die UCP-Daten stimmen nicht mit der ausgewählten Personalakte überein.');
   draw(result,from,to);
  }catch(e){if(alive())main.replaceChildren(el('p','Aktivität konnte nicht geladen werden: '+e.message,'duty-note duty-error'),btn('Erneut versuchen',()=>void loadRecord()));}
 }
 function start(){if(host.open&&!started){started=true;void loadRecord();}}
 host.addEventListener('toggle',start);start();
}

/* Special-duty reports: exact Berlin time window, read-only session aggregation. */
const EVENT_START='2026-12-19T12:00',EVENT_END='2026-12-20T12:00';
const berlinParts=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function berlinLocal(ms){const p=Object.fromEntries(berlinParts.formatToParts(new Date(ms)).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute+':'+p.second}
function localBerlinTime(value){
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value||''))throw Error('Bitte gültige Uhrzeiten eingeben.');
 const normalized=value.length===16?value+':00':value, naive=Date.parse(normalized+'Z');
 if(!Number.isFinite(naive))throw Error('Ungültiger Zeitpunkt.');
 const candidates=[1,2].map(offset=>naive-offset*3600000).filter(t=>berlinLocal(t)===normalized);
 if(candidates.length!==1)throw Error('Diese Uhrzeit ist wegen der Zeitumstellung ungültig oder doppeldeutig. Bitte eine eindeutige Uhrzeit wählen.');
 return candidates[0];
}
function eventStamp(value){
 const s=value?.iso??value;
 if(typeof s!=='string'||!s.trim())return NaN;
 if(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(s))return Date.parse(s);
 try{return localBerlinTime(s.trim().replace(' ','T').replace(/\.\d+$/,''));}catch{return NaN}
}
function eventDuration(ms){
 const s=Math.floor(Math.max(0,ms)/1000);
 return Math.floor(s/3600)+' h '+String(Math.floor(s/60)%60).padStart(2,'0')+' min'+(s%60?' '+String(s%60).padStart(2,'0')+' s':'');
}
function eventWindow(start,end,now=Date.now()){
 const from=localBerlinTime(start),to=localBerlinTime(end);
 if(to<=from)throw Error('Das Ende muss nach dem Beginn liegen.');
 if(to-from>7*86400000)throw Error('Bitte einen Sonderdienst von maximal sieben Tagen auswählen.');
 return {from,to,cutoff:Math.min(to,now),started:now>from,provisional:now<to,queryFrom:dateAdd(iso(new Date(from)),-1),queryTo:iso(new Date(Math.min(to,now)))};
}
function aggregateEvent(sessions,personnel,from,to){
 const people=new Map(),names=new Map(),directory=new Map(),numbers=new Map();
 for(const p of personnel||[]){
  const name=recordName([p.vorname,p.nachname].filter(Boolean).join(' ')),dn=String(p.personalnummer??'').trim();
  if(name){if(!directory.has(name))directory.set(name,[]);directory.get(name).push(p)}
  if(dn){numbers.set(dn,(numbers.get(dn)||0)+1)}
 }
 for(const s of sessions){
  const id=String(s?.citizenid??'').trim(),name=String(s?.name??'').trim(),key=recordName(name);
  if(id&&key){if(!names.has(key))names.set(key,new Set());names.get(key).add(id)}
  const start=eventStamp(s?.start);
  if(!Number.isFinite(start))throw Error('Ein Dienstvorgang enthält keine gültige Einstempelzeit. Keine vollständige Auswertung möglich.');
  if(start>=to)continue;
  const running=Boolean(s.laeuft)&&!s.ende;
  const sourceEnd=running?Math.min(to,Number.isFinite(s._reportStand)?s._reportStand:to):eventStamp(s.ende);
  if(!Number.isFinite(sourceEnd)||(!running&&sourceEnd<start))throw Error('Ein Dienstvorgang enthält keine gültige Ausstempelzeit. Keine vollständige Auswertung möglich.');
  const a=Math.max(start,from),b=Math.min(sourceEnd,to);
  if(b<=a)continue;
  if(!id)throw Error('Ein Dienstvorgang hat keine Charakter-ID. Keine vollständige Auswertung möglich.');
  if(!people.has(id))people.set(id,{id,name:name||id,names:new Set(),intervals:[],running:false});
  const p=people.get(id);if(key)p.names.add(key);p.intervals.push([a,b]);p.running ||=running;
 }
 const result=[];
 for(const p of people.values()){
  const intervals=[];
  for(const [a,b] of p.intervals.sort((x,y)=>x[0]-y[0]||x[1]-y[1])){
   const last=intervals.at(-1);if(last&&a<=last[1])last[1]=Math.max(last[1],b);else intervals.push([a,b]);
  }
  const key=p.names.size===1?[...p.names][0]:'',matches=directory.get(key)||[];
  const dn=matches.length===1?String(matches[0].personalnummer??'').trim():'';
  const assigned=!!(key&&names.get(key)?.size===1&&dn&&numbers.get(dn)===1);
  result.push({id:p.id,name:p.name,dn:assigned?dn:'',assignment:assigned?'Zugeordnet':!personnel?.length?'Personalstamm nicht verfügbar':'Manuell prüfen',intervals,ms:intervals.reduce((n,[a,b])=>n+b-a,0),running:p.running});
 }
 return result.sort((a,b)=>b.ms-a.ms||a.name.localeCompare(b.name,'de')||a.id.localeCompare(b.id));
}
async function eventPages(params,alive,progress,request=api,now=Date.now()){
 const rows=[];let last=1;rows.reportStand=now;
 for(let page=1;page<=last;page++){
  if(!alive())return null;
  progress(page,last);
  const r=await request('sessions',{...params,page});
  if(!alive())return null;
  if(!Array.isArray(r.data))throw Error('Unvollständige Dienstzeitdaten.');
  const count=Number(r.meta?.letzte_seite??1);
  if(!Number.isSafeInteger(count)||count<1||count>25)throw Error('Zu viele oder unvollständige Dienstzeitseiten. Bitte den Zeitraum verkürzen.');
  if(page===1)last=count;else if(count!==last)throw Error('Die Dienstzeitdaten haben sich während des Abrufs geändert. Bitte erneut auswerten.');
  const stand=eventStamp(r.meta?.stand);
  if(Number.isFinite(stand))rows.reportStand=Math.min(rows.reportStand,stand);
  for(const s of r.data)rows.push({...s,_reportStand:Number.isFinite(stand)?Math.min(stand,now):now});
 }
 return rows;
}
function eventCsv(rows,range){
 const safe=value=>{let s=String(value??'');if(/^[\s\u0000-\u001f]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 const time=ms=>berlinLocal(ms).replace('T',' ');
 const output=[['Dienstnummer','Name','Dienstzeit','Sekunden','Dienstblöcke','Zuordnung','Vorgang läuft noch','Beginn Sonderdienst (Berlin)','Ende Sonderdienst (Berlin)','Auswertung bis (Berlin)','Stand']];
 for(const p of rows)output.push([p.dn,p.name,eventDuration(p.ms),Math.floor(p.ms/1000),p.intervals.length,p.assignment,p.running?'Ja':'Nein',time(range.from),time(range.to),time(range.cutoff),range.provisional?'Vorläufig':'Abgeschlossen (API-Daten beim Abruf)']);
 return '\ufeff'+output.map(r=>r.map(safe).join(';')).join('\r\n');
}
function mountEvent(host,personnel,alive,state){
 const box=card('Sonderdienst auswerten','Dienstzeit exakt zwischen zwei Uhrzeiten zusammenrechnen · Zeitzone Europe/Berlin.');
 const fields=el('div',undefined,'duty-event-fields'),start=el('input'),end=el('input');
 start.type=end.type='datetime-local';start.value=state.start;end.value=state.end;start.step=end.step='60';
 field(fields,'Beginn',start);field(fields,'Ende',end);
 const run=btn('Auswertung erstellen',()=>void calculate(),'p');fields.append(run);
 const presets=el('div',undefined,'duty-presets duty-event-presets');
 function setDates(a,b){start.value=a;end.value=b;changed()}
 presets.append(btn('24h-Dienst · 19.–20.12.2026',()=>setDates(EVENT_START,EVENT_END)),btn('Letzte 24 Stunden',()=>{const t=Date.now();setDates(berlinLocal(t-86400000).slice(0,16),berlinLocal(t).slice(0,16))}));
 const note=el('p','','duty-note'),result=el('div',undefined,'duty-main');note.setAttribute('role','status');
 box.append(fields,presets,note);host.append(box,result);
 let job=0;
 function tell(s='',bad=false){note.textContent=s;note.className='duty-note '+(bad?'duty-error':'mut')}
 function changed(){job++;state.start=start.value;state.end=end.value;state.ran=false;run.disabled=false;result.replaceChildren();tell()}
 start.oninput=end.oninput=changed;
 function draw(rows,range,loadedAt){
  result.replaceChildren();
  const total=rows.reduce((n,p)=>n+p.ms,0),unassigned=rows.filter(p=>!p.dn).length;
  const grid=el('div',undefined,'duty-metrics');grid.append(metric('Teilnehmer',fmt(rows.length),'Mit Dienstzeit im Zeitraum'),metric('Gesamtdienstzeit',eventDuration(total),'Alle Teilnehmenden'),metric('Ø Dienstzeit',rows.length?eventDuration(total/rows.length):'–','Pro Teilnehmer'),metric('Zu prüfen',fmt(unassigned),'Dienstnummer nicht eindeutig'));result.append(grid);
  const tableBox=card('Teilnehmerliste',stamp(new Date(range.from).toISOString())+' – '+stamp(new Date(range.to).toISOString()));
  const tools=el('div',undefined,'duty-table-tools'),search=el('input'),sort=el('select'),info=el('span','','mut');
  search.type='search';search.placeholder='Name oder Dienstnummer suchen …';search.setAttribute('aria-label','Teilnehmer suchen');
  for(const [v,label] of [['time','Dienstzeit absteigend'],['dn','Dienstnummer'],['name','Name']]){const opt=el('option',label);opt.value=v;sort.append(opt)}sort.setAttribute('aria-label','Teilnehmer sortieren');
  const area=el('div'),action=el('div',undefined,'duty-table-tools');
  const csv=btn('CSV herunterladen',()=>{if(!alive())return;const blob=new Blob([eventCsv(rows,range)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='sonderdienst_'+state.start.slice(0,10)+'_'+state.end.slice(0,10)+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)});csv.disabled=!rows.length;
  const copy=btn('Liste kopieren',async()=>{if(!alive())return;try{const heading='Sonderdienst '+stamp(new Date(range.from).toISOString())+' – '+stamp(new Date(range.to).toISOString())+(range.provisional?' · VORLÄUFIG':'');await navigator.clipboard.writeText([heading,...rows.map(p=>(p.dn?'DN '+p.dn:'DN prüfen')+' · '+p.name+' · '+eventDuration(p.ms))].join('\n'));copy.textContent='Kopiert ✓'}catch{tell('Kopieren nicht möglich. Bitte den CSV-Export verwenden.',true)}});copy.disabled=!rows.length;
  action.append(csv,copy,el('small','Export enthält alle Teilnehmer, unabhängig von der Suche.','mut'));tools.append(search,sort,info);
  function renderRows(){area.replaceChildren();const q=norm(search.value),list=rows.filter(p=>norm(p.name+' '+p.dn+' '+p.assignment).includes(q));if(sort.value==='name')list.sort((a,b)=>a.name.localeCompare(b.name,'de'));else if(sort.value==='dn')list.sort((a,b)=>Number(!a.dn)-Number(!b.dn)||a.dn.localeCompare(b.dn,'de',{numeric:true})||a.name.localeCompare(b.name,'de'));
   info.textContent=list.length+' / '+rows.length;
   const t=table(['Dienstnummer','Name','Dienstzeit','Dienstblöcke']);for(const p of list){const name=el('div',undefined,'duty-event-name');name.append(el('strong',p.name));if(!p.dn)name.append(el('small',p.assignment+' · ID: '+p.id,'mut'));if(p.running)name.append(el('small','Laufende Einstempelung im Abruf','mut'));
    const times=el('details',undefined,'duty-event-details');times.append(el('summary',p.intervals.length+' '+(p.intervals.length===1?'Block':'Blöcke')+' ansehen'));for(const [a,b] of p.intervals)times.append(el('div',stamp(new Date(a).toISOString())+' – '+stamp(new Date(b).toISOString())+' · '+eventDuration(b-a),'mut'));
    row(t.body,[p.dn||'Prüfen',name,el('strong',eventDuration(p.ms)),times]);
   }area.append(t.wrap);if(!list.length)area.append(el('p',rows.length?'Keine passenden Teilnehmer.':'Keine Dienstzeit im gewählten Zeitraum erfasst.','mut'));
  }
  search.oninput=sort.onchange=renderRows;tableBox.append(action,tools,area,el('p','Dienstnummern stammen aus dem aktuellen Personalstamm; nicht eindeutig zuordenbare Namen bitte vor einer Sonderzahlung prüfen. Überlappende Einstempelungen werden nur einmal gezählt.','mut'),el('p','Abruf: '+stamp(new Date(loadedAt).toISOString())+' · UCP-Cache bis zu 2 Minuten.','mut duty-updated'));renderRows();result.append(tableBox);
 }
 async function calculate(){
  const current=++job,valid=()=>alive()&&current===job,now=Date.now();state.start=start.value;state.end=end.value;state.ran=true;result.replaceChildren();run.disabled=true;
  try{
   const range=eventWindow(state.start,state.end,now);
   if(!range.started){tell('Der Sonderdienst hat noch nicht begonnen. Die Teilnahme kann ab dem Beginn ausgewertet werden.');return}
   tell('Dienstvorgänge werden vollständig geladen …');
   const sessions=await eventPages({from:range.queryFrom,to:range.queryTo},valid,(page,last)=>tell('Dienstvorgänge werden geladen · Seite '+page+' von '+last+' …'),api,now);
   if(!sessions||!valid())return;
   if(sessions.reportStand<range.cutoff){range.cutoff=Math.max(range.from,sessions.reportStand);range.provisional=true;}
   const rows=aggregateEvent(sessions,personnel(),range.from,range.cutoff);
   draw(rows,range,now);tell(range.provisional?'Vorläufige Auswertung bis '+stamp(new Date(range.cutoff).toISOString())+'. Nach Dienstende bzw. nach Aktualisierung der API erneut auswerten.':'Auswertung abgeschlossen. Bitte unklare Dienstnummern vor der Auszahlung prüfen.');
  }catch(e){if(valid()){result.replaceChildren();tell(e.message,true)}}finally{if(valid())run.disabled=false}
 }
 if(state.ran)void calculate();
}

window.IDVDutyTimes={open,duration,dgl,aggregateDays,sortPeople,rangeDays,mountRecord,resolveRecord,eventWindow,aggregateEvent,eventPages,eventCsv,localBerlinTime,eventDuration};
})();
