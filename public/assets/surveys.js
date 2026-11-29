(()=>{'use strict';
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x};
const button=(text,fn,cls='')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b};
const field=(parent,label,input)=>{const l=el('label',label);l.style.display='block';l.append(input);input.style.cssText='display:block;width:100%;margin:5px 0 12px';parent.append(l);return input};
const input=(placeholder='',type='text')=>{const x=el('input');x.type=type;x.placeholder=placeholder;return x};
const card=title=>{const x=el('section',undefined,'box');x.append(el('h3',title));return x};
async function api(path='',data){const r=await fetch('/api/umfragen'+path,{credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},...(data===undefined?{}:{method:'POST',body:JSON.stringify(data)})});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'HTTP '+r.status);return j}
function open(host,kind='umfrage'){
 const jobs=kind==='bewerbung',plural=jobs?'Stellenausschreibungen':'Umfragen',single=jobs?'Stellenausschreibung':'Umfrage';
 const states={neu:'Neu',in_pruefung:'In Prüfung',gespraech:'Gespräch geplant',angenommen:'Angenommen',abgelehnt:'Abgelehnt'};
 const mount=el('div');host.replaceChildren(mount);const note=el('p','','mut');note.setAttribute('role','status');const main=el('div');mount.append(el('h1',jobs?'Interne Stellenausschreibungen':'Umfragen'),el('p',jobs?'Interne Positionen ausschreiben, Bewerbungslinks im Discord teilen und Bewerbungen vertraulich bearbeiten.':'Öffentliche Befragungen erstellen und intern auswerten. Kein Login für Teilnehmer erforderlich.','mut'),note,main);
 let busy=false,archive=false,listPage=1;
 function message(t,bad=false){note.textContent=t;note.className=bad?'fehler':'mut'}
 async function run(fn){if(busy)return;busy=true;message('');try{await fn()}catch(e){message(e.message,true)}finally{busy=false}}
 function link(parent,path){const x=input();x.value=location.origin+path;x.readOnly=true;field(parent,'Öffentlicher Teilnahmelink',x);parent.append(button('Link kopieren',async()=>{try{await navigator.clipboard.writeText(x.value);message('Link kopiert.')}catch{x.select();message('Bitte den markierten Link kopieren.')}}));const a=el('a','Teilnehmeransicht öffnen');a.href=x.value;a.target='_blank';a.rel='noopener noreferrer';a.style.marginLeft='12px';parent.append(a)}
 async function load(){
  const data=await api('?art='+kind+'&archiv='+(archive?'1':'0')+'&seite='+listPage);if(!mount.isConnected)return;main.replaceChildren();
  if(!data.bereit){const b=card('Einrichtung erforderlich');b.append(el('p','Vor der einmaligen, additiven Datenbankerweiterung bitte unter Administration → Backup-Übersicht eine aktuelle Sicherung erstellen. Bestehende Daten bleiben unverändert.'));if(data.admin)b.append(button('Nach Backup einrichten',()=>run(async()=>{if(!confirm('Aktuelles Datenbankbackup erstellt?'))return;await api('/setup',{bestaetigung:'BACKUP_UMFRAGEN'});await load()}),'p'));main.append(b);return}
  const nav=el('div');nav.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin:12px 0';
  for(const [arch,label] of [[false,'Übersicht'],[true,'Archiv']]){const tab=button(label,()=>run(async()=>{archive=arch;listPage=1;await load()}),archive===arch?'p':'');tab.setAttribute('aria-pressed',String(archive===arch));nav.append(tab)}
  if(!archive)nav.append(button('+ Neue '+single,create,'p'));nav.append(button('Aktualisieren',()=>run(load)));main.append(nav);
  const list=card(archive?'Archivierte '+plural:'Alle '+plural);main.append(list);
  if(archive)list.append(el('p','Archivierte Vorgänge sind geschlossen. Alle Antworten, Bewerbungen und internen Vermerke bleiben erhalten.','mut'));
  if(!data.umfragen.length)list.append(el('p',archive?'Keine archivierten Vorgänge auf dieser Seite.':'Keine '+plural+' auf dieser Seite.','mut'));
  for(const s of data.umfragen){const row=el('div',undefined,'dashboard-line');const left=el('div');left.append(el('strong',s.titel),el('p',(archive?'Archiviert · '+s.archiviert_am:(Number(s.offen)?'Offen':'Geschlossen'))+' · '+s.teilnahmen+(jobs?' Bewerbungen':' Teilnahmen'),'mut'));const actions=el('div');actions.style.cssText='display:flex;flex-wrap:wrap;gap:8px';actions.append(button(jobs?'Bewerbungen verwalten':'Öffnen / Auswerten',()=>run(()=>detail(s.id))));if(archive||!Number(s.offen))actions.append(archiveButton(s));row.append(left,actions);list.append(row)}
  if(listPage>1)list.append(button('← Vorherige Seite',()=>run(async()=>{listPage--;await load()})));if(data.mehr)list.append(button('Nächste Seite →',()=>run(async()=>{listPage++;await load()})));
  if(listPage>1||data.mehr)list.append(el('p','Seite '+listPage,'mut'));
 }
 function archiveButton(s){
  const restore=Boolean(s.archiviert_am);
  return button(restore?'Wiederherstellen':'Archivieren',()=>run(async()=>{
   if(!confirm(restore?'Aus dem Archiv wiederherstellen? Der Vorgang bleibt geschlossen, bis du ihn ausdrücklich wieder öffnest.':'Ins Archiv verschieben? Alle Antworten und Bewerbungen bleiben erhalten.'))return;
   await api('/'+s.id+'/archiv',{archiviert:!restore});
   listPage=1;await load();message(restore?'Wiederhergestellt. Der Vorgang bleibt geschlossen.':'Archiviert.');
  }));
 }
 function create(){
  main.replaceChildren(button('← Zurück',()=>{if(confirm('Entwurf verwerfen?'))run(load)}));
  const form=card('Neue '+single);main.append(form);const title=field(form,jobs?'Ausgeschriebene Position':'Titel',input(jobs?'z. B. Stellvertretende Ausbildungsleitung':'z. B. Feedback zur Dienststruktur'));title.maxLength=200;
  const desc=window.IDVFormText.create(form,jobs?'Aufgaben, Anforderungen und ggf. Bewerbungsfrist':'Beschreibung (optional)');
  const mode=el('select');for(const [v,label] of [['required','Name ist Pflicht (Standard)'],['optional','Name freiwillig'],['anonymous','Anonym – keine Namensabfrage']]){const opt=el('option',label);opt.value=v;mode.append(opt)}if(!jobs)field(form,'Namensabfrage',mode);else form.append(el('p','IC-Name ist bei Bewerbungen verpflichtend. Bitte nur intern relevante Angaben abfragen.','mut'));
  form.append(el('p','Bei namentlichen Umfragen können Leitungsdienst und Administratoren die Antworten einzelnen angegebenen Namen zuordnen. Namen werden nicht verifiziert.','mut'));
  const area=el('div');form.append(area);const qs=[];
  function render(){area.replaceChildren();qs.forEach((q,i)=>{
   const b=card('Frage '+(i+1));area.append(b);const name=field(b,'Fragetext',input());name.value=q.titel;name.oninput=()=>q.titel=name.value;
   const type=el('select');for(const [v,l] of [['single','Einfachauswahl'],['multi','Mehrfachauswahl'],['text','Freitext']]){const opt=el('option',l);opt.value=v;type.append(opt)}type.value=q.typ;field(b,'Antworttyp',type);type.onchange=()=>{q.typ=type.value;render()};
   const required=input('','checkbox');required.checked=q.pflicht;required.style.width='auto';required.onchange=()=>q.pflicht=required.checked;const l=el('label',' Pflichtfrage');l.prepend(required);b.append(l);
   if(q.typ!=='text'){const opts=field(b,'Antwortmöglichkeiten · eine pro Zeile',el('textarea'));opts.rows=3;opts.value=q.optionen;opts.oninput=()=>q.optionen=opts.value}
   b.append(button('Frage entfernen',()=>{if(qs.length>1){qs.splice(i,1);render()}}));
  })}
  function add(){if(qs.length>=40)return;qs.push({titel:'',typ:'single',pflicht:true,optionen:''});render()}
  if(jobs){for(const titel of ['Dienstnummer','Aktueller Dienstgrad','Warum bewirbst du dich auf diese Position?','Welche Erfahrungen und Qualifikationen bringst du mit?'])qs.push({titel,typ:'text',pflicht:true,optionen:''});render()}else add();form.append(button('+ Frage hinzufügen',add),button(single+' veröffentlichen',()=>run(async()=>{
   if(!title.value.trim())throw Error('Titel fehlt.');
   const payload={titel:title.value,beschreibung:desc.value,art:kind,namensmodus:jobs?'required':mode.value,fragen:qs.map(q=>({titel:q.titel,typ:q.typ,pflicht:q.pflicht,optionen:q.typ==='text'?[]:q.optionen.split('\n').map(x=>x.trim()).filter(Boolean)}))};
   const result=await api('',payload);await detail(result.id);message(single+' veröffentlicht.');
  }),'p'));
 }
 function editDescription(s){
  main.replaceChildren(button('← Zurück',()=>{if(confirm('Ungespeicherte Änderungen verwerfen?'))run(()=>detail(s.id))}));
  const box=card('Beschreibung bearbeiten');main.append(box);
  const desc=window.IDVFormText.create(box,'Beschreibung',s.beschreibung||'');
  box.append(button('Änderungen speichern',()=>run(async()=>{
    await api('/'+s.id+'/beschreibung',{beschreibung:desc.value,bisher:s.beschreibung||''});
    await detail(s.id);message('Beschreibung aktualisiert. Der öffentliche Link bleibt unverändert.');
  }),'p'));
 }
 async function detail(id){
  const s=await api('/'+id);if(!mount.isConnected)return;main.replaceChildren(button(archive?'← Archiv':'← Alle '+plural,()=>run(load)),button(jobs?'Bewerbungen aktualisieren':'Auswertung aktualisieren',()=>run(()=>detail(id))));
  const b=card(s.titel);const rich=el('div');window.IDVFormText.render(rich,s.beschreibung);b.append(rich,el('strong',s.teilnahmen+(jobs?' Bewerbungen · ':' Teilnahmen · ')+(s.archiviert_am?'Archiviert':s.offen?'Offen':'Geschlossen')));b.append(el('p',s.namensmodus==='required'?'Namentlich · Name erforderlich':s.namensmodus==='optional'?'Namensangabe freiwillig':'Anonyme Teilnahme','mut'));link(b,s.link);b.append(button('Beschreibung bearbeiten',()=>editDescription(s)));if(!s.archiviert_am)b.append(button(s.offen?single+' schließen':'Wieder öffnen',()=>run(async()=>{if(s.offen&&!confirm('Keine weiteren Antworten zulassen?'))return;await api('/'+id+'/status',{offen:!s.offen});await detail(id)})));if(s.archiviert_am||!s.offen)b.append(archiveButton(s));main.append(b);
  if(s.namensmodus!=='anonymous'){
   const participants=card(jobs?'Eingegangene Bewerbungen':'Einzelantworten nach Teilnehmer');const list=el('div'),paging=el('div');participants.append(el('p','Selbst angegebene Namen, nicht verifiziert.','mut'),list,paging);main.append(participants);
   let page=1;async function loadParticipants(n){const data=await api('/'+id+'/teilnahmen?seite='+n);if(!mount.isConnected||!participants.isConnected)return;page=n;list.replaceChildren();paging.replaceChildren();
    if(!data.teilnahmen.length)list.append(el('p',jobs?'Noch keine Bewerbungen.':'Noch keine Teilnahmen.','mut'));
    for(const entry of data.teilnahmen){const d=el('details');d.style.margin='10px 0';d.append(el('summary',(entry.name||'Ohne Namensangabe')+(jobs?' · '+(states[entry.status]||'Neu'):'')));s.fragen.forEach((q,i)=>{const a=entry.antworten[i];const line=el('p');line.append(el('strong',q.titel+': '),document.createTextNode(q.typ==='text'?(a||'Keine Antwort'):(Array.isArray(a)&&a.length?a.map(v=>q.optionen[v]).join(', '):'Keine Antwort')));line.style.whiteSpace='pre-wrap';d.append(line)});if(jobs){d.append(el('p','Eingegangen: '+entry.erstellt_am,'mut'));const sel=el('select');for(const [v,label] of Object.entries(states)){const o=el('option',label);o.value=v;sel.append(o)}sel.value=entry.status||'neu';field(d,'Bewerbungsstatus',sel);const note=field(d,'Interner Bearbeitungsvermerk',el('textarea'));note.value=entry.notiz||'';note.maxLength=1000;d.append(button('Status und Vermerk speichern',()=>run(async()=>{await api('/'+id+'/bewerbungsstatus',{id:entry.id,revision:entry.revision,status:sel.value,notiz:note.value});await loadParticipants(page);message('Bewerbung aktualisiert.')}),'p'));}list.append(d)}
    if(page>1)paging.append(button('← Zurück',()=>run(()=>loadParticipants(page-1))));if(data.mehr)paging.append(button(jobs?'Weitere Bewerbungen →':'Weitere Teilnahmen →',()=>run(()=>loadParticipants(page+1))));
   }await loadParticipants(1);
  }
  if(jobs)return;
  s.fragen.forEach((q,i)=>{const r=s.ergebnisse[i];const box=card((i+1)+'. '+q.titel);box.append(el('p',r.beantwortet+' beantwortet · '+(s.teilnahmen-r.beantwortet)+' übersprungen','mut'));
   if(q.typ==='text'){const texts=el('div');let page=1;const paging=el('div');box.append(texts,paging);
    function draw(list,more){texts.replaceChildren();if(!list.length)texts.append(el('p','Keine Freitextantworten.','mut'));for(const t of list){const p=el('p',t);p.style.whiteSpace='pre-wrap';texts.append(p)}paging.replaceChildren();if(page>1)paging.append(button('← Zurück',()=>run(()=>go(page-1))));if(more)paging.append(button('Weitere Antworten →',()=>run(()=>go(page+1))));if(page>1||more)paging.append(el('small',' Seite '+page,'mut'))}
    async function go(n){const result=await api('/'+id+'/freitext?frage='+i+'&seite='+n);page=n;draw(result.texte,result.mehr)}draw(r.texte,r.beantwortet>30);}
   else q.optionen.forEach((o,j)=>{const n=r.anzahl[j]||0,pct=r.beantwortet?100*n/r.beantwortet:0;box.append(el('p',o+' · '+n+' ('+pct.toLocaleString('de-DE',{maximumFractionDigits:1})+' %)'));const meter=el('progress');meter.max=100;meter.value=pct;meter.style.width='100%';box.append(meter)});
   main.append(box);
  });
 }
 run(load);
}
window.IDVSurveys={open};
})();