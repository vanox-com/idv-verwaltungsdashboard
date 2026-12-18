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
let cached=null, pending=null;
function range(current){const now=today(),month=now.slice(0,8)+'01',prev=add(month,-1);return current?{from:month,to:now}:{from:prev.slice(0,8)+'01',to:prev}}
async function json(url){const r=await fetch(url,{credentials:'same-origin',cache:'no-store'});const j=await r.json();if(!r.ok)throw Error(j.error||'HTTP '+r.status);return j}
async function summaries(from,to){const rows=[];for(let page=1;page<=25;page++){const r=await json('/api/dienstzeiten/summary?'+new URLSearchParams({from,to,page}));if(!Array.isArray(r.data))throw Error('Ungültige Dienstzeitdaten');rows.push(...r.data);const last=Math.max(1,Number(r.meta?.letzte_seite??1));if(!Number.isSafeInteger(last)||last>25)throw Error('Unvollständige Dienstzeitdaten');if(page>=last)return rows}throw Error('Unvollständige Dienstzeitdaten')}
function classify(personnel,directory,month,period){
 const eligible=personnel.filter(p=>p.status!=='Gekündigt'&&p.vorname&&p.nachname&&(!date(p.eintrittsdatum)||date(p.eintrittsdatum)<=period.to));
 const uniqueNames=new Map();for(const p of personnel){const key=normalized(name(p));uniqueNames.set(key,(uniqueNames.get(key)||0)+1)}
 return eligible.map(p=>{const key=normalized(name(p)),ids=new Set(directory.filter(r=>normalized(r.name)===key&&r.citizenid).map(r=>String(r.citizenid)));
  if(uniqueNames.get(key)!==1||ids.size!==1)return {p,state:'unknown',reason:ids.size>1||uniqueNames.get(key)!==1?'Name nicht eindeutig':'Kein UCP-Charakter eindeutig auffindbar'};
  const id=[...ids][0],matches=month.filter(r=>String(r.citizenid)===id);
  if(matches.length>1||matches.some(r=>!Number.isFinite(Number(r.minuten))||Number(r.minuten)<0))return {p,state:'unknown',reason:'Dienstzeitsumme nicht eindeutig'};
  const minutes=matches.length?Number(matches[0].minuten):0;return {p,minutes,state:minutes<720?'flag':'ok',newEntry:date(p.eintrittsdatum)>period.from};
 });
}
async function collect(current,force=false){if(!allowed())throw Error('Keine Berechtigung');const period=range(current),key=period.from+'|'+period.to+'|'+ME.id;
 if(!current&&!force&&cached?.key===key&&Date.now()-cached.at<120000)return cached.value;
 if(!current&&!force&&pending?.key===key)return pending.promise;
 const job=(async()=>{const config=await json('/api/dienstzeiten/config');if(!config.bereit)throw Error('Dienstzeiten-Schnittstelle nicht eingerichtet');const [directory,month]=await Promise.all([summaries(add(today(),-91),today()),summaries(period.from,period.to)]);const value={period,rows:classify(D.personal||[],[...directory,...month],month,period)};if(!current)cached={key,at:Date.now(),value};return value})();
 if(!current)pending={key,promise:job};try{return await job}finally{if(pending?.promise===job)pending=null}
}
function absencesFor(person,absences,from,to){return absences.filter(a=>dn(a.dienstnummer)===dn(person.personalnummer)&&date(a.von)&&date(a.bis)&&date(a.von)<=to&&date(a.bis)>=from&&(!date(person.eintrittsdatum)||date(a.bis)>=date(person.eintrittsdatum)))}
async function badges(host){if(!allowed()||!host)return;const user=ME.id;try{const data=await collect(false);if(!host.isConnected||tab!=='pers'||ME?.id!==user)return;const by=new Map(data.rows.map(x=>[Number(x.p.personalnummer),x]));for(const row of host.querySelectorAll('.pers-row')){const b=row.querySelector('[data-show-person]'),x=by.get(Number(b?.dataset.showPerson));if(!b||!x||x.state==='ok')continue;b.parentElement.querySelector('.activity-badge')?.remove();const badge=e('span',x.state==='flag'?'Auffällig · '+hours(x.minutes):'Aktivität ungeklärt','activity-badge tag '+(x.state==='flag'?'bad':'warn'));badge.title=x.state==='flag'?'Abgeschlossener Monat: '+data.period.from.slice(0,7)+' · Mindestvorgabe 12 h':x.reason;b.after(badge)}}catch{}}
function open(host){const root=e('section',null,'duty-panel duty-v2 activity-control');host.replaceChildren(root);const title=e('header',null,'duty-head'),heading=e('div');heading.append(e('h1','Aktivitätskontrolle'),e('p','Mindestvorgabe: 12 Stunden je Kalendermonat.','mut'));title.append(heading);root.append(title);const controls=e('div',null,'duty-presets'),main=e('div',null,'duty-main');root.append(controls,main);let current=false,seq=0;const last=button('Letzter Monat',()=>{current=false;void load()}),thisMonth=button('Laufender Monat',()=>{current=true;void load()}),refresh=button('Aktualisieren',()=>void load(true));controls.append(last,thisMonth,refresh);
 async function load(force=false){const token=++seq;const active=()=>root.isConnected&&token===seq&&allowed();last.classList.toggle('duty-active',!current);thisMonth.classList.toggle('duty-active',current);main.replaceChildren(e('p','Dienstzeiten werden abgeglichen …','duty-loading'));try{const data=await collect(current,force);if(!active())return;
 let abs=null,absError='Kein Abmeldungsrecht';if(can('abm')){try{const r=await json('/api/abmeldungen');if(!Array.isArray(r.abmeldungen))throw Error('Ungültige Abmeldungsdaten');abs=r.abmeldungen;absError=''}catch(err){absError=err.message}}
 if(!active())return;const {period,rows}=data,flags=rows.filter(x=>x.state==='flag').sort((a,b)=>a.minutes-b.minutes),unknown=rows.filter(x=>x.state==='unknown');
 main.replaceChildren(e('p',period.from+' bis '+period.to+(current?' · Zwischenstand, noch nicht abgeschlossen.':' · abgeschlossener Monat.'),'mut'));
 const metrics=e('div',null,'duty-metrics');for(const [label,num] of [[current?'Unter Soll (vorläufig)':'Auffällig',flags.length],['Soll erreicht',rows.filter(x=>x.state==='ok').length],['Zuordnung prüfen',unknown.length]]){const box=e('div',null,'duty-metric');box.append(e('span',label,'mut'),e('strong',num));metrics.append(box)}main.append(metrics);
 if(abs===null)main.append(e('p','Abmeldungen nicht verfügbar: '+absError,'duty-note duty-error'));
 const list=e('section',null,'duty-card');list.append(e('h3',current?'Unter Soll – vorläufig':'Auffällige Polizisten'));
 if(!flags.length)list.append(e('p','Keine eindeutig zugeordneten Polizisten unter dem Soll.','mut'));
 for(const x of flags){const p=x.p,box=e('article',null,'activity-entry'),top=e('div',null,'duty-head'),left=e('div');const link=button('DN '+p.personalnummer+' · '+name(p),()=>personalAnzeigen(Number(p.personalnummer)));left.append(link,e('small',[p.dienstgrad,p.status,x.newEntry?'Eintritt im Prüfmonat':''].filter(Boolean).join(' · '),'mut'));const stat=e('span',hours(x.minutes)+' / 12 h · '+hours(720-x.minutes)+' fehlen','tag '+(current?'warn':'bad'));top.append(left,stat);box.append(top);const track=e('div',null,'duty-chart-track'),fill=e('div',null,'duty-chart-fill');fill.style.width=(x.minutes/720*100)+'%';track.append(fill);box.append(track);
 const sub=e('div',null,'activity-absences');sub.append(e('strong','Abmeldungen im Prüfmonat und den zwei vorherigen Monaten'));if(abs===null)sub.append(e('p','Nicht geprüft.','mut'));else{const first=new Date(period.from+'T12:00:00Z');first.setUTCMonth(first.getUTCMonth()-2);const matches=absencesFor(p,abs,first.toISOString().slice(0,10),period.to);if(!matches.length)sub.append(e('p','Keine passenden Abmeldungen gefunden.','mut'));for(const a of matches){const status=e('span',String(a.status||'unbekannt'),'tag '+(a.status==='angenommen'?'ok':a.status==='abgelehnt'?'bad':'warn'));const item=e('div',null,'activity-absence');item.append(status,e('span',(a.von||'–')+' – '+(a.bis||'–')+' · '+(a.erstelltVon||'')+' · '+(a.begruendung||'Keine Begründung')));sub.append(item)}}
 box.append(sub);list.append(box)}main.append(list);
 if(unknown.length){const u=e('section',null,'duty-card');u.append(e('h3','Zuordnung prüfen'),e('p','Keine eindeutige Charakter-ID: keine automatische Inaktivitätsbewertung.','mut'));for(const x of unknown){const line=e('p');line.append(button('DN '+x.p.personalnummer+' · '+name(x.p),()=>personalAnzeigen(Number(x.p.personalnummer))),e('span',' '+x.reason,'mut'));u.append(line)}main.append(u)}
 main.append(e('p','Abmeldungen werden nach Dienstnummer und Zeitraum zugeordnet; bei wiederverwendeter Nummer bitte den Antragsteller prüfen. Die Liste ist ein Prüfhinweis, keine automatische Sanktion oder Soll-Befreiung.','mut'));
 }catch(err){if(active())main.replaceChildren(e('p','Aktivitätskontrolle fehlgeschlagen: '+err.message,'duty-note duty-error'),button('Erneut versuchen',()=>void load(true)))}}void load();
}
window.IDVActivityControl={open,badges,classify,absencesFor};
})();