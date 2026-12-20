/* Theory review workspace; drafts remain local to the open view until explicit handoff. */
(()=>{'use strict';
const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e};
const btn=(txt,fn,cls='')=>{const b=el('button',txt,cls);b.type='button';b.onclick=fn;return b};
const box=(title,cls='')=>{const b=el('section',undefined,'box review-box '+cls);b.append(el('h3',title));return b};
const field=(p,t,input)=>{const l=el('label',t);l.append(input);p.append(l);return input};
const area=(value='',placeholder='')=>{const a=el('textarea');a.value=value;a.placeholder=placeholder;a.rows=3;return a};
const fmt=n=>Number(n).toLocaleString('de-DE',{maximumFractionDigits:2});
const parseDate=s=>s?Date.parse(String(s).includes('T')?s:s.replace(' ','T')+'Z'):NaN;
const date=s=>Number.isFinite(parseDate(s))?new Date(parseDate(s)).toLocaleString('de-DE'):'—';
const duration=(start,end)=>{const a=parseDate(start),b=parseDate(end);if(!Number.isFinite(a)||!Number.isFinite(b))return '—';const n=Math.max(0,Math.floor((b-a)/1000));return Math.floor(n/60)+' min '+String(n%60).padStart(2,'0')+' s'};
const labels={verlassen:'Tab/Fenster verlassen',zurueck:'Zur Prüfung zurückgekehrt',reload:'Seite neu geladen',vollbild_aus:'Vollbild verlassen',paste:'Text eingefügt',paste_versuch:'Einfügetastenkürzel (Versuch)',copy:'Kopiert',cut:'Ausgeschnitten',frage_geoeffnet:'Frage geöffnet'};
function scoreSummary(questions,values,threshold){
 const max=questions.reduce((s,q)=>s+Number(q.punkte),0);
 let total=0,open=0;questions.forEach((q,i)=>{const x=values[i];if(x===''||x===null||x===undefined||!Number.isFinite(Number(x))||Number(x)<0||Number(x)>Number(q.punkte)||Math.abs(Number(x)*100-Math.round(Number(x)*100))>1e-7){open++;return;}total+=Number(x)});
 const percent=max>0?total/max*100:0;
 return {total:Math.round(total*100)/100,max,open,percent,passed:percent>=Number(threshold)};
}
function nextOpenIndex(questions,values,threshold,active){
 for(let offset=1;offset<=questions.length;offset++){const i=(active+offset)%questions.length;if(scoreSummary([questions[i]],[values[i]],threshold).open)return i;}
 return -1;
}
function image(parent,src){if(typeof src!=='string'||!/^data:image\/(?:png|jpeg|webp|gif);base64,/.test(src))return;const i=el('img');i.src=src;i.alt='Prüfungsabbildung';i.className='review-image';parent.append(i)}
function eventsPanel(p){
 const f=p.fokus||{},events=Array.isArray(f.events)?f.events:[],c=box('Prüfungsereignisse');
 const metrics=el('div',undefined,'review-event-metrics');
 for(const [label,count] of [['Tab-/Fensterwechsel',f.wechsel??events.filter(e=>e.ereignis==='verlassen').length],['Einfügevorgänge',events.filter(e=>e.ereignis==='paste').length],['Einfügeversuche',events.filter(e=>e.ereignis==='paste_versuch').length],['Neuladen',events.filter(e=>e.ereignis==='reload').length],['Kopieren / Ausschneiden',events.filter(e=>['copy','cut'].includes(e.ereignis)).length],['Vollbild verlassen',events.filter(e=>e.ereignis==='vollbild_aus').length],['Fragen geöffnet',events.filter(e=>e.ereignis==='frage_geoeffnet').length]]){
  const b=el('div',undefined,'review-event-stat');b.append(el('strong',String(count)),el('span',label));metrics.append(b);
 }
 c.append(metrics);if(f.aktuelleFrage)c.append(el('p',(p.status==='laufend'?'Zuletzt gemeldete aktuelle Frage: ':'Zuletzt gemeldete Frage: ')+'#'+f.aktuelleFrage,'mut'));c.append(el('p','Browser-Ereignisse sind technische Hinweise und keine Täuschungsnachweise. Es werden keine Zwischenablageinhalte erfasst. Fehlende Ereignisse beweisen nicht, dass nichts geschehen ist.','mut'));
 const d=el('details',undefined,'review-event-log');d.append(el('summary','Ereignisprotokoll · '+events.length+' Einträge'));
 if(f.limit)d.append(el('p','Protokolllimit erreicht; weitere Ereignisse können fehlen.','mut'));
 if(!events.length)d.append(el('p','Keine aufgezeichneten Ereignisse.','mut'));
 else {const table=el('table');const tr=el('tr');for(const s of ['Zeit','Ereignis','Frage'])tr.append(el('th',s));const th=el('thead');th.append(tr);table.append(th);const body=el('tbody');for(const e of events){const r=el('tr');const qCell=el('td',e.frage?'#'+e.frage:'—');if(e.frage&&p.fragen?.[e.frage-1])qCell.title=p.fragen[e.frage-1].titel;r.append(el('td',date(e.am)),el('td',labels[e.ereignis]||String(e.ereignis)),qCell);body.append(r)}table.append(body);const wrap=el('div',undefined,'review-log-scroll');wrap.append(table);d.append(wrap);}
 c.append(d);return c;
}
function render(host,r,ctx){
 const p=r.pruefung,uid=Number(r.user),id=Number(p.id),first=r.korrekturRechte?.erst===true,second=r.korrekturRechte?.zweit===true;
 const override=r.verwaltung&&!first&&['erstkorrigiert','zweitkorrigiert','freigegeben'].includes(p.status);
 const q=p.fragen||[],max=q.reduce((n,x)=>n+Number(x.punkte),0);
 let mode='normal',active=0,filter='all',query='',aiRunning=false;
 const draft=q.map((x,i)=>({score:p.bewertung?.[i]?.punkte??p.automatisch?.[i]??(Number(x.punkte)===0?0:''),note:p.bewertung?.[i]?.notiz||'',suggestion:null,error:''}));
 const editable=()=>first||mode==='override',notesEditable=()=>first||second||mode==='override';
 const header=box(p.kandidat+' · '+p.titel,'review-head');const stage=el('div',ctx.states[p.status]||p.status,'review-stage');header.prepend(stage);
 const reviewer=n=>Number(n)>0?(ctx.reviewers.find(x=>Number(x.id)===Number(n))?.anzeigename||'Prüfer #'+n+' (nicht verfügbar)'):'Noch nicht zugeteilt';
 const meta=el('div',undefined,'review-meta');for(const [k,v] of [['Erstprüfer',reviewer(p.erst)],...(r.erstBearbeiter?[['Erstkorrektur durchgeführt von',reviewer(r.erstBearbeiter)]]:[]),['Zweitprüfer',reviewer(p.zweit)],['Beginn',date(p.start_am)],['Abgabe',date(p.abgabe_am)],['Bearbeitungsdauer',duration(p.start_am,p.abgabe_am)],['Zeitlimit',p.minuten+' min']]){const item=el('div');item.append(el('small',k),el('strong',v));meta.append(item)}header.append(meta);host.append(header);
 if(window.IDVExamRisk)host.append(window.IDVExamRisk.render(p));
 const summary=el('section',undefined,'review-summary');const totals=el('div',undefined,'review-total-grid');
 const kpis={};for(const [k,label] of [['points','Punkte aktuell'],['percent','Prozent'],['status','Voraussichtliches Ergebnis'],['open','Offene Bewertungen']]){const b=el('div',undefined,'review-kpi');const v=el('strong','—');kpis[k]=v;b.append(el('small',label),v);totals.append(b)}
 summary.append(totals);const threshold=el('p','Bestehensgrenze: '+fmt(p.grenze)+' % · Vorschau, bis die Korrektur verbindlich abgeschlossen wurde.','mut');summary.append(threshold);if(q.length)host.append(summary);
 const actions=el('div',undefined,'review-top-actions');header.append(actions);
 
 if(p.status==='freigegeben'&&!p.archiviert){actions.append(btn('Prüfung archivieren',()=>ctx.archive(p)));if(p.archivAb)header.append(el('p','Automatische Archivierung: '+date(p.archivAb)+' · danach nur Leitung zugriffsberechtigt.','mut'));}
 function runAction(action,body,feedback=null,button=null){return ctx.run(async()=>{if(button)button.disabled=true;if(feedback){feedback.textContent='Wird gespeichert …';feedback.dataset.error='false';}try{const result=await ctx.api('/'+id+'/'+action,{revision:Number(p.revision),...body});ctx.clean();await ctx.reload(id);if(result.link)ctx.link(result.link);ctx.message(action==='pruefer'&&result.zuteilung?.status==='abgegeben'?'Prüfung an '+reviewer(result.zuteilung.erst)+' zur Erstkorrektur zurückgegeben.':'Änderung gespeichert.');}catch(e){if(feedback){feedback.textContent=e.message;feedback.dataset.error='true';}throw e;}finally{if(button)button.disabled=false;}});}
 if(r.linkErneuern&&p.status==='bereit')actions.append(btn('Prüfungslink erneuern',()=>runAction('link',{})));
 
 
 if(p.status==='erstkorrigiert'&&!second){const notice=box('Zweitkorrektur · Zuständigkeit');notice.append(el('p',r.korrekturRechte?.eigeneErstkorrektur?'Du hast die Erstkorrektur durchgeführt. Die verbindliche Zweitkorrektur muss eine andere Person übernehmen. Leitungsberichtigungen bleiben möglich.':'Zuständig: '+reviewer(p.zweit)+'. Die Leitung kann die Prüferzuteilung ändern.'));host.append(notice);}
 if(r.verwaltung&&(first&&Number(p.erst)!==uid||second&&Number(p.zweit)!==uid))host.append(el('p','Du kannst diese Korrektur aufgrund deiner Leitungsberechtigung direkt durchführen. Dein Konto wird als tatsächlicher Bearbeiter protokolliert; die ursprüngliche Zuteilung bleibt erhalten.','mut'));
 let management=null;
 if(r.verwaltung&&p.status!=='annulliert'&&p.art!=='praxis'){
  const c=box('Prüfung verwalten','review-management');const d=management=el('details');d.append(el('summary','Prüfer wechseln / weitere Aktionen'));
  const eligible=n=>ctx.reviewers.some(x=>Number(x.id)===Number(n));
  const make=(id,label,optional)=>{const s=el('select');const placeholder=el('option',optional?'Noch nicht zugeteilt – bei Übergabe wählen':'Aktiven Erstprüfer auswählen');placeholder.value='';s.append(placeholder);for(const x of ctx.reviewers){const o=el('option',x.anzeigename+(Number(x.id)===uid?' (ich)':''));o.value=String(x.id);s.append(o);}s.value=eligible(id)?String(id):'';field(d,label,s);return s;};
  const a=make(p.erst,'Erstprüfer',false),b=make(p.zweit,'Zweitprüfer',true),reason=area('','Grund für die Änderung');reason.maxLength=1000;field(d,'Begründung',reason);
  const feedback=el('p','','review-action-feedback');feedback.setAttribute('role','status');
  const hint=el('p','','mut');d.append(hint);
  const canLeaveSecond=()=>['bereit','laufend','abgegeben'].includes(p.status)||Number(a.value)!==Number(p.erst);
  function options(){if(a.value&&a.value===b.value)b.value='';for(const o of (b.options||b.children))o.disabled=!!o.value&&o.value===a.value; // selecting the former second automatically frees the second assignment
   hint.textContent=canLeaveSecond()?'Ein neuer Zweitprüfer kann bei der Übergabe ausgewählt werden. Ein Wechsel des Erstprüfers öffnet die Erstkorrektur erneut.':'Die Zweitkorrektur benötigt einen anderen aktiven Prüfer.';
   if(!eligible(p.erst)||p.status==='erstkorrigiert'&&!eligible(p.zweit))d.open=true;
  }
  a.onchange=b.onchange=()=>{options();ctx.dirty()};
  const save=btn('Prüferwechsel speichern',()=>{
   const firstId=Number(a.value),secondId=Number(b.value||0);
   let error='';if(!firstId)error='Bitte einen aktiven Erstprüfer auswählen.';else if(!secondId&&!canLeaveSecond())error='Bitte einen Zweitprüfer auswählen oder den Erstprüfer wechseln.';else if(!reason.value.trim())error='Bitte den Grund für den Prüferwechsel eingeben.';else if(firstId===Number(p.erst)&&secondId===Number(p.zweit))error='Keine Änderung der Prüferzuteilung.';
   if(error){feedback.textContent=error;feedback.dataset.error='true';return;}
   if(confirm('Prüferzuteilung ändern? '+(firstId!==Number(p.erst)&&['erstkorrigiert','zweitkorrigiert','freigegeben'].includes(p.status)?'Die Prüfung geht automatisch an die Erstkorrektur zurück.':'Antworten und vorhandene Bewertungen bleiben erhalten.')+' Ungespeicherte Eingaben werden verworfen.'))runAction('pruefer',{erst:firstId,zweit:secondId,notiz:reason.value},feedback,save);
  },'p');
  d.append(save,feedback);options();
  if(r.leitung){const cancel=btn('Prüfung annullieren',()=>{const why=prompt('Begründung für die Annullierung:');if(why?.trim()&&confirm('Prüfung wirklich annullieren? Dies beendet den Vorgang.'))runAction('annullieren',{notiz:why},feedback,cancel);},'danger');const danger=el('div',undefined,'review-secondary-actions');danger.append(cancel);d.append(danger);}
  c.append(d);host.append(c);
 }
 const lastCorrection=(p.protokoll||[]).slice().reverse().find(e=>(e.aktion==='korrektur'&&(e.stufe==='erst'||e.zurueck===true))||(e.aktion==='berichtigen'&&e.zurueck===true)||e.aktion==='wiedereroeffnen'||(['pruefer','zweitpruefer','pruefer_automatisch'].includes(e.aktion)&&e.zurueck===true));
 const returned=p.status==='abgegeben'&&lastCorrection?.zurueck===true?lastCorrection:null;
 const changedQuestions=new Map((returned?.aenderungen||[]).map(x=>[Number(x.frage)-1,x]));
 if(returned){
  const notice=box(returned.aktion==='pruefer_automatisch'?'Automatisch zurück in der Erstkorrektur':returned.aktion==='berichtigen'?'Leitungsberichtigung · Zur Erstkorrektur zurückgegeben':'Zur Erstkorrektur zurückgegeben','review-return-notice');
  notice.append(el('p','Von '+(returned.user?reviewer(returned.user):'System')+' · '+date(returned.am),'mut'),el('p',returned.notiz||'Keine Begründung hinterlegt'));if(returned.aktion==='pruefer_automatisch')notice.append(el('p','Jetzt zuständig: '+reviewer(p.erst)+'. Die vorhandene Erstbewertung bleibt erhalten. Bei der Übergabe bitte einen anderen Zweitprüfer auswählen.','mut'));
  if(returned.aktion==='berichtigen'){
   notice.append(el('strong','Gesamtpunkte: '+(returned.vorher?.ergebnis??'offen')+' → '+(returned.nachher?.ergebnis??'offen')));
   if(!changedQuestions.size)notice.append(el('p','Keine Einzelbewertung geändert; erneute Prüfung mit Begründung angefordert.','mut'));
   for(const [i,x] of changedQuestions){
    const row=el('div',undefined,'review-return-change');
    row.append(btn('Frage '+(i+1)+' · '+(q[i]?.titel||''),()=>{filter='all';query='';sel.value='all';search.value='';active=i;renderQuestion();refresh();content.scrollIntoView({block:'start',behavior:'smooth'});},''),el('p','Punkte: '+(x.vorher.punkte??'offen')+' → '+x.nachher.punkte));
    if(x.vorher.notiz!==x.nachher.notiz)row.append(el('p','Vorher: '+(x.vorher.notiz||'—')),el('p','Nachher: '+(x.nachher.notiz||'—')));
    notice.append(row);
   }
  }
  host.append(notice);
 }
 const eventDetails=el('details',undefined,'box review-extra');eventDetails.append(el('summary','Prüfungsereignisse anzeigen'),eventsPanel(p));host.append(eventDetails);
 if(!q.length){host.append(box('Antworten werden erst nach Abgabe angezeigt'));return;}
 const layout=el('div',undefined,'review-layout'),side=box('Fragen','review-sidebar'),content=el('div',undefined,'review-content');layout.append(side,content);host.append(layout);
 const search=el('input');search.type='search';search.placeholder='Frage suchen …';const sel=el('select');for(const [k,v] of [['all','Alle Fragen'],['open','Nur offene Bewertungen'],['text','Nur Freitext'],['ai','Mit KI-Vorschlag']]){const o=el('option',v);o.value=k;sel.append(o)}side.append(search,sel);
 const modernTools=el('div',undefined,'review-modern-tools'),modernLabel=el('p','','review-modern-label'),modernProgress=el('progress');
 modernProgress.max=q.length;modernProgress.setAttribute('aria-label','Gültig bewertete Fragen');
 const nextOpen=btn('Zur nächsten offenen Bewertung',()=>{
  if(!editable())return;
  const i=nextOpenIndex(q,draft.map(d=>d.score),p.grenze,active);if(i<0)return;
  active=i;filter='all';query='';sel.value='all';search.value='';renderQuestion();refresh();
  const heading=content.querySelector('h2');if(heading){heading.tabIndex=-1;heading.focus();}
 },'review-next-open');
 modernTools.append(modernLabel,modernProgress,nextOpen);side.append(modernTools);
 const grid=el('div',undefined,'review-question-grid');side.append(grid);const legend=el('p','Offen · bewertet · aktuelle Frage'+(changedQuestions.size?' · * durch Leitung berichtigt':''),'mut');side.append(legend);
 const aiBox=el('div',undefined,'review-ai-controls'),aiStatus=el('p','','mut');aiStatus.setAttribute('role','status');
 const aiEnabled=Boolean(r.kiBereit&&(first||override)&&p.status==='abgegeben');
 function canAI(i){return aiEnabled&&q[i].typ==='text'&&!(q[i].bilder||[]).length&&String(q[i].muster||'').trim()!=='';}
 async function requestAI(indices){
  if(aiRunning)return;if(!indices.length){aiStatus.textContent='Keine weiteren geeigneten Fragen vorhanden.';return;}if(!confirm('GroqCloud-Vorkorrektur starten? Frage, Kontext, Musterlösung, Antwort und anonymisierte Punktevergleiche werden an GroqCloud gesendet. Bitte keine personenbezogenen Daten übermitteln. Du prüfst jeden Vorschlag selbst.'))return;
  aiRunning=true;ctx.dirty();aiStatus.textContent='KI-Vorschläge werden geladen …';let done=0,errors=0,limited=false;
  try{for(const i of indices){if(!host.isConnected)break;aiStatus.textContent='KI-Vorkorrektur '+(done+errors+1)+' / '+indices.length;try{const v=await ctx.api('/'+id+'/ki',{groq:true,revision:Number(p.revision),frage:i});draft[i].suggestion=v.vorschlag;draft[i].error='';done++;ctx.dirty();}catch(e){draft[i].error=e.message;errors++;if([429,409,503,403,502].includes(e.status)){limited=e.status===429;renderQuestion();refresh();break;}}if(host.isConnected){renderQuestion();refresh();}}}finally{aiRunning=false;aiStatus.textContent=done+' Vorschläge erstellt · '+errors+' fehlgeschlagen. '+(limited?'KI-Nutzungslimit erreicht. Später fortsetzen. ':'')+'Vorschläge einzeln prüfen und übernehmen.';}
 }
 if(first){const aiButton=btn('KI-Vorkorrektur starten',()=>requestAI(q.map((_,i)=>i).filter(i=>canAI(i)&&!draft[i].suggestion)),'p');aiButton.disabled=!aiEnabled;aiBox.append(aiButton,aiStatus);if(!r.kiBereit){aiStatus.textContent='GroqCloud ist noch nicht aktiviert. Manuelle Korrektur verfügbar.';if(ctx.configure)aiBox.append(btn('KI-Verbindung einrichten',ctx.configure,''));}else if(!aiEnabled)aiStatus.textContent='KI-Vorschläge sind nur während der Erstkorrektur verfügbar.';side.append(aiBox);}
 function matches(i){const x=q[i];return (filter==='all'||filter==='open'&&draft[i].score===''||filter==='text'&&x.typ==='text'||filter==='ai'&&draft[i].suggestion)&&String(x.titel||'').toLocaleLowerCase('de-DE').includes(query.toLocaleLowerCase('de-DE'));}
 function refresh(){
  const s=scoreSummary(q,draft.map(x=>x.score),p.grenze);kpis.points.textContent=fmt(s.total)+' / '+fmt(s.max);kpis.percent.textContent=fmt(s.percent)+' %';kpis.status.textContent=(s.open?'Vorläufig: ':'')+(s.passed?'Bestanden':'Nicht bestanden');kpis.status.dataset.pass=String(s.passed);kpis.open.textContent=s.open+' / '+q.length;
  modernProgress.value=q.length-s.open;modernLabel.textContent=(q.length-s.open)+' von '+q.length+' gültig bewertet';nextOpen.disabled=!editable()||s.open===0;
  grid.replaceChildren();q.forEach((x,i)=>{if(!matches(i))return;const b=btn(String(i+1),()=>{active=i;renderQuestion();refresh();},'review-question-button');b.dataset.done=String(draft[i].score!=='');b.dataset.active=String(i===active);if(changedQuestions.has(i)){b.dataset.corrected='true';b.textContent=String(i+1)+'*';}b.title='Frage '+(i+1)+' · '+x.titel;b.setAttribute('aria-label','Frage '+(i+1)+(draft[i].score===''?' offen':' bewertet'));grid.append(b)});
 }
 function changed(){ctx.dirty();refresh();}
 search.oninput=()=>{query=search.value;refresh()};sel.onchange=()=>{filter=sel.value;refresh()};
 function renderQuestion(){
  content.replaceChildren();const x=q[active],d=draft[active],i=active;const c=box('Frage '+(i+1)+' von '+q.length);
  const head=el('div',undefined,'review-question-heading');head.append(el('span',x.typ==='text'?'FREITEXT':x.typ==='multiple'?'MULTIPLE CHOICE':x.typ==='single'?'SINGLE CHOICE':'BEWERTUNGSKRITERIUM'),el('strong',fmt(x.punkte)+' Punkte'));c.append(head,el('h2',x.titel));
  if(x.kontext){const con=el('details');con.append(el('summary','Abschnitt / Zusatzinformationen'),el('p',x.kontext));c.append(con)}
  (x.bilder||[]).forEach(src=>image(c,src));
  const comparison=el('div',undefined,'review-comparison'),answer=el('section',undefined,'review-answer'),solution=el('section',undefined,'review-solution');answer.append(el('h4','Antwort des Prüflings'));solution.append(el('h4','Musterlösung / Bewertungskriterien'));
  const a=p.antworten?.[i];if(Array.isArray(a)&&['single','multiple'].includes(x.typ)){for(const [j,opt] of (x.optionen||[]).entries()){const row=el('div',undefined,'review-choice');row.append(el('span',(a.includes(j)?'☑ ':'☐ ')+opt));if(a.includes(j))row.dataset.selected='true';image(row,x.optionBilder?.[j]);answer.append(row);}if(!a.length)answer.append(el('p','Keine Antwort ausgewählt.','mut'))}
  else answer.append(el('p',x.typ==='praxis'?'Manuelle Bewertung':String(a??'').trim()||'Keine Antwort abgegeben.'));
  solution.append(el('p',[x.muster,...(x.richtig||[]).map(j=>x.optionen?.[j])].filter(Boolean).join('\n')||'Keine Musterlösung hinterlegt.'));
  if(x.feedback&&x.feedback!==x.muster){const more=el('details');more.append(el('summary','Originales Bewertungsfeedback'),el('p',x.feedback));solution.append(more)}
  comparison.append(answer,solution);c.append(comparison);
  if(p.automatisch?.[i]!==null&&p.automatisch?.[i]!==undefined)c.append(el('p','Automatische Auswahlbewertung: '+fmt(p.automatisch[i])+' / '+fmt(x.punkte)+' Punkte','review-automatic'));
  if(canAI(i)||d.suggestion||d.error){const panel=el('section',undefined,'review-ai');const actions=el('div',undefined,'review-ai-actions');panel.append(el('h4','KI-Vorschlag'));if(d.suggestion){panel.append(el('strong',fmt(d.suggestion.punkte)+' / '+fmt(x.punkte)+' Punkte'),el('p',d.suggestion.begruendung));
   const count=Number(d.suggestion.lernbeispiele)||0;
   const refs=count===0?'Keine passenden Lernreferenzen':count===1?'1 passende Lernreferenz':count+' passende Lernreferenzen';
   const meta=el('div',undefined,'review-ai-meta');
   if(d.suggestion.modell)meta.append(el('span',d.suggestion.modell.replace(/^openai\//,'').toUpperCase()));
   meta.append(el('small',refs));
   panel.append(meta);
   const use=btn('Vorschlag übernehmen',()=>{if(!editable())return;d.score=d.suggestion.punkte;d.note=[d.note,'GroqCloud-Vorschlag (geprüft): '+d.suggestion.begruendung].filter(Boolean).join('\n').slice(0,4000);changed();renderQuestion();},'p');use.disabled=!editable();actions.append(use)}else panel.append(el('p',d.error||'Noch kein Vorschlag vorhanden.','mut'));if(canAI(i)){const b=btn(d.suggestion?'Neu bewerten':'KI-Vorschlag für diese Frage',()=>requestAI([i]));b.disabled=aiRunning;actions.append(b)}if(actions.childElementCount)panel.append(actions);c.append(panel)}
  if(changedQuestions.has(i)){const correction=changedQuestions.get(i),n=el('section',undefined,'review-return-change');n.append(el('strong','Durch die Leitung berichtigt'),el('p','Punkte: '+(correction.vorher.punkte??'offen')+' → '+correction.nachher.punkte));if(correction.vorher.notiz!==correction.nachher.notiz)n.append(el('p','Vorher: '+(correction.vorher.notiz||'—')),el('p','Nachher: '+(correction.nachher.notiz||'—')));c.append(n);}
  const grading=el('div',undefined,'review-grading');const score=el('input');score.type='number';score.min='0';score.max=String(x.punkte);score.step='0.01';score.value=d.score;score.disabled=!editable();score.oninput=()=>{d.score=score.value;changed()};field(grading,'Vergebene Punkte (max. '+fmt(x.punkte)+')',score);
  const note=area(d.note,'Korrekturvermerk …');note.maxLength=4000;note.disabled=!notesEditable();note.oninput=()=>{d.note=note.value;changed()};field(grading,'Korrekturvermerk',note);c.append(grading);
  const nav=el('div',undefined,'review-question-actions');const prev=btn('← Vorherige Frage',()=>{active--;renderQuestion();refresh()});prev.disabled=i===0;const next=btn('Nächste Frage →',()=>{active++;renderQuestion();refresh()},'p');next.disabled=i===q.length-1;nav.append(prev,next);content.append(c,nav);
 }
 const bottom=box(first?'Erstkorrektur abschließen':second?'Zweitkorrektur abschließen':p.status==='zweitkorrigiert'?'Ergebnis freigeben':'Bewertungsstand','review-finish');
 const overall=area('','Optionaler Gesamtvermerk oder Begründung für die Rückgabe');overall.maxLength=4000;
 const why=area('','Grund der Berichtigung / Rückgabe');why.maxLength=4000;
 function collect(){const s=scoreSummary(q,draft.map(x=>x.score),p.grenze);if(s.open){const i=draft.findIndex((d,j)=>scoreSummary([q[j]],[d.score],p.grenze).open);if(i>=0){active=i;renderQuestion();refresh();}throw Error('Noch '+s.open+' unvollständige oder ungültige Bewertungen.');}return draft.map(d=>({punkte:Number(d.score),notiz:d.note}));}
 const finishStatus=el('p','','review-action-feedback');finishStatus.setAttribute('role','status');
 const normalActions=el('div',undefined,'review-finish-actions'),correctionActions=el('div',undefined,'review-finish-actions');correctionActions.hidden=true;
 bottom.append(normalActions,correctionActions,finishStatus);
 const showFinish=(text,error=false)=>{finishStatus.textContent=text;finishStatus.dataset.error=String(error);};
 let saving=false;
 function submit(action,body){if(saving)return;ctx.run(async()=>{saving=true;showFinish('Wird gespeichert …');try{const payload=body();const saved=await ctx.api('/'+id+'/'+action,{revision:Number(p.revision),...payload});if(action==='korrektur'&&first&&!payload.zurueck&&Number(saved.zuteilung?.zweit)!==payload.zweit)throw Error('Gespeicherte Prüferzuteilung konnte nicht bestätigt werden. Bitte neu laden.');ctx.clean();if(!r.verwaltung&&action==='korrektur')await ctx.afterHandoff();else await ctx.reload(id);ctx.message((action==='berichtigen'||action==='wiedereroeffnen'||payload.zurueck)?'An '+reviewer(saved.zuteilung?.erst)+' zur Erstkorrektur zurückgegeben.':action==='korrektur'&&second?'Zweitkorrektur abgeschlossen. Ergebnis wartet auf Freigabe.':action==='korrektur'&&first?'Erstkorrektur an '+reviewer(saved.zuteilung.zweit)+' übergeben.':action==='freigabe'?'Ergebnis freigegeben.':'Bewertung gespeichert.');}catch(e){showFinish(e.message,true);throw e;}finally{saving=false;}});}
 if(first||second){
  field(normalActions,second?'Gesamtvermerk / Rückgabegrund':'Gesamtvermerk (optional)',overall);overall.oninput=()=>ctx.dirty();
 }
 function handoff(){
   let scores;try{scores=collect();}catch(e){showFinish(e.message,true);return;}
   const modal=el('dialog',undefined,'review-handoff-dialog');modal.setAttribute('aria-label','Erstkorrektur übergeben');
   const target=el('select');const placeholder=el('option','Bitte Zweitprüfer auswählen');placeholder.value='';target.append(placeholder);
   for(const x of ctx.reviewers){if([uid,Number(p.erst)].includes(Number(x.id)))continue;const o=el('option',x.anzeigename+' · DN '+(x.dienstnummer??'—'));o.value=String(x.id);target.append(o);}
   target.value='';
   modal.append(el('h2','Erstkorrektur übergeben'),el('p',p.kandidat+' · '+p.titel,'mut'),el('p','Die Zweitkorrektur muss durch eine andere Person erfolgen.','mut'));field(modal,'Zweitprüfer',target);
   const actions=el('div',undefined,'review-handoff-actions'),confirmButton=btn('Verbindlich übergeben',()=>{if(!target.value)return;const chosen=Number(target.value);modal.close();submit('korrektur',()=>({notiz:overall.value,bewertung:scores,zweit:chosen}));},'p');
   confirmButton.disabled=!target.value;target.onchange=()=>{confirmButton.disabled=!target.value;};
   actions.append(btn('Abbrechen',()=>modal.close()),confirmButton);modal.append(actions);
   modal.addEventListener('close',()=>modal.remove(),{once:true});host.append(modal);modal.showModal();target.focus();
 }
 if(first)normalActions.append(btn('An Zweitprüfer übergeben',handoff,'p'));
 if(second){
   normalActions.append(btn('Zweitkorrektur abschließen · zur Freigabe',()=>submit('korrektur',()=>({notiz:overall.value,bestaetigen:true,vermerke:draft.map(d=>d.note)})),'p'));
   normalActions.append(btn('An Erstkorrektur zurückgeben',()=>{if(!overall.value.trim()){showFinish('Bitte die beanstandete Bewertung im Gesamtvermerk begründen.',true);overall.focus();return;}if(confirm('Prüfung an '+reviewer(r.rueckgabeZiel??r.erstBearbeiter??p.erst)+' zurückgeben? Antworten und bisherige Bewertung bleiben erhalten.'))submit('korrektur',()=>({notiz:overall.value,zurueck:true}));}));
 }
 if(p.status==='zweitkorrigiert'){normalActions.append(el('p',r.leitung?'Beide Korrekturen abgeschlossen. Das Ergebnis kann verbindlich freigegeben werden.':'Beide Korrekturen abgeschlossen. Die Freigabe erfolgt durch die Ausbildungsleitung.','mut'));if(r.leitung)normalActions.append(btn('Ergebnis freigeben',()=>{if(confirm('Endgültiges Ergebnis freigeben?'))submit('freigabe',()=>({}));},'p'));}
 let overrideOriginal=null;
 function activateOverride(){
   overrideOriginal=draft.map(d=>({...d}));mode='override';normalActions.hidden=true;correctionActions.hidden=false;showFinish('');ctx.dirty();renderQuestion();refresh();content.scrollIntoView({block:'start',behavior:'smooth'});
 }
 function cancelOverride(){
   if(!confirm('Ungespeicherte Berichtigungen verwerfen?'))return;
   overrideOriginal?.forEach((value,i)=>Object.assign(draft[i],value));mode='normal';normalActions.hidden=false;correctionActions.hidden=true;why.value='';showFinish('');renderQuestion();refresh();
 }
 if(override){
   const startOverride=btn('Bewertung berichtigen',activateOverride);normalActions.append(startOverride);
   correctionActions.append(el('strong','Berichtigungsmodus · Geänderte Punkte prüfen'),el('p','Die normale Freigabe ist in diesem Modus ausgeblendet. Beim Speichern wird die Prüfung zur Erstkorrektur zurückgegeben.','mut'));
   field(correctionActions,'Begründung (Pflicht)',why);why.oninput=()=>ctx.dirty();
   correctionActions.append(btn('Berichtigung speichern & zurückgeben',()=>{
     if(!why.value.trim()){showFinish('Bitte die Berichtigung begründen.',true);why.focus();return;}
     if(!Number(r.leitungRueckgabeZiel)){showFinish('Bitte zuerst einen aktiven Erstprüfer zuteilen.',true);return;}
     if(confirm('Bewertung speichern und an '+reviewer(r.leitungRueckgabeZiel)+' zur Erstkorrektur zurückgeben?'))submit('berichtigen',()=>({notiz:why.value,bewertung:collect(),zurueck:true}));
   },'p'),btn('Abbrechen',cancelOverride));
 }
 if(first||second||override||p.status==='zweitkorrigiert')host.append(bottom);
 const history=box('Änderungsverlauf');const h=el('details');h.append(el('summary',(p.protokoll||[]).length+' Einträge anzeigen'));for(const e of p.protokoll||[]){h.append(el('p',date(e.am)+' · '+e.aktion+' · '+(e.user?reviewer(e.user):'System')+(e.notiz?' · '+e.notiz:'')+(e.prueferNachher?' · Erstprüfer: '+reviewer(e.prueferVorher.erst)+' → '+reviewer(e.prueferNachher.erst)+' · Zweitprüfer: '+reviewer(e.prueferVorher.zweit)+' → '+reviewer(e.prueferNachher.zweit)+' · '+e.prueferVorher.status+' → '+e.prueferNachher.status:e.zweitNachher?' · Zweitprüfer: '+reviewer(e.zweitVorher)+' → '+reviewer(e.zweitNachher):'')));if(e.vorher&&e.nachher){const d=el('details');d.append(el('summary','Bewertungsänderung: '+(e.vorher.ergebnis??'offen')+' → '+(e.nachher.ergebnis??'offen')+' Punkte'));for(let i=0;i<Math.max(e.vorher.bewertung?.length||0,e.nachher.bewertung?.length||0);i++){const a=e.vorher.bewertung?.[i],b=e.nachher.bewertung?.[i];if(JSON.stringify(a)!==JSON.stringify(b))d.append(el('p','Frage '+(i+1)+': '+(a?.punkte??'offen')+' → '+(b?.punkte??'offen')+' Punkte · '+(a?.notiz||'—')+' → '+(b?.notiz||'—')));}h.append(d)}}history.append(h);host.append(history);renderQuestion();refresh();
}
window.IDVReview={render,scoreSummary,duration,nextOpenIndex};
})();
