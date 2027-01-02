(()=>{'use strict';
const e=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const button=(text,action)=>{const n=e('button',text);n.type='button';n.onclick=action;return n};
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const add=(s,n)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const date=s=>{const t=String(s||'');if(/^\d{4}-\d{2}-\d{2}/.test(t))return t.slice(0,10);const m=t.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);return m?m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0'):''};
const name=p=>[p.vorname,p.nachname].filter(Boolean).join(' ');
const normalized=s=>String(s||'').trim().replace(/\s+/g,' ').normalize('NFC').toLocaleLowerCase('de-DE');
const hours=n=>Math.floor(n/60)+' h '+String(Math.round(n%60)).padStart(2,'0')+' min';
const dn=x=>String(x??'').trim().replace(/^0+(?=\d)/,'');
const allowed=()=>typeof can==='function'&&can('pers')&&can('dienstzeiten');
const cached=new Map(),pending=new Map(),directories=new Map(),directoryPending=new Map();
const previousMonth=now=>add(now.slice(0,7)+'-01',-1).slice(0,7);
const monthLabel=new Intl.DateTimeFormat('de-DE',{month:'long',year:'numeric',timeZone:'UTC'});
function range(key,now=today()){
 const from=key+'-01',next=new Date(from+'T12:00:00Z');
 next.setUTCMonth(next.getUTCMonth()+1);
 return {from,to:key===now.slice(0,7)?now:add(next.toISOString().slice(0,10),-1)};
}
function fillMonths(select,now){
 const latest=now.slice(0,7);
 if(select.dataset.latest===latest)return;
 select.dataset.latest=latest;
 select.replaceChildren();
 for(let year=Number(latest.slice(0,4));year>=2013;year--){
  const group=e('optgroup');group.label=String(year);
  for(let m=year===Number(latest.slice(0,4))?Number(latest.slice(5)):12;m>=1;m--){
   const key=year+'-'+String(m).padStart(2,'0');
   const option=e('option',monthLabel.format(new Date(key+'-01T12:00:00Z')));
   option.value=key;group.append(option);
  }
  select.append(group);
 }
}
async function json(url){for(let attempt=0;;attempt++){const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});const j=await r.json();if(r.ok)return j;if(r.status===503&&String(j.error||'').includes('gerade abgerufen')&&attempt<4){await new Promise(resolve=>setTimeout(resolve,900+attempt*500));continue}throw Error(j.error||'HTTP '+r.status)}}
async function summaries(from,to){const rows=[];for(let page=1;page<=25;page++){const r=await json('/api/dienstzeiten/summary?'+new URLSearchParams({from,to,page}));if(!Array.isArray(r.data))throw Error('Ungültige Dienstzeitdaten');rows.push(...r.data);const last=Math.max(1,Number(r.meta?.letzte_seite??1));if(!Number.isSafeInteger(last)||last>25)throw Error('Unvollständige Dienstzeitdaten');if(page>=last)return rows}throw Error('Unvollständige Dienstzeitdaten')}
function classify(personnel,directory,month,period){
 const eligible=personnel.filter(p=>p.status!=='Gekündigt'&&p.vorname&&p.nachname&&(!date(p.eintrittsdatum)||date(p.eintrittsdatum)<=period.to));
 const uniqueNames=new Map();for(const p of personnel){const key=normalized(name(p));uniqueNames.set(key,(uniqueNames.get(key)||0)+1)}
 return eligible.map(p=>{const key=normalized(name(p)),ids=new Set(directory.filter(r=>normalized(r.name)===key&&r.citizenid).map(r=>String(r.citizenid)));
  if(uniqueNames.get(key)!==1||ids.size!==1)return {p,state:'unknown',reason:ids.size>1||uniqueNames.get(key)!==1?'Name nicht eindeutig':'Kein UCP-Charakter eindeutig auffindbar'};
  const id=[...ids][0],matches=month.filter(r=>String(r.citizenid)===id);
  if(matches.length>1||matches.some(r=>!Number.isFinite(Number(r.minuten))||Number(r.minuten)<0))return {p,state:'unknown',reason:'Dienstzeitsumme nicht eindeutig'};
  const minutes=matches.length?Number(matches[0].minuten):0;return {p,id,minutes,state:minutes<720?'flag':'ok',newEntry:date(p.eintrittsdatum)>period.from};
 });
}
async function directoryFor(account,force){const key=account+'|'+today();const hit=directories.get(key);if(!force&&hit&&Date.now()-hit.at<120000)return hit.rows;if(directoryPending.has(key))return directoryPending.get(key);
 const job=summaries(add(today(),-91),today()).then(rows=>{directories.set(key,{at:Date.now(),rows});return rows});directoryPending.set(key,job);try{return await job}finally{directoryPending.delete(key)}
}
async function collect(period,force=false){if(!allowed())throw Error('Keine Berechtigung');const account=ME.id,key=account+'|'+period.from+'|'+period.to;
 // Cache UCP data only. Reapply the current personnel records on every visit.
 const result=({directory,month})=>({period,rows:classify(D.personal||[],[...directory,...month],month,period),
  recent:new Set(directory.filter(r=>Number(r.minuten)>0).map(r=>String(r.citizenid)))});
 const hit=cached.get(key);if(!force&&hit&&Date.now()-hit.at<120000)return result(hit.value);if(pending.has(key))return pending.get(key);
 const job=(async()=>{const config=await json('/api/dienstzeiten/config');if(!config.bereit)throw Error('Dienstzeiten-Schnittstelle nicht eingerichtet');const month=await summaries(period.from,period.to);const directory=await directoryFor(account,force);if(ME?.id!==account||!allowed())throw Error('Sitzung geändert');const value={directory,month};cached.set(key,{at:Date.now(),value});return result(value)})();
 pending.set(key,job);try{return await job}finally{pending.delete(key)}
}
function absencesFor(person,absences,from,to){return absences.filter(a=>dn(a.dienstnummer)===dn(person.personalnummer)&&date(a.von)&&date(a.bis)&&date(a.von)<=to&&date(a.bis)>=from&&(!date(person.eintrittsdatum)||date(a.bis)>=date(person.eintrittsdatum)))}
const shortDate=day=>day.slice(8,10)+'.'+day.slice(5,7)+'.';
// The last duty day is independent of the month being reviewed.
const dayCache=new Map(),dayPending=new Map();
async function dutyDays(params,account){
 const key=account+'|'+new URLSearchParams(params);
 const hit=dayCache.get(key);
 if(hit&&Date.now()-hit.at<120000)return hit.days;
 if(dayPending.has(key))return dayPending.get(key);
 const request=(async()=>{
  const days=new Map();
  let pages=1;
  for(let page=1;page<=pages;page++){
   if(ME?.id!==account||!allowed())throw Error('Sitzung geändert');
   const r=await json('/api/dienstzeiten/days?'+new URLSearchParams({...params,page}));
   const last=Math.max(1,Number(r.meta?.letzte_seite??1));
   if(!Array.isArray(r.data)||!Number.isSafeInteger(last)||last>25||(page>1&&last!==pages)||
      (last>1&&!r.data.length)||(r.meta?.letzte_seite==null&&r.data.length>=50))throw Error('Unvollständige Tageswerte');
   pages=last;
   for(const row of r.data){
    const d=date(row.datum),id=String(row.citizenid||'');
    if(!id||!(Number(row.minuten)>0)||!Number.isFinite(Number(row.minuten))||d<params.from||d>params.to)continue;
    if(d>(days.get(id)||''))days.set(id,d);
   }
  }
  for(const [k,v] of dayCache)if(Date.now()-v.at>=120000)dayCache.delete(k);
  dayCache.set(key,{at:Date.now(),days});
  return days;
 })();
 dayPending.set(key,request);
 try{return await request}finally{dayPending.delete(key)}
}
function personnelChips(p,lastDay){
 const type=typeof personalArt==='function'?personalArt(p.personalnummer):p.beschaeftigungsart;
 const group=e('div',null,'activity-profile');
 const current=e('span',lastDay,'activity-profile-chip profile-inactive');
 current.title='Letzter erfasster Diensttag in den vergangenen 92 Tagen, unabhängig vom Prüfmonat';
 const job=e('span',type||'Beschäftigungsart offen','activity-profile-chip profile-'+(type==='Nebenberuf'?'secondary':'primary'));
 group.append(current,job);
 return group;
}
function activityHints(p,period,absences,changes){
 const entry=date(p.eintrittsdatum),start=entry>period.from?entry:period.from,end=period.to;
 const hints=[];
 if(start>end)return hints;
 if(entry&&entry>=period.from){
  const days=1+(Date.parse(end)-Date.parse(entry))/86400000;
  hints.push('Eintritt '+shortDate(entry)+' · '+days+(days===1?' Kalendertag':' Kalendertage'));
 }
 const span=(a,b)=>a===b?shortDate(a):shortDate(a)+'–'+shortDate(b);
 const earlier=(a,b)=>a<b?a:b,later=(a,b)=>a>b?a:b;
 const approved=absencesFor(p,absences||[],start,end).filter(a=>a.status==='angenommen');
 if(approved.length){
  const covered=new Set();
  for(const a of approved){
   for(let d=later(start,date(a.von));d<=earlier(end,date(a.bis));d=add(d,1))covered.add(d);
  }
  if(covered.size)hints.push('Genehmigt abgemeldet · '+covered.size+(covered.size===1?' Tag':' Tage'));
 }
 const a=date(p.urlaub_von),b=date(p.urlaub_bis);
 if(a&&b&&a<=b&&a<=end&&b>=start)hints.push('Urlaub '+span(later(a,start),earlier(b,end)));
 const statuses=['Suspendiert','Inaktiv','Abgemeldet'];
 const events=changes.filter(c=>Number(c.nr)===Number(p.personalnummer)&&(!entry||c.tag>=entry));

 for(const [i,c] of events.entries()){
  // A recorded exit with no known start only proves the transition itself.
  if(c.tag>=start&&c.tag<=end&&statuses.includes(c.vorher)&&events[i-1]?.nachher!==c.vorher){
   hints.push(c.vorher+' · Statuswechsel am '+shortDate(c.tag));

  }
  if(!statuses.includes(c.nachher)||c.tag>end)continue;
  const next=events[i+1],consistent=(next?next.vorher:p.status)===c.nachher;
  const until=consistent?(next?.tag||end):c.tag;
  if(until<start)continue;
  if(c.nachher!=='Abgemeldet'||!approved.length)hints.push(c.nachher+' · '+span(later(c.tag,start),earlier(until,end)));

 }

 return [...new Set(hints)];
}
async function badges(host){if(!allowed()||!host)return;const user=ME.id;try{const data=await collect(range(previousMonth(today())));if(!host.isConnected||tab!=='pers'||ME?.id!==user)return;const by=new Map(data.rows.map(x=>[Number(x.p.personalnummer),x]));for(const row of host.querySelectorAll('.pers-row')){const b=row.querySelector('[data-show-person]'),x=by.get(Number(b?.dataset.showPerson));if(!b||!x||x.state==='ok')continue;b.parentElement.querySelector('.activity-badge')?.remove();const badge=e('span',x.state==='flag'?'Auffällig · '+hours(x.minutes):'Aktivität ungeklärt','activity-badge tag '+(x.state==='flag'?'bad':'warn'));badge.title=x.state==='flag'?'Abgeschlossener Monat: '+data.period.from.slice(0,7)+' · Mindestvorgabe 12 h':x.reason;b.after(badge)}}catch{}}
function open(host){
 const root=e('section',null,'activity-board');host.replaceChildren(root);const head=e('header',null,'activity-board-head'),heading=e('div'),controls=e('div',null,'activity-period-controls');heading.append(e('h1','Aktivitätskontrolle'),e('p','Monatliches Dienstzeitsoll · 12 Stunden','mut'));head.append(heading,controls);const main=e('div',null,'activity-board-main');root.append(head,main);
 let selectedMonth=previousMonth(today()),seq=0,filter='flag',query='',sort='low',bucket=null;
 const picker=e('select',null,'activity-month-picker');
 picker.setAttribute('aria-label','Prüfmonat auswählen');
 function choose(key){selectedMonth=key;bucket=null;return load()}
 picker.onchange=()=>choose(picker.value);
 const last=button('Letzter Monat',()=>choose(previousMonth(today())));
 const thisMonth=button('Laufender Monat',()=>choose(today().slice(0,7)));
 const refresh=button('↻ Aktualisieren',()=>load(true));
 controls.append(picker,last,thisMonth,refresh);
 function skeleton(){const wrap=e('div',null,'activity-skeleton');for(let i=0;i<3;i++)wrap.append(e('div'));main.replaceChildren(e('p','Dienstzeiten werden abgeglichen …','mut'),wrap)}
 async function load(force=false){const token=++seq;const active=()=>root.isConnected&&token===seq&&allowed();
 const now=today(),current=selectedMonth===now.slice(0,7),previous=selectedMonth===previousMonth(now);
 fillMonths(picker,now);picker.value=selectedMonth;
 for(const [b,on] of [[last,previous],[thisMonth,current]]){
  b.classList.toggle('duty-active',on);b.setAttribute('aria-pressed',String(on));
 }
 refresh.disabled=true;skeleton();
 try{
 const historyJob=can('persverlauf')||can('log')?json('/api/personal/aktivitaetsstatus')
  .then(r=>Array.isArray(r.events)?r.events:null).catch(()=>null):Promise.resolve(null);
 const absJob=can('abm')?json('/api/abmeldungen').then(r=>Array.isArray(r.abmeldungen)?{abs:r.abmeldungen,error:''}:{abs:null,error:'Ungültige Abmeldungsdaten'}).catch(err=>({abs:null,error:err.message})):Promise.resolve({abs:null,error:'Kein Abmeldungsrecht'});const data=await collect(range(selectedMonth,now),force);if(!active())return;
 const history=await historyJob;if(!active())return;
 const account=ME.id;
 const {period,rows}=data,flags=rows.filter(x=>x.state==='flag'),unknown=rows.filter(x=>x.state==='unknown'),ok=rows.filter(x=>x.state==='ok'),known=rows.length-unknown.length,total=rows.length;
 const formatMonth=monthLabel.format(new Date(period.from+'T12:00:00Z'));const info=e('div',null,'activity-period-status');info.append(e('strong',formatMonth),e('span',current?'Laufender Monat · vorläufig':'Abgeschlossener Monat','activity-period-chip '+(current?'is-running':'')),e('span',total+' Beschäftigte','mut'));if(!current&&!previous)info.append(e('span','Grundlage ist der heutige Personalbestand ohne spätere Eintritte.','mut'));main.replaceChildren(info);
 const overview=e('div',null,'activity-overview'),chart=e('section',null,'activity-compliance'),distribution=e('section',null,'activity-distribution');overview.append(chart,distribution);main.append(overview);
 chart.append(e('h2','Soll-Erfüllung'));const ringRow=e('div',null,'activity-ring-row'),ring=e('div',null,'activity-ring'),center=e('div',null,'activity-ring-center');const green=total?ok.length/total*100:0,red=total?flags.length/total*100:0;ring.style.background=total?'conic-gradient(var(--activity-green) 0% '+green+'%, var(--activity-red) '+green+'% '+(green+red)+'%,var(--activity-amber) '+(green+red)+'% 100%)':'var(--activity-track)';center.append(e('strong',known?Math.round(ok.length/known*100)+' %':'–'),e('span','der zugeordneten','mut'));ring.append(center);ring.setAttribute('role','img');ring.setAttribute('aria-label',ok.length+' Soll erreicht, '+flags.length+' unter Soll, '+unknown.length+' ungeklärt');const legend=e('div',null,'activity-legend');for(const [id,label,rows,color] of [['ok','Soll erreicht',ok,'green'],['flag',current?'Vorläufig unter Soll':'Unter Soll',flags,'red'],['unknown','Zuordnung prüfen',unknown,'amber']]){const link=button('',()=>{filter=id;bucket=null;drawRows()});link.className='activity-legend-item';link.append(e('span',null,'activity-dot '+color),e('span',label),e('strong',String(rows.length)));legend.append(link)}ringRow.append(ring,legend);chart.append(ringRow);
 distribution.append(e('h2','Dienststunden im Prüfmonat'),e('p','Verteilung der eindeutig zugeordneten Kollegen','mut'));const buckets=[{label:'Unter 3 h',min:0,max:180},{label:'3–6 h',min:180,max:360},{label:'6–12 h',min:360,max:720},{label:'12 h und mehr',min:720,max:Infinity}].map((b,i)=>({...b,i,n:rows.filter(r=>r.state!=='unknown'&&r.minutes>=b.min&&r.minutes<b.max).length}));const bars=e('div',null,'activity-buckets'),max=Math.max(1,...buckets.map(b=>b.n));for(const b of buckets){const bar=button('',()=>{bucket=bucket===b.i?null:b.i;filter='all';drawRows()});bar.className='activity-bucket';bar.title=b.label+': '+b.n+' Kollegen';bar.append(e('strong',String(b.n)));const track=e('div',null,'activity-col-track'),fill=e('div',null,'activity-col-fill '+(b.i===3?'green':b.i===2?'amber':'red'));fill.style.height=(b.n/max*100)+'%';track.append(fill);bar.append(track,e('span',b.label));bars.append(bar)}distribution.append(bars);
 const list=e('section',null,'activity-roster'),title=e('div',null,'activity-roster-head'),titleCopy=e('div');titleCopy.append(e('h2','Personalübersicht'),e('p','Dienstzeit, Soll-Abweichung und Abmeldungen auf einen Blick.','mut'));const tools=e('div',null,'activity-table-tools');const search=e('input');search.type='search';search.placeholder='Name oder Dienstnummer …';search.value=query;search.setAttribute('aria-label','Personal suchen');const sorting=e('select');sorting.setAttribute('aria-label','Sortierung');for(const [id,label] of [['low','Wenigste Stunden'],['high','Meiste Stunden'],['name','Name A–Z']]){const op=e('option',label);op.value=id;sorting.append(op)}sorting.value=sort;tools.append(search,sorting);title.append(titleCopy,tools);const tabs=e('div',null,'activity-filters'),count=e('span','','mut');const tabButtons=[];for(const [id,label,n] of [['flag',current?'Unter Soll (vorläufig)':'Unter Soll',flags.length],['all','Alle',total],['ok','Soll erreicht',ok.length],['unknown','Ungeklärt',unknown.length]]){const b=button(label+' · '+n,()=>{filter=id;bucket=null;drawRows()});b.dataset.filter=id;tabButtons.push(b);tabs.append(b)}tabs.append(count);const tableWrap=e('div',null,'activity-table-wrap'),table=e('table',null,'activity-table'),thead=e('thead'),tr=e('tr');for(const label of ['Kollege','Dienststunden / 12 h','Abweichung','Abmeldung',''])tr.append(e('th',label));thead.append(tr);const tbody=e('tbody');table.append(thead,tbody);tableWrap.append(table);list.append(title,tabs,tableWrap);main.append(list);
 if(!history)info.append(e('span','Statusverlauf nicht verfügbar','mut'));
 let absences=null,absError='';let absReady=false;const openRows=new Set();const absenceFrom=new Date(period.from+'T12:00:00Z');absenceFrom.setUTCMonth(absenceFrom.getUTCMonth()-2);const from=absenceFrom.toISOString().slice(0,10);
 function detailsCell(p,detail){detail.replaceChildren();if(!absReady){detail.append(e('p','Abmeldungen werden geladen …','mut'));return}if(!absences){detail.append(e('p','Nicht geprüft: '+absError,'mut'));return}const result=absencesFor(p,absences,from,period.to);if(!result.length){detail.append(e('p','Keine passenden Abmeldungen im Prüfmonat und den zwei vorherigen Monaten.','mut'));return}for(const a of result){const item=e('div',null,'activity-absence-detail');item.append(e('span',String(a.status||'unbekannt'),'tag '+(a.status==='angenommen'?'ok':a.status==='abgelehnt'?'bad':'warn')),e('strong',(a.von||'–')+' – '+(a.bis||'–')),e('span',(a.begruendung||'Keine Begründung')+(a.erstelltVon?' · '+a.erstelltVon:''),'mut'));detail.append(item)}}
 const lastSeen=new Map(),chips=new Map();
 if(force)dayCache.clear();
 for(const x of rows)if(x.id&&!data.recent.has(x.id))lastSeen.set(x.id,'');
 let busy=false;
 function updateChip(x,day){
  lastSeen.set(x.id,day);
  const chip=chips.get(x.id);
  if(!chip)return;
  chip.textContent=day===null?'Dienstzeit nicht abrufbar':day?'Zuletzt gesehen · '+day.split('-').reverse().join('.'):'Kein Dienst in 92 Tagen';
  chip.classList.toggle('profile-active',!!day);
 }
 async function loadSeen(){
  if(busy)return;
  busy=true;
  const valid=()=>active()&&ME?.id===account;
  try{
   while(valid()){
    const missing=rows.filter(x=>x.id&&chips.has(x.id)&&!lastSeen.has(x.id));
    if(!missing.length)break;
    // Read recent days in batches. For a few laggards, skip unrelated pages.
    const single=missing.length<=4;
    const batch=single?missing.slice(0,1):missing;
    try{
     let pendingRows=batch;
     for(const [first,lastDay] of (single?[[0,91]]:[[0,6],[7,20],[21,41],[42,62],[63,83],[84,91]])){
      if(!pendingRows.length||!valid())break;
      if(!single&&first&&pendingRows.length<=4&&pendingRows.some(x=>chips.has(x.id)))break;
      const days=await dutyDays({from:add(now,-lastDay),to:add(now,-first),...(single?{citizenid:batch[0].id}:{})},account);
      if(!valid())return;
      pendingRows=pendingRows.filter(x=>{
       const d=days.get(x.id);
       if(d&&d>=date(x.p.eintrittsdatum)){updateChip(x,d);return false}
       if(lastDay===91||date(x.p.eintrittsdatum)>add(now,-lastDay)){updateChip(x,'');return false}
       return true;
      });
     }
    }catch{
     if(valid())for(const x of missing)if(!lastSeen.has(x.id))updateChip(x,null);
     return;
    }
   }
  }finally{busy=false}
 }
 function drawRows(){if(!active())return;chips.clear();for(const b of tabButtons){const selected=b.dataset.filter===filter;b.classList.toggle('duty-active',selected);b.setAttribute('aria-pressed',String(selected))}for(const [i,b] of [...bars.children].entries()){b.classList.toggle('active',bucket===i);b.setAttribute('aria-pressed',String(bucket===i))}const q=normalized(query);let visible=rows.filter(x=>(filter==='all'||x.state===filter)&&(!q||normalized(name(x.p)+' '+x.p.personalnummer+' '+(x.p.dienstgrad||'')).includes(q))&&(bucket===null||(x.state!=='unknown'&&x.minutes>=buckets[bucket].min&&x.minutes<buckets[bucket].max)));visible.sort((a,b)=>sort==='name'?name(a.p).localeCompare(name(b.p),'de'):(a.state==='unknown')-(b.state==='unknown')||(sort==='high'?(b.minutes??0)-(a.minutes??0):(a.minutes??0)-(b.minutes??0)));count.textContent=visible.length+' von '+rows.length;tbody.replaceChildren();
 for(const x of visible){const p=x.p,id=String(p.personalnummer),row=e('tr'),person=e('td'),link=button(name(p),()=>personalAnzeigen(Number(p.personalnummer)));link.className='activity-person-link';person.append(e('span','DN '+id,'activity-dn'),link);
 if(p.dienstgrad)person.append(e('small',p.dienstgrad,'mut'));
 const profile=personnelChips(p,x.id?'Letzter Dienst …':'Zuordnung unklar');
 person.append(profile);
 if(x.id){chips.set(x.id,profile.children[0]);if(lastSeen.has(x.id))updateChip(x,lastSeen.get(x.id))}
 const hints=activityHints(p,period,absences,history||[]);
 if(hints.length){
  const tags=e('div',null,'activity-context');
  for(const hint of hints)tags.append(e('span',hint,'activity-pill amber'));
  person.append(tags);
 }
 const time=e('td'),deviation=e('td'),absence=e('td'),extra=e('td');if(x.state==='unknown'){time.append(e('span','Nicht zugeordnet','mut'));deviation.append(e('span','Prüfen','activity-pill amber'))}else{const bar=e('div',null,'activity-hours-track'),fill=e('div',null,'activity-hours-fill '+(x.state==='ok'?'green':'red'));fill.style.width=Math.min(100,x.minutes/720*100)+'%';bar.append(fill);bar.title=hours(x.minutes)+' von 12 h';time.append(e('strong',hours(x.minutes)),bar);deviation.append(e('span',x.state==='ok'?'Erreicht':'− '+hours(720-x.minutes),'activity-pill '+(x.state==='ok'?'green':'red')))}
 let summary='Wird geladen …',style='mut';if(absReady&&!absences)summary='Nicht geprüft';else if(absReady){const all=absencesFor(p,absences,from,period.to);const accepted=all.filter(a=>a.status==='angenommen').length;summary=all.length?all.length+' · '+accepted+' genehmigt':'Keine';style=accepted?'activity-absence-ok':'mut'}absence.append(e('span',summary,style));const detailRow=e('tr',null,'activity-detail-row'),detailTd=e('td');detailTd.colSpan=5;const detail=e('div',null,'activity-detail-content');detailTd.append(detail);detailRow.append(detailTd);detailRow.hidden=!openRows.has(id);const toggle=button(detailRow.hidden?'Details ›':'Details ▾',()=>{if(openRows.has(id))openRows.delete(id);else openRows.add(id);detailRow.hidden=!openRows.has(id);toggle.textContent=detailRow.hidden?'Details ›':'Details ▾';toggle.setAttribute('aria-expanded',String(!detailRow.hidden));if(!detailRow.hidden){detailsCell(p,detail);if(x.state==='unknown')detail.prepend(e('p',x.reason,'mut'))}});toggle.className='activity-expand';toggle.setAttribute('aria-expanded',String(!detailRow.hidden));extra.append(toggle);row.append(person,time,deviation,absence,extra);tbody.append(row,detailRow);if(!detailRow.hidden)detailsCell(p,detail);if(x.state==='unknown'&&!detailRow.hidden)detail.prepend(e('p',x.reason,'mut'))}
 void loadSeen();
 if(!visible.length){const row=e('tr'),cell=e('td','Keine Kollegen in dieser Auswahl.','mut');cell.colSpan=5;row.append(cell);tbody.append(row)}}
 search.oninput=()=>{query=search.value;drawRows()};sorting.onchange=()=>{sort=sorting.value;drawRows()};drawRows();void absJob.then(({abs,error})=>{if(!active())return;absReady=true;absences=abs;absError=error;drawRows()});
 main.append(e('p','Prüfhinweis, keine automatische Sanktion: Abmeldungen werden anhand von Dienstnummer und Zeitraum zugeordnet. Gelbe Hinweise beziehen sich auf den Prüfmonat. Kalendertage zählen ab Eintritt einschließlich des Eintrittstags. Statuszeiten beruhen auf dokumentierten Änderungen. Das Soll bleibt unverändert.','activity-footnote mut'))
 }catch(err){if(active())main.replaceChildren(e('p','Aktivitätskontrolle konnte nicht geladen werden: '+err.message,'duty-note duty-error'),button('Erneut versuchen',()=>void load(true)))}finally{if(active())refresh.disabled=false}}
 void load()
}
window.IDVActivityControl={open,badges,classify,absencesFor};
})();