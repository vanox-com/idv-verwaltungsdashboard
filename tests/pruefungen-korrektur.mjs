import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({window:{}});
vm.runInContext(readFileSync(new URL('../public/assets/pruefungen-korrektur.js',import.meta.url),'utf8'),ctx);
const {scoreSummary,duration}=ctx.window.IDVReview;
const q=[{punkte:10},{punkte:10}];
let s=scoreSummary(q,[8,8],80);assert.equal(s.total,16);assert.equal(s.passed,true);assert.equal(s.open,0);
s=scoreSummary(q,[8,''],80);assert.equal(s.total,8);assert.equal(s.open,1);assert.equal(s.passed,false);
assert.equal(scoreSummary(q,[11,-1],80).open,2);
assert.equal(scoreSummary(q,[7.25,8.75],80).percent,80);
assert.equal(duration('2026-11-25 02:00:00','2026-11-25 02:01:47'),'1 min 47 s');
console.log('Korrekturansicht: Punkte und Dauer OK');

class FakeNode {
 constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.style={};this.value='';this.textContent='';this.events={};this.disabled=false;this.isConnected=true;}
 append(...nodes){this.children.push(...nodes)} prepend(...nodes){this.children.unshift(...nodes)} replaceChildren(...nodes){this.children=nodes}
 setAttribute(){} addEventListener(name,fn){this.events[name]=fn} showModal(){this.open=true} close(){this.open=false;this.events.close?.()} remove(){this.removed=true} focus(){} scrollIntoView(){}
}
function find(root,predicate){if(predicate(root))return root;for(const child of root.children||[]){const result=find(child,predicate);if(result)return result;}}
function assertOk(ok,message){if(!ok)throw Error(message);}
async function checkWorkflow(render){
 const host=new FakeNode('main'),calls=[],jobs=[];
 const ctx={states:{abgegeben:'Erstkorrektur',erstkorrigiert:'Zweitkorrektur'},reviewers:[{id:1,anzeigename:'Administrator'},{id:10,anzeigename:'Miller'},{id:20,anzeigename:'Schulz'}],run:fn=>jobs.push(fn()),api:async(path,payload)=>{calls.push({path,payload});return{zuteilung:{erst:10,zweit:payload.zweit??20}};},dirty(){},clean(){},reload:async()=>{},afterHandoff:async()=>{},message(){}};
 const p={id:5,kandidat:'Test',titel:'DGL',art:'dgl',status:'abgegeben',erst:10,zweit:1,revision:1,grenze:50,fragen:[{titel:'Frage',typ:'text',punkte:5,muster:'Test'}],antworten:['Test'],bewertung:[{punkte:2,notiz:'alt'}],protokoll:[]};
 render(host,{pruefung:p,user:10,korrekturRechte:{erst:true}},ctx);
 find(host,x=>x.tagName==='button'&&x.textContent==='An Zweitprüfer übergeben').onclick();
 let modal=find(host,x=>x.tagName==='dialog'&&!x.removed),target=find(modal,x=>x.tagName==='select'),send=find(modal,x=>x.textContent==='Verbindlich übergeben');
 assertOk(modal.open&&target.value===''&&send.disabled,'dialog requires explicit target');
 find(modal,x=>x.textContent==='Abbrechen').onclick();assertOk(calls.length===0&&modal.removed,'cancel does not submit');
 find(host,x=>x.tagName==='button'&&x.textContent==='An Zweitprüfer übergeben').onclick();
 modal=find(host,x=>x.tagName==='dialog'&&!x.removed);target=find(modal,x=>x.tagName==='select');send=find(modal,x=>x.textContent==='Verbindlich übergeben');target.value='20';target.onchange();assertOk(!send.disabled,'chosen reviewer enables submit');send.onclick();await Promise.all(jobs.splice(0));assertOk(calls.length===1&&calls[0].payload.zweit===20,'chosen Schulz sent');
 const leadHost=new FakeNode('main');
 render(leadHost,{pruefung:{...p,status:'erstkorrigiert'},user:20,verwaltung:true,leitung:true,leitungRueckgabeZiel:10,korrekturRechte:{zweit:true}},ctx);
 find(leadHost,x=>x.textContent==='Korrektur überschreiben').onclick();
 const score=find(leadHost,x=>x.tagName==='input'&&x.type==='number');assertOk(!score.disabled,'lead unlock');score.value='3';score.oninput();
 const reason=find(leadHost,x=>x.tagName==='textarea'&&x.placeholder==='Pflichtbegründung für Leitungsberichtigung');reason.value='Korrektur von Frage 1';
 find(leadHost,x=>x.textContent==='Berichtigung speichern und an Erstprüfer zurückgeben').onclick();await Promise.all(jobs.splice(0));assertOk(calls.length===2&&calls[1].path==='/5/berichtigen'&&calls[1].payload.zurueck===true&&calls[1].payload.bewertung[0].punkte===3,'lead correction and return atomic request');
 const returnHost=new FakeNode('main');render(returnHost,{pruefung:{...p,bewertung:[{punkte:3,notiz:'neu'}],protokoll:[{aktion:'berichtigen',zurueck:true,user:20,notiz:'Korrektur von Frage 1',vorher:{ergebnis:2},nachher:{ergebnis:3},aenderungen:[{frage:1,vorher:{punkte:2,notiz:'alt'},nachher:{punkte:3,notiz:'neu'}}]},{aktion:'pruefer',prueferVorher:{erst:10,zweit:1,status:'abgegeben'},prueferNachher:{erst:10,zweit:20,status:'abgegeben'}}]},user:10,korrekturRechte:{erst:true}},ctx);
 assertOk(find(returnHost,x=>x.textContent==='Leitungsberichtigung · Zur Erstkorrektur zurückgegeben'),'first reviewer sees return after reassignment');assertOk(find(returnHost,x=>x.textContent==='Punkte: 2 → 3'),'first reviewer sees point delta');assertOk(find(returnHost,x=>x.dataset?.corrected==='true'),'question marked');
}

ctx.document={createElement:tag=>new FakeNode(tag)};ctx.confirm=()=>true;
await checkWorkflow(ctx.window.IDVReview.render);
console.log('Korrekturansicht: Übergabe-Popup, Leitungsrückgabe und Hinweise OK');
