(()=>{'use strict';
const root=document.getElementById('survey'),status=document.getElementById('status'),token=location.hash.slice(1),title=document.getElementById('title'),state=document.getElementById('state');
function el(tag,text,cls){const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x}
function random(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('')}
let participant=random();if(/^[a-f0-9]{64}$/.test(token))try{const key='idv-survey-'+token;const old=localStorage.getItem(key);if(old&&/^[a-f0-9]{64}$/.test(old))participant=old;else localStorage.setItem(key,participant)}catch{}
async function call(action,data={}){const r=await fetch('/api/umfrage-gast/'+action,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,teilnahme:participant,...data})});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'Die Anfrage konnte nicht verarbeitet werden (HTTP '+r.status+').');return j}
function message(text='',error=false){status.textContent=text;status.hidden=!text;status.classList.toggle('error',error)}
function badge(text,style=''){state.textContent=text;state.className='pill '+style}
function lock(){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.7');svg.setAttribute('aria-hidden','true');for(const [tag,attrs] of [['rect',{x:5,y:10,width:14,height:11,rx:2}],['path',{d:'M8 10V7a4 4 0 0 1 8 0v3M12 14v3'}]]){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);svg.append(n)}return svg}
function sectionHead(number,heading,sub){const head=el('div',undefined,'section-head'),copy=el('div');copy.append(el('h2',heading));if(sub)copy.append(el('p',sub));head.append(el('span',number,'section-num'),copy);return head}
function inline(parent,text){const parts=String(text).split(/(\*\*[^*\n]+\*\*)/g);for(const part of parts){if(part.startsWith('**')&&part.endsWith('**')&&part.length>4)parent.append(el('strong',part.slice(2,-2)));else parent.append(document.createTextNode(part))}}
function renderDescription(target,raw){
 const lines=String(raw||'').replace(/\r\n?/g,'\n').split('\n');let paragraph=[],list=null,listType='';
 function flush(){if(paragraph.length){const p=el('p');inline(p,paragraph.join('\n'));target.append(p);paragraph=[]}list=null;listType=''}
 for(const line of lines){const v=line.trim();if(!v){flush();continue}
  const header=v.match(/^#{1,6}\s+(.+)$/)||v.match(/^\*\*([^*]+)\*\*$/);
  if(header||(/^[^:]{1,65}:$/.test(v)&&!/^https?:/.test(v))){flush();target.append(el('h3',header?header[1]:v));continue}
  const bullet=v.match(/^[-*•]\s+(.+)$/),ordered=v.match(/^\d+[.)]\s+(.+)$/);
  if(bullet||ordered){if(paragraph.length)flush();const tag=bullet?'ul':'ol';if(!list||listType!==tag){list=el(tag);listType=tag;target.append(list)}const li=el('li');inline(li,(bullet||ordered)[1]);list.append(li);continue}
  list=null;listType='';paragraph.push(line);
 }flush();if(!target.childNodes.length)target.append(el('p','Keine weiteren Informationen zur Stelle hinterlegt.'));
}
function terminal(heading,description,kind){message();const card=el('section',undefined,'card state-card');card.append(el('div',kind==='success'?'✓':'—','state-icon '+(kind==='success'?'':'closed')),el('h2',heading),el('p',description));root.replaceChildren(card);if(kind==='error'){const b=el('button','Erneut versuchen','secondary');b.type='button';b.onclick=()=>location.reload();card.append(b)}}
function done(){badge('Bewerbung eingegangen','open');terminal('Vielen Dank für deine Bewerbung!','Deine Bewerbung wurde erfolgreich übermittelt. Der Leitungsdienst und die Administratoren können sie jetzt bearbeiten. Du kannst diese Seite schließen.','success');window.scrollTo({top:0,behavior:'auto'})}
function questionLabel(field,label,required,index){const legend=el('legend');if(index!==null)legend.append(el('span',String(index+1).padStart(2,'0'),'question-num'));legend.append(document.createTextNode(label),el('span',required?' *':'Optional',required?'required':'optional'));field.append(legend)}
function factsLine(parent,label,value){const d=el('div');d.append(el('dt',label),el('dd',value));parent.append(d)}
function render(s){
 const layout=el('div',undefined,'layout'),primary=el('div',undefined,'primary'),side=el('aside',undefined,'side');layout.append(primary,side);root.replaceChildren(layout);
 const overview=el('section',undefined,'card');overview.append(sectionHead('01','Über die Position','Aufgaben, Anforderungen und weitere Informationen'));const description=el('div',undefined,'description');renderDescription(description,s.beschreibung);overview.append(description);primary.append(overview);
 const application=el('section',undefined,'card');application.id='bewerbungsformular';application.append(sectionHead('02','Deine Bewerbung','Bitte fülle die erforderlichen Felder mit deinen IC-Daten aus.'));const form=el('form');application.append(form);primary.append(application);
 const facts=el('section',undefined,'card');facts.append(el('h2','Auf einen Blick'));const dl=el('dl',undefined,'facts');factsLine(dl,'Ausschreibung','Intern · Polizei');factsLine(dl,'Bewerbungsstatus','Geöffnet');factsLine(dl,'Bewerbungsfragen',String(s.fragen.length));facts.append(dl,el('div',undefined,'rule'));const progressHead=el('div',undefined,'progress-head'),progressCount=el('strong','0 %');progressHead.append(el('span','Pflichtfelder ausgefüllt'),progressCount);const track=el('div',undefined,'progress-track'),fill=el('div',undefined,'progress-fill');track.setAttribute('role','progressbar');track.setAttribute('aria-label','Pflichtfelder ausgefüllt');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');track.append(fill);const progressText=el('p','','progress-label');facts.append(progressHead,track,progressText);const jump=el('a','Zum Bewerbungsformular ↓','primary-btn');jump.href='#bewerbungsformular';jump.onclick=e=>{e.preventDefault();application.scrollIntoView({block:'start'});form.querySelector('input,textarea')?.focus({preventScroll:true})};facts.append(jump);side.append(facts);
 const safe=el('section',undefined,'card privacy-card');safe.append(el('h2','Vertrauliche Bearbeitung'),el('p','Deine Angaben sind nur für den Leitungsdienst und Administratoren im Panel einsehbar. Es ist kein Panel-Login erforderlich.'));side.append(safe);
 const fields=[];let name=null;const needName=s.namensmodus==='required';
 if(needName||s.namensmodus==='optional'){const b=el('fieldset');questionLabel(b,'Vor- und Nachname (IC)',needName,null);name=el('input',undefined,'control');name.type='text';name.id='app-name';name.maxLength=160;name.required=needName;name.autocomplete='off';name.placeholder='Dein IC-Vor- und Nachname';name.setAttribute('aria-label','Vor- und Nachname (IC)');b.append(name,el('p','Bitte verwende deinen Namen aus dem Polizeidienst.','field-hint'));form.append(b)}
 s.fragen.forEach((q,i)=>{const b=el('fieldset');questionLabel(b,q.titel,q.pflicht,i);const controls=[];
 if(q.typ==='text'){const compact=/^(?:(?:deine?r?|aktueller?|derzeitiger?)\s+)?(?:dienstnummer|dienstgrad|rang|personalnummer)[\s?:.]*$/i.test(q.titel.trim());const x=el(compact?'input':'textarea',undefined,'control');if(compact)x.type='text';else x.rows=4;x.id='app-q-'+i;x.maxLength=1000;x.required=q.pflicht;x.placeholder=compact?'Hier eintragen …':'Deine Antwort …';x.setAttribute('aria-label',q.titel);b.append(x);controls.push(x);if(!compact){const count=el('div','0 / 1000','counter');x.addEventListener('input',()=>count.textContent=x.value.length+' / 1000');b.append(count)}}
 else{const choices=el('div',undefined,'choices');q.optionen.forEach((o,j)=>{const l=el('label',undefined,'choice'),x=el('input');x.type=q.typ==='single'?'radio':'checkbox';x.name='q'+i;x.value=j;if(q.typ==='single')x.required=q.pflicht;l.append(x,el('span',o));choices.append(l);controls.push(x)});b.append(choices);if(q.typ==='multi')b.append(el('p','Mehrere Antworten möglich.','field-hint'))}
 fields.push(controls);form.append(b)});
 const privacy=el('div',undefined,'privacy');privacy.append(lock(),el('p','Deine Bewerbung wird intern und vertraulich bearbeitet. Bitte gib ausschließlich IC-Daten an. Mehrfachbewerbungen werden pro Browser erschwert.'));form.append(privacy);
 const error=el('div',undefined,'notice error');error.hidden=true;error.setAttribute('role','alert');form.append(error);
 const submitRow=el('div',undefined,'submit-row'),submit=el('button','Bewerbung verbindlich absenden →','primary-btn');submit.type='submit';submitRow.append(el('p','* Pflichtfelder müssen ausgefüllt sein.'),submit);form.append(submitRow);
 const answers=()=>s.fragen.map((q,i)=>q.typ==='text'?fields[i][0].value:fields[i].filter(x=>x.checked).map(x=>Number(x.value)));
 const filled=a=>typeof a==='string'?Boolean(a.trim()):a.length>0;
 function progress(){const values=answers();let total=needName?1:0,done=needName&&name.value.trim()?1:0;s.fragen.forEach((q,i)=>{if(q.pflicht){total++;if(filled(values[i]))done++}});const pct=total?Math.round(done/total*100):100;fill.style.width=pct+'%';track.setAttribute('aria-valuenow',String(pct));progressCount.textContent=pct+' %';progressText.textContent=done+' von '+total+' Pflichtfeldern ausgefüllt'}
 form.addEventListener('input',progress);form.addEventListener('change',progress);progress();
 function showError(text,control){error.textContent=text;error.hidden=false;if(control)control.focus();else error.scrollIntoView({block:'nearest'})}
 form.onsubmit=async e=>{e.preventDefault();error.hidden=true;const values=answers();
 if(needName&&!name.value.trim()){showError('Bitte gib deinen IC-Namen ein.',name);return}
 for(let i=0;i<s.fragen.length;i++){if(s.fragen[i].pflicht&&!filled(values[i])){showError('Bitte beantworte Frage '+(i+1)+'.',fields[i][0]);return}}
 submit.disabled=true;submit.textContent='Bewerbung wird übermittelt …';try{await call('abgeben',{antworten:values,name:name?.value.trim()||''});done()}catch(e){showError(e.message);submit.disabled=false;submit.textContent='Bewerbung verbindlich absenden →'}};
}
async function start(){
 if(!/^[a-f0-9]{64}$/.test(token))throw Error('Dieser Bewerbungslink ist ungültig.');
 const s=await call('status');if(s.art!=='bewerbung'){if(s.art==='umfrage'){location.replace('/umfrage.html#'+token);return}throw Error('Dieser Link gehört zu keiner Stellenausschreibung.')}
 title.textContent=s.titel;document.title=s.titel+' · Polizei Identity Valley';message();
 if(s.abgegeben){done();return}if(!s.offen){badge('Ausschreibung geschlossen','closed');terminal('Bewerbungsphase beendet','Für diese Position werden derzeit keine weiteren Bewerbungen entgegengenommen.','closed');return}
 badge('Bewerbungen geöffnet','open');render(s);
}
document.querySelector('.skip')?.addEventListener('click',e=>{e.preventDefault();const main=document.getElementById('main');main.setAttribute('tabindex','-1');main.focus();main.scrollIntoView({block:'start'})});
start().catch(e=>{badge('Nicht verfügbar','closed');terminal('Ausschreibung nicht verfügbar',e.message,'error')});
})();