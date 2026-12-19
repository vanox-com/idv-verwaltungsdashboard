/* DOM integration smoke test with fictitious exam and reviewers. */
const assert=require('node:assert/strict');
class Node{
 constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.style={};this.attrs={};this._value='';this._text='';this.hidden=false;this.disabled=false;this.isConnected=true;}
 set textContent(s){this._text=String(s);this.children=[]}
 get textContent(){return this._text+this.children.map(n=>n.textContent).join('')}
 set value(v){this._value=String(v)}
 get value(){return this._value}
 get options(){return this.children.filter(n=>n.tagName==='option')}
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n)}}
 prepend(n){n.parent=this;this.children.unshift(n)}
 replaceChildren(...n){this.children=[];this._text='';this.append(...n)}
 setAttribute(k,v){this.attrs[k]=String(v)}
 addEventListener(){}
 scrollIntoView(){}
 focus(){}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this)}
 showModal(){this.open=true}
 close(){this.open=false}
 querySelector(tag){return find(this,n=>n.tagName===tag)}
 click(){return this.onclick?.()}
}
function find(n,p){if(p(n))return n;for(const c of n.children){const found=find(c,p);if(found)return found}}
function all(n,p,out=[]){if(p(n))out.push(n);for(const c of n.children)all(c,p,out);return out}
function button(n,t){return find(n,x=>x.tagName==='button'&&x.textContent===t)}
function input(n,label){return find(n,x=>x.tagName==='label'&&x._text===label)?.children[0]}
const tick=()=>new Promise(r=>setImmediate(r));
global.document={createElement:t=>new Node(t)};global.window={};global.confirm=()=>true;
require('../public/assets/pruefungen-korrektur.js');
const p={id:5,revision:7,erst:10,zweit:20,status:'erstkorrigiert',art:'pm',kandidat:'Test Anwärter',titel:'PM Test',minuten:60,grenze:70,fragen:[{typ:'text',punkte:5,titel:'Frage',muster:'Lösung'}],antworten:['Antwort'],bewertung:[{punkte:4,notiz:'Alt'}],protokoll:[],fokus:{}};
const reviewers=[{id:20,anzeigename:'Zweitprüfer'},{id:30,anzeigename:'Leitung'},{id:40,anzeigename:'Weiterer Prüfer'}];
function render(pruefung,rights,verwaltung=true,user=30){
 const host=new Node('main'),calls=[],messages=[];const ctx={states:{erstkorrigiert:'Zweitkorrektur offen',abgegeben:'Erstkorrektur offen',zweitkorrigiert:'Freigabe offen'},reviewers,run:fn=>Promise.resolve().then(fn).catch(e=>messages.push(e.message)),api:async(path,body)=>{calls.push({path,body});return {zuteilung:{erst:body.erst??20,zweit:body.zweit??40,status:'abgegeben'}}},reload:async()=>{},afterHandoff:async()=>{},dirty(){},clean(){},message:t=>messages.push(t),archive(){}};
 window.IDVReview.render(host,{pruefung,user,leitung:verwaltung,verwaltung,korrekturRechte:rights,erstBearbeiter:10,leitungRueckgabeZiel:20,rueckgabeZiel:20,kiBereit:false},ctx);
 return {host,calls,messages};
}
(async()=>{
 // Former second can become first without a simultaneous replacement.
 const a=render(p,{erst:false,zweit:true});
 const first=input(a.host,'Erstprüfer'),second=input(a.host,'Zweitprüfer'),reason=input(a.host,'Begründung');
 assert.equal(first.value,'');assert.equal(second.value,'20');
 first.value='20';first.onchange();assert.equal(second.value,'');
 button(a.host,'Prüferwechsel speichern').click();await tick();assert.equal(a.calls.length,0);assert(a.host.textContent.includes('Bitte den Grund'));
 reason.value='Ausbilder ausgeschieden';button(a.host,'Prüferwechsel speichern').click();await tick();
 assert.deepEqual(a.calls[0],{path:'/5/pruefer',body:{revision:7,erst:20,zweit:0,notiz:'Ausbilder ausgeschieden'}});
 // Normal second-review approval works, without mode-conflict exception.
 const b=render(p,{erst:false,zweit:true});
 button(b.host,'Zweitkorrektur abschließen · zur Freigabe').click();await tick();
 assert.equal(b.calls[0].body.bestaetigen,true);
 // Activating a correction hides conflicting normal action group.
 const c=render(p,{erst:false,zweit:true});
 button(c.host,'Bewertung berichtigen').click();
 assert(button(c.host,'Zweitkorrektur abschließen · zur Freigabe').parent.hidden);
 const corrected=find(c.host,n=>n.tagName==='input'&&n.type==='number');assert.equal(corrected.disabled,false);
 corrected.value=3;corrected.oninput();
 const why=input(c.host,'Begründung (Pflicht)');why.value='Punkte berichtigt';
 button(c.host,'Berichtigung speichern & zurückgeben').click();await tick();
 assert.equal(c.calls[0].path,'/5/berichtigen');assert.equal(c.calls[0].body.zurueck,true);assert.equal(c.calls[0].body.bewertung[0].punkte,3);
 // Returned first reviewer chooses a new independent second.
 const d=render({...p,erst:20,zweit:0,status:'abgegeben',protokoll:[{aktion:'pruefer_automatisch',zurueck:true,user:null,notiz:'Übernommen'}]},{erst:true,zweit:false},true,20);
 assert(d.host.textContent.includes('Automatisch zurück in der Erstkorrektur'));assert(!button(d.host,'Bewertung berichtigen'));
 button(d.host,'An Zweitprüfer übergeben').click();const modal=find(d.host,n=>n.tagName==='dialog');const target=input(modal,'Zweitprüfer');
 assert(!target.options.some(o=>o.value==='20'));assert.equal(target.value,'');
 target.value='40';target.onchange();button(modal,'Verbindlich übergeben').click();await tick();assert.equal(d.calls[0].body.zweit,40);
 // One release button only.
 const e=render({...p,status:'zweitkorrigiert'},{erst:false,zweit:false});
 assert.equal(all(e.host,n=>n.tagName==='button'&&n.textContent==='Ergebnis freigeben').length,1);
 console.log('PASS: reviewer assignment, visible validation, ordinary review, exclusive correction mode, handoff and release.');
})().catch(err=>{console.error(err);process.exitCode=1});
