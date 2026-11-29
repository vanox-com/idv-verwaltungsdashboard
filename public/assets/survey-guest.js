(()=>{'use strict';
const root=document.getElementById('survey'),status=document.getElementById('status'),token=location.hash.slice(1);
function el(tag,text){const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x}
function random(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('')}
let participant=random();try{const key='idv-survey-'+token;const old=localStorage.getItem(key);if(old&&/^[a-f0-9]{64}$/.test(old))participant=old;else localStorage.setItem(key,participant)}catch{}
async function call(action,data={}){const r=await fetch('/api/umfrage-gast/'+action,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,teilnahme:participant,...data})});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'HTTP '+r.status);return j}
function done(){root.replaceChildren(el('h2','Vielen Dank für deine Teilnahme!'),el('p','Deine Antworten wurden gespeichert.'));status.textContent=''}
async function start(){
 if(!/^[a-f0-9]{64}$/.test(token))throw Error('Ungültiger Umfragelink.');
 const s=await call('status');document.getElementById('title').textContent=s.titel;root.replaceChildren();if(s.abgegeben){done();return}if(!s.offen){root.append(el('h2','Diese Umfrage ist geschlossen.'));return}
 root.append(el('p',s.beschreibung));const form=el('form');root.append(form);const fields=[];
 s.fragen.forEach((q,i)=>{const b=el('fieldset');b.append(el('legend',(i+1)+'. '+q.titel+(q.pflicht?' *':'')));const controls=[];
 if(q.typ==='text'){const x=el('textarea');x.rows=4;x.maxLength=1000;x.required=q.pflicht;b.append(x);controls.push(x)}
 else q.optionen.forEach((o,j)=>{const l=el('label'),x=el('input');x.type=q.typ==='single'?'radio':'checkbox';x.name='q'+i;x.value=j;if(q.typ==='single')x.required=q.pflicht;l.append(x,document.createTextNode(' '+o));b.append(l);controls.push(x)});
 fields.push(controls);form.append(b)});
 const submit=el('button','Antworten absenden');submit.type='submit';form.append(el('p','* Pflichtfrage · Die Umfrage speichert keine Namen oder Konten. Mehrfachteilnahmen werden pro Browser erschwert, nicht vollständig verhindert.'),submit);
 form.onsubmit=async e=>{e.preventDefault();status.textContent='';const answers=s.fragen.map((q,i)=>q.typ==='text'?fields[i][0].value:fields[i].filter(x=>x.checked).map(x=>Number(x.value)));for(let i=0;i<s.fragen.length;i++){if(s.fragen[i].pflicht&&(!answers[i].length||typeof answers[i]==='string'&&!answers[i].trim())){status.textContent='Bitte Frage '+(i+1)+' beantworten.';return}}
 submit.disabled=true;try{await call('abgeben',{antworten:answers});done()}catch(e){status.textContent=e.message;submit.disabled=false}};
 status.textContent='';
}
start().catch(e=>{status.textContent=e.message});
})();