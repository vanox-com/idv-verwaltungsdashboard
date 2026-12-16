import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';
let drawerResets=0;const storage=new Map(),root={dataset:{},classList:{remove(){drawerResets++}}},document={documentElement:root,getElementById:()=>null,querySelectorAll:()=>[],addEventListener(){}},window={};
const ctx=vm.createContext({document,window,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}});
vm.runInContext(readFileSync('public/assets/panel-navigation.js','utf8')+'\n'+readFileSync('public/assets/panel-modern.js','utf8'),ctx);
const modern=window.IDVModern,trainer={id:1,rolle:'Ausbilder',rechte:{ausbildung:1}},admin={id:2,rolle:'Administrator',rechte:{pers:2,ausbildung:2,dash:1}};
modern.sync(trainer,'dash');assert.equal(modern.mode(),'classic');const before=drawerResets;modern.sync(trainer,'ausbildung');assert.equal(drawerResets,before,'classic drawer remains open during redraw');modern.choose('modern');assert.equal(modern.mode(),'modern');
assert.ok(modern.groups(trainer).flatMap(g=>g.items).every(m=>!['users','pers','assessment','ausbildung-ausbilder'].includes(m[0])));
modern.sync(admin,'dash');assert.equal(modern.mode(),'classic');assert.ok(modern.groups(admin).flatMap(g=>g.items).some(m=>m[0]==='users'));
modern.sync(trainer,'dash');assert.equal(modern.mode(),'modern');modern.choose('classic');assert.equal(modern.mode(),'classic');modern.clear();assert.equal(root.dataset.workspaceMode,'classic');
assert.ok(modern.settingsHTML().includes('Moderne Steuerung'));console.log('Modern workspace: opt-in, account isolation and permission filtering OK');

modern.sync(trainer,'dash');modern.choose('modern');assert.equal(modern.favorite('pers'),false);assert.equal(modern.favorite('ausbildung-unterricht'),true);modern.beforeNavigate('ausbildung-unterricht');assert.deepEqual(Array.from(modern.shortcuts().recent),['ausbildung-unterricht']);modern.sync(admin,'dash');assert.equal(modern.shortcuts().favorites.length,0);modern.sync(trainer,'dash');assert.deepEqual(Array.from(modern.shortcuts().favorites),['ausbildung-unterricht']);assert.equal(modern.metrics({aktiv:50,faelligeBef:4},trainer).length,0);assert.equal(modern.metrics({aktiv:0},admin)[0].value,0);assert.equal(modern.favorite('ausbildung-unterricht'),false);
console.log('Modern shortcuts and permission-filtered metrics OK');

assert.ok(readFileSync('public/assets/panel-modern.js','utf8').includes("closest?.('button[data-workspace-mode]"),'only actual controls intercept clicks');
ctx.wechsleZuModul=(id,options)=>{modern.beforeNavigate(id,options);modern.sync(trainer,id);return true;};
modern.sync(trainer,'dash');modern.choose('modern');assert.equal(modern.openGroup('ausbildung'),true);assert.equal(modern.hub(),'ausbildung');assert.equal(root.dataset.modernHub,'on');modern.beforeNavigate('ausbildung-unterricht');modern.sync(trainer,'ausbildung-unterricht');assert.equal(modern.hub(),null);assert.equal(root.dataset.modernHub,'off');modern.choose('classic');

modern.sync(trainer,'dash');modern.choose('modern');assert.equal(modern.preferences().personal,'list');modern.setPreference('personal','cards');modern.setPreference('metrics',false);assert.equal(root.dataset.modernPersonal,'cards');modern.sync(admin,'dash');assert.equal(modern.preferences().personal,'list');modern.sync(trainer,'dash');assert.equal(modern.preferences().personal,'cards');assert.equal(modern.preferences().metrics,false);modern.choose('classic');assert.equal(root.dataset.modernPersonal,'list');


function assertRecord(ok,msg){if(!ok)throw Error(msg)}
class RecordNode{
 constructor(tag,cls='',text=''){this.tag=tag;this.className=cls;this.textContent=text;this.children=[];this.parent=null;this.dataset={};this.attributes={};this.hidden=false;this.events={};this.classList={contains:c=>this.className.split(' ').includes(c)}}
 append(...nodes){for(const n of nodes){n.remove();this.children.push(n);n.parent=this}}
 prepend(...nodes){for(const n of nodes)n.remove();this.children.unshift(...nodes);for(const n of nodes)n.parent=this}
 remove(){if(this.parent){this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null}}
 setAttribute(k,v){this.attributes[k]=v}
 addEventListener(k,f){this.events[k]=f}
 click(){this.events.click?.()}
 focus(){this.focused=true}
 querySelector(s){
  const direct=s.startsWith(':scope > '),q=direct?s.slice(9):s;
  const match=n=>q.startsWith('.')?n.classList.contains(q.slice(1)):q.startsWith('#')?n.id===q.slice(1):n.tag===q;
  for(const n of this.children){if(match(n))return n;if(!direct){const child=n.querySelector(q);if(child)return child}}return null;
 }
}
function testRecords(source){
 const document={createElement:tag=>new RecordNode(tag)};
 let mode='modern';const window={IDVModern:{mode:()=>mode},IDVMotion:{play(){}}};
 new Function('document','window',source)(document,window);
 const record=window.IDVModernRecord;
 function sample(full){
  const dialog=new RecordNode('dialog'),title=new RecordNode('h2','','Jonas Schulz'),details=new RecordNode('div','pers-detail'),actions=new RecordNode('div','actions'),close=new RecordNode('button');
  close.id='persAbbrechen';let closed=0;close.addEventListener('click',()=>closed++);actions.append(close);
  dialog.append(title,new RecordNode('div','mut'),new RecordNode('div','pers-rank-preview'),details);
  let docs=null;
  if(full){docs=new RecordNode('section','box pers-documents');const archive=new RecordNode('div');archive.id='dgAkteArchiv';docs.append(archive);const career=new RecordNode('section','box'),careerTarget=new RecordNode('div');careerTarget.id='personalVerlauf';career.append(careerTarget);const dis=new RecordNode('section','box');dis.append(new RecordNode('h3','','Disziplinarmaßnahmen'));const cop=new RecordNode('section','copnet-box'),data=new RecordNode('div');data.id='copnetArea';cop.append(data);dialog.append(docs,career,dis,cop)}
  dialog.append(actions);return {dialog,title,details,actions,docs,closed:()=>closed};
 }
 const p={vorname:'Jonas',nachname:'Schulz',personalnummer:12,status:'Aktiv',gruppe:'Leitungsdienst'};
 const full=sample(true);assertRecord(record.decorate(full.dialog,p),'full dossier decorated');assertRecord(full.dialog.dataset.modernRecord==='on','modern marker');
 const nav=full.dialog.querySelector('.modern-record-tabs'),content=full.dialog.querySelector('.modern-record-content');
 assertRecord(nav.children.length===5&&content.children.length===5,'all existing sections have tabs');
 assertRecord(content.children[0].children[0]===full.details&&content.children[1].children[0]===full.docs,'original nodes retained');
 assertRecord(content.children[0].hidden===false&&content.children[1].hidden===true,'initial active tab');
 nav.children[1].click();assertRecord(content.children[0].hidden===true&&content.children[1].hidden===false,'documents tab selected');
 nav.children[1].events.keydown({key:'ArrowRight',preventDefault(){}});assertRecord(content.children[2].hidden===false&&nav.children[2].focused,'keyboard navigation');
 assertRecord(full.dialog.querySelector('#copnetArea')&&full.dialog.querySelector('#dgAkteArchiv'),'async targets preserved');
 full.dialog.querySelector('.modern-record-close').click();assertRecord(full.closed()===1,'existing close action retained');
 const limited=sample(false);record.decorate(limited.dialog,p);assertRecord(limited.dialog.querySelector('.modern-record-tabs').children.length===1,'no tabs generated for unavailable sections');
 record.reset(full.dialog);assertRecord(!full.dialog.dataset.modernRecord,'editor resets marker');
 mode='classic';const classic=sample(true);assertRecord(record.decorate(classic.dialog,p)===false&&classic.dialog.children[0]===classic.title,'classic DOM untouched');
}

testRecords(readFileSync('public/assets/panel-modern-record.js','utf8'));
console.log('Modern dossier: tabs, keyboard, permissions and original actions passed');

modern.sync(trainer,'dash');modern.choose('modern');assert.equal(root.dataset.modernExam,'cards');assert.equal(modern.preferences().examCards,true);assert.equal(modern.setPreference('examCards',false),true);assert.equal(root.dataset.modernExam,'list');modern.sync(admin,'dash');modern.choose('modern');assert.equal(root.dataset.modernExam,'cards');modern.sync(trainer,'dash');assert.equal(root.dataset.modernExam,'list');modern.choose('classic');assert.equal(root.dataset.modernExam,'list');assert.equal(modern.setPreference('examCards',true),false);console.log('Modern exams: cards, list, account isolation and classic mode OK');
