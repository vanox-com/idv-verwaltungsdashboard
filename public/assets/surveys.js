(()=>{'use strict';
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x};
const button=(text,fn,cls='')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b};
const field=(parent,label,input)=>{const l=el('label',label);l.style.display='block';l.append(input);input.style.cssText='display:block;width:100%;margin:5px 0 12px';parent.append(l);return input};
const input=(placeholder='',type='text')=>{const x=el('input');x.type=type;x.placeholder=placeholder;return x};
const card=title=>{const x=el('section',undefined,'box forms-admin-card');x.append(el('h3',title));return x};
async function api(path='',data){const r=await fetch('/api/umfragen'+path,{credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},...(data===undefined?{}:{method:'POST',body:JSON.stringify(data)})});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'HTTP '+r.status);return j}
function open(host,kind='umfrage'){
 const jobs=kind==='bewerbung',plural=jobs?'Stellenausschreibungen':'Umfragen',single=jobs?'Stellenausschreibung':'Umfrage';
 const states={neu:'Neu',in_pruefung:'In Prüfung',gespraech:'Gespräch geplant',angenommen:'Angenommen',abgelehnt:'Abgelehnt'};
 const mount=el('div',undefined,'forms-admin');host.replaceChildren(mount);const note=el('p','','mut');note.setAttribute('role','status');const main=el('div',undefined,'forms-admin-main');mount.append(note,main);
 note.className='forms-admin-note';
 let busy=false,archive=false,listPage=1;
 function message(t,bad=false){note.textContent=t;note.className='forms-admin-note '+(bad?'fehler':'mut')}
 async function run(fn){if(busy)return;busy=true;message('');try{await fn()}catch(e){message(e.message,true)}finally{busy=false}}
 function icon(key){const paths={brief:'M4 8h16v12H4z M9 8V5h6v3 M4 13h16 M10 13v2h4v-2',chart:'M4 4v16h16 M8 16v-4 M12 16V8 M16 16v-7',archive:'M4 4h16v4H4z M6 8v12h12V8 M10 12h4',check:'M5 12l4 4L19 6',clock:'M12 7v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',users:'M15 20v-2a5 5 0 0 0-5-5H8a5 5 0 0 0-5 5v2 M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M16 5a3 3 0 0 1 0 6 M17 14a5 5 0 0 1 4 5',plus:'M12 5v14 M5 12h14',refresh:'M20 7v5h-5 M4 17v-5h5 M5 8a8 8 0 0 1 14-1 M19 16a8 8 0 0 1-14 1',arrow:'M9 6l6 6-6 6',link:'M10 13l4-4 M8 16l-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0 M13 8l1-1a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0'};
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.65');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',paths[key]||paths.brief);svg.append(path);return svg}
 function action(label,key,fn,cls=''){const b=button(label,fn,cls);b.prepend(icon(key));b.classList.add('forms-action');return b}
 function badge(s){const state=s.archiviert_am?'archived':Number(s.offen)?'open':'closed';return el('span',state==='archived'?'Archiviert':state==='open'?'Offen':'Geschlossen','forms-status '+state)}
 function dateLabel(raw){if(!raw)return '–';const d=new Date(String(raw).replace(' ','T')+'Z');return Number.isNaN(d.getTime())?String(raw):d.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'})}
 function link(parent,path){const x=input();x.value=location.origin+path;x.readOnly=true;field(parent,'Öffentlicher Teilnahmelink',x);parent.append(button('Link kopieren',async()=>{try{await navigator.clipboard.writeText(x.value);message('Link kopiert.')}catch{x.select();message('Bitte den markierten Link kopieren.')}}));const a=el('a','Teilnehmeransicht öffnen');a.href=x.value;a.target='_blank';a.rel='noopener noreferrer';a.style.marginLeft='12px';parent.append(a)}
 async function load(){
  const data=await api('?art='+kind+'&archiv='+(archive?'1':'0')+'&seite='+listPage);if(!mount.isConnected)return;main.replaceChildren();
  if(!data.bereit){const b=card('Einrichtung erforderlich');b.append(el('p','Vor der einmaligen, additiven Datenbankerweiterung bitte unter Administration → Backup-Übersicht eine aktuelle Sicherung erstellen. Bestehende Daten bleiben unverändert.'));if(data.admin)b.append(button('Nach Backup einrichten',()=>run(async()=>{if(!confirm('Aktuelles Datenbankbackup erstellt?'))return;await api('/setup',{bestaetigung:'BACKUP_UMFRAGEN'});await load()}),'p'));main.append(b);return}
  const hero=el('div',undefined,'forms-hero'),intro=el('div'),label=el('div',jobs?'PERSONALENTWICKLUNG':'ORGANISATION & FEEDBACK','forms-kicker');
  intro.append(label,el('h1',jobs?'Interne Stellenausschreibungen':'Umfragen'),el('p',jobs?'Positionen ausschreiben und Bewerbungen zentral verwalten.':'Befragungen veröffentlichen und Antworten zentral auswerten.','mut'));hero.append(intro);
  const heroActions=el('div',undefined,'forms-actions');heroActions.append(action('Aktualisieren','refresh',()=>run(load)));if(!archive)heroActions.append(action('Neue '+single,'plus',create,'p'));hero.append(heroActions);main.append(hero);
  const stats=data.statistik; if(stats){const metrics=el('div',undefined,'forms-metrics');for(const [title,value,key,tone] of [[jobs?'Offene Stellen':'Offene Umfragen',stats.offen,'clock','green'],['Geschlossen',stats.geschlossen,'check','neutral'],['Archiviert',stats.archiv,'archive','neutral'],[jobs?'Bewerbungen gesamt':'Teilnahmen gesamt',stats.teilnahmen,'users','accent']]){const m=el('div',undefined,'forms-metric'),top=el('div',undefined,'forms-metric-top'),ic=el('span',undefined,'forms-metric-icon '+tone);ic.append(icon(key));top.append(el('span',title,'mut'),ic);m.append(top,el('strong',Number(value||0).toLocaleString('de-DE')));metrics.append(m)}main.append(metrics)}
  const list=el('section',undefined,'forms-list'),bar=el('div',undefined,'forms-list-bar'),nav=el('div',undefined,'forms-tabs');
  for(const [arch,title,key] of [[false,'Übersicht',jobs?'brief':'chart'],[true,'Archiv','archive']]){const tab=action(title,key,()=>run(async()=>{archive=arch;listPage=1;await load();window.IDVMotion?.play(main,'tab')}),archive===arch?'selected':'');tab.setAttribute('aria-pressed',String(archive===arch));nav.append(tab)}
  const search=input(jobs?'Ausschreibung suchen …':'Umfrage suchen …');search.type='search';search.setAttribute('aria-label','Auf dieser Seite suchen');search.className='forms-search';bar.append(nav,search);list.append(bar);
  const listHead=el('div',undefined,'forms-list-head');listHead.append(el('h2',archive?'Archivierte '+plural:plural),el('p',archive?'Abgeschlossene und archivierte Vorgänge mit allen bisherigen Antworten.':'Verwalte deine offenen und geschlossenen Vorgänge.','mut'));list.append(listHead);
  const rows=el('div',undefined,'forms-list-rows');list.append(rows);main.append(list);
  function draw(){rows.replaceChildren();const q=search.value.trim().toLocaleLowerCase('de-DE');const filtered=data.umfragen.filter(s=>String(s.titel).toLocaleLowerCase('de-DE').includes(q));
   if(!filtered.length){const empty=el('div',undefined,'forms-empty'),ic=el('span',undefined,'forms-metric-icon neutral');ic.append(icon(archive?'archive':jobs?'brief':'chart'));empty.append(ic,el('strong',q?'Keine passenden Treffer':archive?'Das Archiv ist leer':'Noch keine '+plural),el('p',q?'Suche auf dieser Seite ändern.':archive?'Geschlossene Vorgänge können hier abgelegt werden.':'Erstelle einen neuen Vorgang, um loszulegen.','mut'));rows.append(empty);return}
   for(const s of filtered){const row=el('article',undefined,'forms-item'),mark=el('div',undefined,'forms-item-icon');mark.append(icon(jobs?'brief':'chart'));const info=el('div',undefined,'forms-item-info'),line=el('div',undefined,'forms-item-title');line.append(el('h3',s.titel),badge(s));const meta=el('div',undefined,'forms-item-meta');meta.append(el('span','Erstellt '+dateLabel(s.erstellt_am)));if(s.archiviert_am)meta.append(el('span','Archiviert '+dateLabel(s.archiviert_am)));info.append(line,meta);
    const count=el('div',undefined,'forms-item-count');count.append(el('strong',Number(s.teilnahmen||0).toLocaleString('de-DE')),el('span',jobs?'Bewerbungen':'Teilnahmen','mut'));const acts=el('div',undefined,'forms-actions');acts.append(action(jobs?'Bewerbungen':'Auswertung','arrow',()=>run(async()=>{await detail(s.id);window.IDVMotion?.play(main,'tab')}),'forms-open'));if(archive||!Number(s.offen))acts.append(archiveButton(s));row.append(mark,info,count,acts);rows.append(row)}
  }search.addEventListener('input',draw);draw();
  const paging=el('div',undefined,'forms-pagination');if(listPage>1)paging.append(button('← Zurück',()=>run(async()=>{listPage--;await load()})));if(listPage>1||data.mehr)paging.append(el('span','Seite '+listPage,'mut'));if(data.mehr)paging.append(button('Weiter →',()=>run(async()=>{listPage++;await load()})));if(paging.childNodes.length)list.append(paging);

 }
 function archiveButton(s){
  const restore=Boolean(s.archiviert_am);
  return action(restore?'Wiederherstellen':'Archivieren','archive',()=>run(async()=>{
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
  const area=el('div',undefined,'forms-question-list');form.append(area);const qs=[];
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
 async function jobDetail(s,initialTab='bewerbungen',restore={}){
  const id=s.id;let active=initialTab,filter=restore.filter||'',page=restore.page||1;const dirtyEntries=new Set();
  const counts=s.bewerbungsstatistik||{};
  const canLeave=()=>!dirtyEntries.size||confirm('Ungespeicherte Bewerbungsvermerke verwerfen?');
  const top=el('div',undefined,'forms-job-top');const back=button(archive?'← Zurück zum Archiv':'← Alle Stellenausschreibungen',()=>{if(canLeave())run(load)});back.classList.add('forms-back');top.append(back);
  const head=el('section',undefined,'forms-job-head'),heading=el('div',undefined,'forms-job-heading'),mark=el('div',undefined,'forms-item-icon');mark.append(icon('brief'));
  const title=el('div');title.append(el('div','INTERNE STELLENAUSSCHREIBUNG','forms-kicker'),el('h1',s.titel),badge(s));heading.append(mark,title);
  const commands=el('div',undefined,'forms-actions');commands.append(action('Aktualisieren','refresh',()=>{if(canLeave())run(async()=>jobDetail(await api('/'+id),active))}));
  const copy=action('Bewerbungslink kopieren','link',async()=>{try{await navigator.clipboard.writeText(location.origin+s.link);message('Bewerbungslink kopiert.')}catch{message('Bitte den Link im Reiter Verwaltung kopieren.',true)}},'p');commands.append(copy);head.append(heading,commands);
  const metrics=el('div',undefined,'forms-job-metrics');
  function addMetric(label,value,key,tone){const m=el('div',undefined,'forms-metric'),line=el('div',undefined,'forms-metric-top'),ic=el('span',undefined,'forms-metric-icon '+tone);ic.append(icon(key));line.append(el('span',label,'mut'),ic);m.append(line,el('strong',Number(value||0).toLocaleString('de-DE')));metrics.append(m)}
  addMetric('Bewerbungen gesamt',s.teilnahmen,'users','accent');addMetric('Neu',counts.neu,'clock','neutral');addMetric('In Bearbeitung',(counts.in_pruefung||0)+(counts.gespraech||0),'brief','neutral');addMetric('Angenommen',counts.angenommen,'check','green');
  const work=el('section',undefined,'forms-list forms-job-work'),tabbar=el('div',undefined,'forms-list-bar'),tabs=el('div',undefined,'forms-tabs'),panels={},buttons={};
  for(const [key,label,ic] of [['bewerbungen','Bewerbungen','users'],['beschreibung','Ausschreibung','brief'],['verwaltung','Verwaltung','link']]){
   const tab=action(label,ic,()=>switchTab(key));buttons[key]=tab;tabs.append(tab);const panel=el('div',undefined,'forms-job-panel');panel.hidden=true;panels[key]=panel;
  }
  tabbar.append(tabs);work.append(tabbar,...Object.values(panels));main.replaceChildren(top,head,metrics,work);
  function switchTab(key){const changed=active!==key;active=key;for(const k of Object.keys(panels)){panels[k].hidden=k!==key;buttons[k].classList.toggle('selected',k===key);buttons[k].setAttribute('aria-pressed',String(k===key))}if(changed)window.IDVMotion?.play(panels[key],'tab')}
  const description=panels.beschreibung,descHead=el('div',undefined,'forms-job-section-head');descHead.append(el('h2','Veröffentlichte Ausschreibung'),button('Beschreibung bearbeiten',()=>{if(canLeave())editDescription(s)}));description.append(descHead);const rich=el('div',undefined,'forms-job-description');window.IDVFormText.render(rich,s.beschreibung);if(!String(s.beschreibung||'').trim())rich.append(el('p','Keine Beschreibung hinterlegt.','mut'));description.append(rich);
  const questions=el('section',undefined,'forms-job-question-preview');questions.append(el('h3','Bewerbungsformular · '+s.fragen.length+' Fragen'));s.fragen.forEach((q,i)=>{const line=el('div',undefined,'forms-job-question-line');line.append(el('span',String(i+1).padStart(2,'0'),'mut'),el('strong',q.titel),el('span',(q.typ==='text'?'Freitext':q.typ==='single'?'Einfachauswahl':'Mehrfachauswahl')+(q.pflicht?' · Pflicht':' · Optional'),'mut'));questions.append(line)});description.append(questions);
  const settings=panels.verwaltung,settingsHead=el('div',undefined,'forms-job-section-head');settingsHead.append(el('h2','Veröffentlichung & Verwaltung'),badge(s));settings.append(settingsHead);
  const publishing=el('section',undefined,'forms-job-setting');publishing.append(el('h3','Öffentlicher Bewerbungslink'),el('p','Teile den Link im internen Discord. Die Bewerbung erfordert keinen Panel-Login.','mut'));link(publishing,s.link);settings.append(publishing);
  const lifecycle=el('section',undefined,'forms-job-setting');lifecycle.append(el('h3','Status der Ausschreibung'),el('p',s.archiviert_am?'Archiviert am '+dateLabel(s.archiviert_am)+'. Bewerbungen bleiben erhalten.':s.offen?'Neue Bewerbungen werden entgegengenommen.':'Die Bewerbungsphase ist geschlossen.','mut'));
  const lifeActions=el('div',undefined,'forms-actions');if(!s.archiviert_am)lifeActions.append(button(s.offen?'Stellenausschreibung schließen':'Wieder öffnen',()=>{if(!canLeave())return;run(async()=>{if(s.offen&&!confirm('Keine weiteren Bewerbungen zulassen?'))return;await api('/'+id+'/status',{offen:!s.offen});await jobDetail(await api('/'+id),'verwaltung')})}));if(s.archiviert_am||!s.offen){const a=archiveButton(s);const handler=a.onclick;a.onclick=()=>{if(canLeave())handler()};lifeActions.append(a)}lifecycle.append(lifeActions);settings.append(lifecycle);
  const applicants=panels.bewerbungen,appHead=el('div',undefined,'forms-job-section-head'),intro=el('div');intro.append(el('h2','Eingegangene Bewerbungen'),el('p','Bewerbungen öffnen, Antworten lesen und den Bearbeitungsstatus pflegen.','mut'));appHead.append(intro);
  const select=el('select');select.setAttribute('aria-label','Nach Bewerbungsstatus filtern');for(const [v,label] of [['','Alle Status'],...Object.entries(states)]){const o=el('option',label+(v?' ('+Number(counts[v]||0)+')':''));o.value=v;select.append(o)}select.value=filter;appHead.append(select);applicants.append(appHead);
  const list=el('div',undefined,'forms-applicant-list'),paging=el('div',undefined,'forms-pagination');applicants.append(list,paging);
  function answer(q,a){return q.typ==='text'?(a||'Keine Antwort'):(Array.isArray(a)&&a.length?a.map(v=>q.optionen[v]).join(', '):'Keine Antwort')}
  async function loadParticipants(n){const data=await api('/'+id+'/teilnahmen?seite='+n+(filter?'&status='+encodeURIComponent(filter):''));if(!mount.isConnected||!list.isConnected)return;page=n;dirtyEntries.clear();list.replaceChildren();paging.replaceChildren();
   if(!data.teilnahmen.length){const empty=el('div',undefined,'forms-empty'),ic=el('span',undefined,'forms-metric-icon neutral');ic.append(icon('users'));empty.append(ic,el('strong',filter?'Keine Bewerbungen mit diesem Status':'Noch keine Bewerbungen eingegangen'),el('p',filter?'Wähle einen anderen Status.':'Sobald eine Bewerbung eingeht, erscheint sie hier.','mut'));list.append(empty)}
   for(const entry of data.teilnahmen){
    const d=el('details',undefined,'forms-applicant');d.open=String(restore.openId??'')===String(entry.id);
    const summary=el('summary'),avatar=el('span',undefined,'forms-applicant-avatar');
    const displayName=entry.name||'Ohne Namensangabe';avatar.textContent=entry.name?entry.name.trim().split(/\s+/).slice(0,2).map(x=>Array.from(x)[0]||'').join('').toLocaleUpperCase('de-DE'):'?';
    const name=el('div',undefined,'forms-applicant-name');name.append(el('strong',displayName));
    const facts=[],profileIndices=new Set();
    s.fragen.forEach((q,i)=>{
     if(q.typ!=='text')return;
     const key=String(q.titel||'').trim().toLocaleLowerCase('de-DE').replace(/[\s:?.!]+$/,'');
     const label=/^(?:(?:deine?|ihre|aktuelle|derzeitige)\s+)?(?:dienstnummer|personalnummer)$/.test(key)?'Dienstnummer':/^(?:(?:dein|ihr|aktueller|derzeitiger)\s+)?(?:dienstgrad|rang)$/.test(key)?'Dienstgrad':null;
     const value=entry.antworten[i];if(!label||typeof value!=='string'||!value.trim()||value.length>100||/[\r\n]/.test(value)||facts.some(x=>x.label===label))return;
     facts.push({label,value:value.trim()});profileIndices.add(i);
    });
    const mini=el('div',undefined,'forms-applicant-mini');for(const fact of facts)mini.append(el('span',fact.label==='Dienstnummer'?'DN '+fact.value:fact.value));mini.append(el('span','Eingegangen '+dateLabel(entry.erstellt_am)));name.append(mini);
    const state=el('span',states[entry.status]||'Neu','forms-app-status '+(Object.hasOwn(states,entry.status)?entry.status:'neu'));summary.append(avatar,name,state,icon('arrow'));d.append(summary);
    const body=el('div',undefined,'forms-applicant-body'),answers=el('div',undefined,'forms-applicant-answers');
    const profile=el('section',undefined,'forms-profile-card'),profileHead=el('div',undefined,'forms-profile-head');profileHead.append(el('h3','Bewerberprofil'),el('span','Selbst angegebene Daten','forms-profile-unverified'));profile.append(profileHead);
    const factsGrid=el('div',undefined,'forms-profile-facts');for(const fact of [...facts,{label:'Eingangsdatum',value:dateLabel(entry.erstellt_am)}]){const item=el('div',undefined,'forms-profile-fact');item.append(el('span',fact.label),el('strong',fact.value));factsGrid.append(item)}profile.append(factsGrid);answers.append(profile);
    const responseHead=el('div',undefined,'forms-response-heading');responseHead.append(el('h3','Bewerbungsantworten'),el('span',(s.fragen.length-profileIndices.size)+' weitere Angaben','mut'));answers.append(responseHead);
    const responseCards=el('div',undefined,'forms-response-cards');
    s.fragen.forEach((q,i)=>{if(profileIndices.has(i))return;const block=el('section',undefined,'forms-response-card'),head=el('div',undefined,'forms-response-card-head'),num=el('span',String(i+1).padStart(2,'0'),'forms-response-num');const title=el('div');title.append(el('span','FRAGE '+(i+1),'forms-kicker'),el('h4',q.titel));head.append(num,title);block.append(head);const content=el('div',undefined,'forms-response-text'),value=answer(q,entry.antworten[i]);
     if(q.typ!=='text'&&Array.isArray(entry.antworten[i])&&entry.antworten[i].length){const chosen=el('div',undefined,'forms-response-choices');entry.antworten[i].forEach(v=>{const option=el('span',q.optionen[v]??'Unbekannte Auswahl','forms-response-choice');option.prepend(icon('check'));chosen.append(option)});content.append(chosen)}
     else{const paragraphs=String(value).replace(/\r\n?/g,'\n').split(/\n[ \t]*\n+/);for(const para of paragraphs)content.append(el('p',para));}
     block.append(content);responseCards.append(block);
    });if(!responseCards.childNodes.length)responseCards.append(el('p','Keine weiteren Angaben.','mut'));answers.append(responseCards);
    const edit=el('aside',undefined,'forms-applicant-edit'),editHead=el('div',undefined,'forms-edit-head');editHead.append(el('span','INTERNE VERWALTUNG','forms-kicker'),el('h3','Bewerbung bearbeiten'),el('p','Nur für Leitungsdienst und Administratoren sichtbar.','mut'));edit.append(editHead);
    const sel=el('select');for(const [v,label] of Object.entries(states)){const o=el('option',label);o.value=v;sel.append(o)}const savedStatus=entry.status||'neu',savedNote=entry.notiz||'';sel.value=savedStatus;field(edit,'Bewerbungsstatus',sel);
    const note=field(edit,'Interner Bearbeitungsvermerk',el('textarea'));note.value=savedNote;note.maxLength=1000;note.rows=6;note.placeholder='Interne Notizen zur Bewerbung …';
    const draftLine=el('div',undefined,'forms-edit-footer'),draftStatus=el('small','Keine ungespeicherten Änderungen','mut'),counter=el('small',String(note.value.length)+' / 1000','mut');draftLine.append(draftStatus,counter);edit.append(draftLine);
    const save=button('Status und Vermerk speichern',()=>run(async()=>{
      if(dirtyEntries.size>1&&!confirm('Andere Bewerbungen enthalten ungespeicherte Änderungen. Diese beim Speichern verwerfen?'))return;
      await api('/'+id+'/bewerbungsstatus',{id:entry.id,revision:entry.revision,status:sel.value,notiz:note.value});
      dirtyEntries.clear();await jobDetail(await api('/'+id),'bewerbungen',{openId:entry.id,filter:filter&&filter!==sel.value?'':filter,page:filter&&filter!==sel.value?1:page});message('Bewerbung aktualisiert.');
    }),'p');edit.append(save);
    function dirty(){const changed=sel.value!==savedStatus||note.value!==savedNote;if(changed)dirtyEntries.add(entry.id);else dirtyEntries.delete(entry.id);draftStatus.textContent=changed?'Ungespeicherte Änderungen':'Keine ungespeicherten Änderungen';draftStatus.className=changed?'forms-edit-dirty':'mut';counter.textContent=note.value.length+' / 1000';save.disabled=!changed}
    sel.onchange=note.oninput=dirty;dirty();body.append(answers,edit);d.append(body);list.append(d);
   }
   if(page>1)paging.append(button('← Zurück',()=>{if(canLeave())run(()=>loadParticipants(page-1))}));if(page>1||data.mehr)paging.append(el('span','Seite '+page,'mut'));if(data.mehr)paging.append(button('Weiter →',()=>{if(canLeave())run(()=>loadParticipants(page+1))}));paging.hidden=!paging.childNodes.length;
  }
  select.onchange=()=>{if(!canLeave()){select.value=filter;return}run(async()=>{filter=select.value;await loadParticipants(1)})};
  switchTab(active);await loadParticipants(page);
 }
 async function detail(id){
  const s=await api('/'+id);if(!mount.isConnected)return;if(jobs){await jobDetail(s);return;}main.replaceChildren(button(archive?'← Archiv':'← Alle '+plural,()=>run(load)),button(jobs?'Bewerbungen aktualisieren':'Auswertung aktualisieren',()=>run(()=>detail(id))));
  const b=card(s.titel);b.classList.add('forms-detail');b.append(badge(s));const rich=el('div');window.IDVFormText.render(rich,s.beschreibung);b.append(rich,el('strong',s.teilnahmen+(jobs?' Bewerbungen · ':' Teilnahmen · ')+(s.archiviert_am?'Archiviert':s.offen?'Offen':'Geschlossen')));b.append(el('p',s.namensmodus==='required'?'Namentlich · Name erforderlich':s.namensmodus==='optional'?'Namensangabe freiwillig':'Anonyme Teilnahme','mut'));link(b,s.link);b.append(button('Beschreibung bearbeiten',()=>editDescription(s)));if(!s.archiviert_am)b.append(button(s.offen?single+' schließen':'Wieder öffnen',()=>run(async()=>{if(s.offen&&!confirm('Keine weiteren Antworten zulassen?'))return;await api('/'+id+'/status',{offen:!s.offen});await detail(id)})));if(s.archiviert_am||!s.offen)b.append(archiveButton(s));main.append(b);
  if(s.namensmodus!=='anonymous'){
   const participants=card(jobs?'Eingegangene Bewerbungen':'Einzelantworten nach Teilnehmer');participants.classList.add('forms-participants');const list=el('div'),paging=el('div');participants.append(el('p','Selbst angegebene Namen, nicht verifiziert.','mut'),list,paging);main.append(participants);
   let page=1;async function loadParticipants(n){const data=await api('/'+id+'/teilnahmen?seite='+n);if(!mount.isConnected||!participants.isConnected)return;page=n;list.replaceChildren();paging.replaceChildren();
    if(!data.teilnahmen.length)list.append(el('p',jobs?'Noch keine Bewerbungen.':'Noch keine Teilnahmen.','mut'));
    for(const entry of data.teilnahmen){const d=el('details',undefined,'forms-person');d.append(el('summary',(entry.name||'Ohne Namensangabe')+(jobs?' · '+(states[entry.status]||'Neu'):'')));s.fragen.forEach((q,i)=>{const a=entry.antworten[i];const line=el('p');line.append(el('strong',q.titel+': '),document.createTextNode(q.typ==='text'?(a||'Keine Antwort'):(Array.isArray(a)&&a.length?a.map(v=>q.optionen[v]).join(', '):'Keine Antwort')));line.style.whiteSpace='pre-wrap';d.append(line)});if(jobs){d.append(el('p','Eingegangen: '+entry.erstellt_am,'mut'));const sel=el('select');for(const [v,label] of Object.entries(states)){const o=el('option',label);o.value=v;sel.append(o)}sel.value=entry.status||'neu';field(d,'Bewerbungsstatus',sel);const note=field(d,'Interner Bearbeitungsvermerk',el('textarea'));note.value=entry.notiz||'';note.maxLength=1000;d.append(button('Status und Vermerk speichern',()=>run(async()=>{await api('/'+id+'/bewerbungsstatus',{id:entry.id,revision:entry.revision,status:sel.value,notiz:note.value});await loadParticipants(page);message('Bewerbung aktualisiert.')}),'p'));}list.append(d)}
    if(page>1)paging.append(button('← Zurück',()=>run(()=>loadParticipants(page-1))));if(data.mehr)paging.append(button(jobs?'Weitere Bewerbungen →':'Weitere Teilnahmen →',()=>run(()=>loadParticipants(page+1))));
   }await loadParticipants(1);
  }
  if(jobs)return;
  s.fragen.forEach((q,i)=>{const r=s.ergebnisse[i];const box=card((i+1)+'. '+q.titel);box.append(el('p',r.beantwortet+' beantwortet · '+(s.teilnahmen-r.beantwortet)+' übersprungen','mut'));
   if(q.typ==='text'){const texts=el('div');let page=1;const paging=el('div');box.append(texts,paging);
    function draw(list,more){texts.replaceChildren();if(!list.length)texts.append(el('p','Keine Freitextantworten.','mut'));for(const t of list){const p=el('p',t);p.style.whiteSpace='pre-wrap';texts.append(p)}paging.replaceChildren();if(page>1)paging.append(button('← Zurück',()=>run(()=>go(page-1))));if(more)paging.append(button('Weitere Antworten →',()=>run(()=>go(page+1))));if(page>1||more)paging.append(el('small',' Seite '+page,'mut'))}
    async function go(n){const result=await api('/'+id+'/freitext?frage='+i+'&seite='+n);page=n;draw(result.texte,result.mehr)}draw(r.texte,r.beantwortet>30);}
   else q.optionen.forEach((o,j)=>{const n=r.anzahl[j]||0,pct=r.beantwortet?100*n/r.beantwortet:0;box.append(el('p',o+' · '+n+' ('+pct.toLocaleString('de-DE',{maximumFractionDigits:1})+' %)'));const meter=el('progress',undefined,'forms-result-meter');meter.max=100;meter.value=pct;meter.style.width='100%';box.append(meter)});
   main.append(box);
  });
 }
 run(load);
}
window.IDVSurveys={open};
})();