(()=>{'use strict';
const date=d=>new Date(d+'T00:00:00Z');
const iso=d=>d.toISOString().slice(0,10);
const add=(d,n)=>iso(new Date(+date(d)+86400000*n));
const monday=d=>add(d,-((date(d).getUTCDay()+6)%7));
const month=(d,n=0)=>iso(new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7)-1+n,1)));
const de=d=>d.split('-').reverse().join('.');
const time=n=>n==null?'–':Math.floor(Math.round(n)/60).toLocaleString('de-DE')+' h '+String(Math.round(n)%60).padStart(2,'0')+' min';
const total=(list,field)=>list.reduce((v,p)=>v+p[field],0);
const periods=[
 ['week','Diese Woche'],['month','Dieser Monat'],['last','Vormonat'],['weeks','12 Wochen'],
 ['half','6 Monate'],['year','12 Monate'],['all','Allzeit']
];
// Aligned calendar quarters fit the 92-day UCP limit. Never stop at an empty quarter.
function ranges(mode,now){
 const start={week:monday(now),month:month(now),last:month(now,-1),weeks:add(monday(now),-77),
  half:month(now,-5),year:month(now,-11),all:'2013-01-01'}[mode];
 const end=mode==='last'?add(month(now),-1):now;
 const unit=mode==='week'?'day':['month','last','weeks'].includes(mode)?'week':mode==='all'?'quarter':'month';
 const out=[];
 for(let from=start;from<=end;){
  const next=unit==='day'?add(from,1):unit==='week'?add(monday(from),7):month(from,unit==='quarter'?3:1);
  out.push({from,to:next>end?end:add(next,-1),unit});from=next;
 }
 return out;
}
function combine(rows){
 const map=new Map();
 for(const r of rows){
  if(r.minuten==null||!Number.isFinite(+r.minuten)||+r.minuten<0)throw Error('Ungültiger Dienstzeitwert.');
  if(!+r.minuten)continue;
  const id=String(r.citizenid??'').trim();
  if(!id)throw Error('Einer Dienstzeit fehlt die Charakter-ID.');
  const p=map.get(id)||{id,name:id,minutes:0,days:0,dgl:0};
  p.name=r.name||p.name;p.minutes+=+r.minuten;
  p.days=p.days!=null&&r.tage!=null&&Number.isFinite(+r.tage)?p.days+(+r.tage):null;
  const cats=Array.isArray(r.kategorien)?r.kategorien:[];
  p.dgl=p.dgl!=null&&cats.length?p.dgl+cats.filter(c=>c.key==='dgl').reduce((n,c)=>n+Number(c.minuten||0),0):null;
  map.set(id,p);
 }
 return [...map.values()].sort((a,b)=>b.minutes-a.minutes||a.name.localeCompare(b.name,'de'));
}
function summary(bins){
 const people=combine(bins.flatMap(b=>b.rows)),minutes=total(people,'minutes'),count=people.length;
 const from=bins[0].from,to=bins.at(-1).to;
 const weeks=1+(date(monday(to))-date(monday(from)))/604800000;
 const months=1+12*(+to.slice(0,4)- +from.slice(0,4))+(+to.slice(5,7)- +from.slice(5,7));
 const median=count?(people[Math.floor(count/2)].minutes+people[Math.floor((count-1)/2)].minutes)/2:0;
 const days=people.every(p=>p.days!=null)?total(people,'days'):null;
 return {people,minutes,count,weeks,months,median,days,from,to};
}
async function pages(range,read){
 const rows=[];let last=1;
 for(let page=1;page<=last;page++){
  const result=await read({from:range.from,to:range.to,page});
  const count=Number(result.meta?.letzte_seite??1);
  if(!Array.isArray(result.data)||!Number.isSafeInteger(count)||count<0||count>25||
    (page>1&&(count!==last||!result.data.length))||(!count&&result.data.length)||
    (count>1&&!result.data.length)||(!result.meta?.letzte_seite&&result.data.length>=200))
    throw Error('Unvollständige Dienstzeitdaten. Bitte erneut laden.');
  last=count;rows.push(...result.data);
 }
 return rows;
}
if(typeof window==='undefined'){module.exports={ranges,summary,combine,pages};return;}
const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e};
const btn=(txt,fn)=>{const b=el('button',txt);b.type='button';b.onclick=fn;return b};
const block=cls=>el('div',null,cls);
function label(b){
 if(b.unit==='quarter')return 'Q'+(1+Math.floor((+b.from.slice(5,7)-1)/3))+' '+b.from.slice(0,4);
 if(b.unit==='month')return date(b.from).toLocaleDateString('de-DE',{month:'short',year:'2-digit',timeZone:'UTC'});
 return de(b.from).slice(0,6);
}
function dashboard(host,bins){
 const s=summary(bins),period=de(s.from)+' – '+de(s.to);
 host.replaceChildren(el('p',period+' · '+s.count+' aktive Beamte','mut'));
 if(!s.count){host.append(el('p','Keine Dienstzeiten in diesem Zeitraum erfasst.'));return;}
 const metrics=block('ds-metrics');
 const metric=(title,value,note)=>{
  const box=block();box.append(el('small',title),el('strong',time(value)),el('small',note));metrics.append(box);
 };
 metric('Gesamtdienstzeit',s.minutes,s.days==null?'Alle aktiven Beamten':s.days+' Diensttage zusammen');
 metric('Ø pro Kopf',s.minutes/s.count,'Median · '+time(s.median));
 metric('Ø pro Woche',s.minutes/s.weeks,'Pro Kopf · '+time(s.minutes/s.weeks/s.count));
 metric('Ø pro Monat',s.minutes/s.months,'Pro Kopf · '+time(s.minutes/s.months/s.count));
 const info=el('details');info.append(el('summary','Wie wird gerechnet?'),el('p','Aktiv zählt jede Charakter-ID mit Dienstzeit im Zeitraum genau einmal. Auch ehemalige Beamte mit erfassten Zeiten zählen mit. Die Gesamtzeit wird durch '+s.weeks+' berührte Kalenderwochen (Mo–So) bzw. '+s.months+' Kalendermonate geteilt. Angefangene Zeiträume zählen mit. Pro Kopf wird durch alle '+s.count+' Aktiven des gesamten Zeitraums geteilt. Diensttage zählen je Person. Der Median ist der mittlere Wert der Rangliste.'));
 host.append(metrics,info);
 const grid=block('ds-grid'),ranking=block('ds-panel'),side=block('ds-side'),trend=block('ds-panel'),insights=block('ds-panel');
 grid.append(ranking,side);side.append(trend,insights);host.append(grid);
 const points=bins.map(b=>({...b,people:combine(b.rows)}));
 let selected=null,kind='minutes';
 function chart(){
  trend.replaceChildren();
  const head=block('ds-row'),select=el('select');select.setAttribute('aria-label','Diagrammwert');
  for(const [v,t] of [['minutes','Dienstzeit'],['count','Aktive Beamte'],['mean','Ø pro aktivem Kopf']])select.add(new Option(t,v));
  select.value=kind;select.onchange=()=>{kind=select.value;chart()};
  head.append(el('h3',selected?selected.name:'Zeitverlauf'),selected?btn('Alle Beamten',()=>{selected=null;chart();list()}):select);
  const values=points.map(b=>{
   const sum=total(b.people,'minutes');
   return selected?b.people.find(p=>p.id===selected.id)?.minutes||0:kind==='count'?b.people.length:kind==='mean'?sum/(b.people.length||1):sum;
  });
  const peak=Math.max(...values),bars=block('ds-bars'),hint=el('p','','ds-hint');
  const describe=i=>de(points[i].from)+' – '+de(points[i].to)+' · '+(!selected&&kind==='count'?values[i]+' Aktive':time(values[i]));
  const show=i=>{hint.textContent=describe(i);for(const [j,b] of [...bars.children].entries())b.setAttribute('aria-pressed',String(i===j))};
  values.forEach((v,i)=>{
   const b=btn('',()=>show(i)),bar=el('i');bar.style.height=(100*v/(peak||1))+'%';
   b.setAttribute('aria-label',describe(i));b.onmouseenter=b.onfocus=()=>show(i);
   b.append(bar,el('small',label(points[i])));bars.append(b);
  });
  const best=values.indexOf(peak);show(best);
  trend.append(head,hint,bars,el('small','Spitzenwert · '+describe(best)));
  bars.scrollLeft=bars.scrollWidth;
 }
 const input=el('input');input.type='search';input.placeholder='Beamten suchen …';input.setAttribute('aria-label','Rangliste durchsuchen');
 const rows=block('ds-list'),title=block('ds-row');
 title.append(el('h3','Aktivste Beamte'),el('small',s.count+' Plätze'));
 ranking.append(title,input,rows);
 let limit=10;
 function list(){
  rows.replaceChildren();let matches=0,rank=0;
  s.people.forEach((p,i)=>{
   if(!i||s.people[i-1].minutes!==p.minutes)rank=i+1;
   if(!String(p.name).toLowerCase().includes(input.value.trim().toLowerCase())||++matches>limit)return;
   const b=btn('',()=>{selected=selected===p?null:p;chart();list();trend.scrollIntoView({block:'nearest'})});
   b.setAttribute('aria-pressed',String(selected===p));
   const bar=el('i');bar.style.width=100*p.minutes/s.people[0].minutes+'%';
   b.append(el('b',rank+'.'),el('span',p.name),el('strong',time(p.minutes)),bar);
   if(selected===p)b.append(el('small',[p.days!=null?p.days+' Diensttage':'',p.dgl!=null?'DGL · '+time(p.dgl):'',(100*p.minutes/s.minutes).toLocaleString('de-DE',{maximumFractionDigits:1})+' % der Zeit'].filter(Boolean).join(' · ')));
   rows.append(b);
  });
  if(!matches)rows.append(el('p','Kein Treffer.'));
  if(matches>limit)rows.append(btn('Weitere anzeigen ('+(matches-limit)+')',()=>{limit+=20;list()}));
 }
 input.oninput=()=>{limit=10;list()};list();chart();
 insights.append(el('h3','Im Überblick'));
 const stat=(title,value)=>{const line=block('ds-row');line.append(el('span',title),el('strong',value));insights.append(line)};
 if(s.days)stat('Ø je Diensttag und Person',time(s.minutes/s.days));
 if(s.people.every(p=>p.dgl!=null))stat('DGL-Dienstzeit',time(total(s.people,'dgl')));
 stat('Anteil der Top 3',(100*total(s.people.slice(0,3),'minutes')/s.minutes).toLocaleString('de-DE',{maximumFractionDigits:1})+' %');
 if(s.months===1)stat('Mindestens 12 Stunden',s.people.filter(p=>p.minutes>=720).length+' von '+s.count+' Aktiven');
}
function open(host,alive){
 const root=block('ds-root'),nav=block('ds-controls'),out=block(),status=el('p','','mut');
 status.setAttribute('role','status');
 root.append(el('h1','Dienstzeitstatistik'),nav,status,out);host.replaceChildren(root);
 const cache=new Map(),requests=[];
 let seq=0,controller,mode='half';
 async function load(key,refresh=false){
  mode=key;const id=++seq;
  controller?.abort();controller=new AbortController();
  const ok=()=>id===seq&&alive(),signal=controller.signal;
  const now=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());
  for(const b of nav.children)if(b.dataset.period)b.setAttribute('aria-pressed',String(b.dataset.period===key));
  out.replaceChildren();
  if(refresh)cache.clear();
  const rangesToLoad=ranges(key,now),bins=[];
  let progress='';
  async function read(params){
   for(let retry=0;;retry++){
    if(!ok())throw Error('Abgebrochen');
    // Reserve capacity for the other duty views (shared 50 requests/minute).
    while(requests.length>=36){
     const left=Math.ceil((requests[0]+61000-Date.now())/1000);
     if(left<=0){requests.shift();continue}
     status.textContent=progress+' · Kurze Pause für andere Dienstabfragen, weiter in '+left+' s';
     await new Promise(resolve=>setTimeout(resolve,1000));
     if(!ok())throw Error('Abgebrochen');
    }
    requests.push(Date.now());
    const res=await fetch('/api/dienstzeiten/summary?'+new URLSearchParams(params),{signal,credentials:'same-origin',cache:'no-store'});
    const data=await res.json().catch(()=>null);
    if(res.ok&&data)return data;
    if((res.status===429||res.status===503&&res.headers.get('Retry-After'))&&retry<2){
     const delay=Math.min(65,Number(res.headers.get('Retry-After'))||(res.status===429?61:3));
     for(let t=delay;t>0&&ok();t--){
      status.textContent=progress+' · Schnittstelle belegt, weiter in '+t+' s';
      await new Promise(resolve=>setTimeout(resolve,1000));
     }
     continue;
    }
    throw Error(typeof data?.error==='string'?data.error:'Dienstzeiten konnten nicht abgerufen werden.');
   }
  }
  async function collect(ranges){
   const result=[];
   for(const r of [...ranges].reverse()){
    if(!ok())throw Error('Abgebrochen');
    progress='Lade '+(r.unit==='quarter'?'Historie':'Dienstzeiten')+' · '+(result.length+1)+' / '+ranges.length+' · '+de(r.from);
    status.textContent=progress;
    const k=r.from+'|'+r.to,entry=cache.get(k);
    let rows=entry?.rows;
    if(!entry||Date.now()-entry.at>120000){
     rows=await pages(r,read);
     if(!ok())throw Error('Abgebrochen');
     combine(rows);
     cache.set(k,{rows,at:Date.now()});
    }
    result.unshift({...r,rows});
   }
   return result;
  }
  try{
   bins.push(...await collect(rangesToLoad));
   if(key==='all'){
    const start=bins.findIndex(b=>combine(b.rows).length);
    if(start>0)bins.splice(0,start);
    // Exclude the empty months preceding the first activity from the averages.
    const first=bins[0];
    if(combine(first.rows).length){
     const months=[];
     for(let d=first.from;d<=first.to;d=month(d,1)){
      const end=add(month(d,1),-1);
      months.push({from:d,to:end>first.to?first.to:end,unit:'month'});
     }
     const parts=await collect(months);
     const oldest=parts.find(b=>combine(b.rows).length);
     if(!oldest)throw Error('Die historischen Dienstzeiten haben sich während des Abrufs geändert.');
     first.from=oldest.from;
     first.rows=parts.flatMap(b=>b.rows);
    }
   }
   if(!ok())return;
   status.textContent=key==='all'?'UCP-Historie ab 01.01.2013 geprüft · Anzeige ab dem ersten Monat mit Dienstzeit.':'UCP · Daten können bis zu zwei Minuten zwischengespeichert sein.';
   dashboard(out,bins);
  }catch(e){
   if(!ok())return;
   status.textContent='Auswertung unvollständig · '+e.message;
   out.replaceChildren(btn('Erneut versuchen',()=>load(key)));
  }
 }
 for(const [key,title] of periods){
  const b=btn(title,()=>load(key));b.dataset.period=key;nav.append(b);
 }
 nav.append(btn('Aktualisieren',()=>load(mode,true)));
 void load(mode);
}
window.IDVDutyStats={open};
})();
