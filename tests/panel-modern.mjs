import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';
let drawerResets=0;const listeners={},storage=new Map(),root={dataset:{},classList:{remove(){drawerResets++}}},document={documentElement:root,getElementById:()=>null,querySelectorAll:()=>[],addEventListener(type,fn){listeners[type]=fn}},window={};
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

const launcher={dataset:{},innerHTML:'',hidden:false,get childElementCount(){return this.innerHTML?1:0},replaceChildren(){this.innerHTML=''}};
document.getElementById=id=>id==='modernLauncher'?launcher:null;
Object.assign(admin.rechte,{bef:2,rout:2,dis:2});
const summary={aktiv:42,faelligeBef:5,offeneRueckgaben:3,disziplinFaelle:2};
const order=()=>Array.from(modern.preferences().widgetOrder),metricOrder=()=>Array.from(modern.preferences().metricOrder);
modern.sync(admin,'dash',summary);modern.choose('modern');
assert.deepEqual(order(),['metrics','favorites','recent','workspaces']);
assert.match(launcher.innerHTML,/Aktive Beschäftigte/);
assert.equal(modern.moveWidget('widgetOrder','workspaces','metrics'),true);
assert.deepEqual(order(),['workspaces','metrics','favorites','recent']);
assert.ok(launcher.innerHTML.indexOf('<h2>Arbeitsbereiche</h2>')<launcher.innerHTML.indexOf('class="modern-kpi-grid"'),'launcher follows saved widget order');
assert.equal(modern.moveWidget('widgetOrder','unknown','metrics'),false);
assert.equal(modern.setPreference('showFavorites',false),true);assert.doesNotMatch(launcher.innerHTML,/<h2>Meine Favoriten<\/h2>/);
assert.equal(modern.moveWidget('metricOrder','dis','pers'),true);assert.equal(metricOrder()[0],'dis');
assert.ok(launcher.innerHTML.indexOf('Disziplinarfälle')<launcher.innerHTML.indexOf('Aktive Beschäftigte'),'metric order applied to cards');
assert.equal(modern.toggleMetric('pers',false),true);assert.doesNotMatch(launcher.innerHTML,/Aktive Beschäftigte/);
assert.equal(modern.toggleMetric('pers',true),true);assert.match(launcher.innerHTML,/Aktive Beschäftigte/);
modern.favorite('pers');modern.favorite('bef');assert.equal(modern.moveWidget('favorites','bef','pers'),true);
assert.deepEqual(Array.from(modern.shortcuts().favorites),['bef','pers']);
modern.setPreference('widgetOrder',['workspaces','workspaces','invalid']);assert.deepEqual(order(),['workspaces','metrics','favorites','recent']);
modern.sync(trainer,'dash',summary);modern.choose('modern');
assert.deepEqual(order(),['metrics','favorites','recent','workspaces']);
assert.equal(modern.toggleMetric('pers',false),false);assert.equal(modern.moveWidget('metricOrder','pers','dis'),false);
assert.doesNotMatch(launcher.innerHTML,/Aktive Beschäftigte/);
modern.sync(admin,'dash',summary);assert.deepEqual(order(),['workspaces','metrics','favorites','recent']);
assert.equal(modern.preferences().showFavorites,false);assert.equal(metricOrder()[0],'dis');
modern.setPreference('examCards',false);modern.setPreference('detail',false);assert.equal(modern.resetWidgets(),true);
assert.deepEqual(order(),['metrics','favorites','recent','workspaces']);assert.equal(modern.preferences().showFavorites,true);
assert.equal(modern.preferences().examCards,false);assert.equal(modern.preferences().detail,false);
assert.deepEqual(metricOrder(),['pers','bef','rout','dis']);
modern.choose('classic');assert.equal(modern.moveWidget('widgetOrder','workspaces','metrics'),false);assert.equal(modern.toggleMetric('pers',false),false);assert.equal(modern.resetWidgets(),false);
console.log('Modern widgets: launcher section order, metric order/visibility, favorite order, account isolation, permissions, reset and classic mode passed');

class WidgetNode extends RecordNode{
 constructor(tag){super(tag);this.open=false;this.disabled=false;this.classList={contains:c=>this.className.split(' ').includes(c),add:c=>{if(!this.classList.contains(c))this.className+=' '+c},remove:(...cs)=>{this.className=this.className.split(' ').filter(x=>!cs.includes(x)).join(' ')}}}
 replaceChildren(...children){for(const c of [...this.children])c.remove();this.append(...children)}
 querySelectorAll(s){const out=[];for(const c of this.children){if(s.startsWith('.')&&c.classList.contains(s.slice(1)))out.push(c);out.push(...c.querySelectorAll(s))}return out}
 contains(n){return n===this||this.children.some(c=>c.contains(n))}
 showModal(){this.open=true}
 close(){this.open=false;this.events.close?.()}
}
document.createElement=tag=>new WidgetNode(tag);document.body=new WidgetNode('body');
modern.sync(admin,'dash',summary);modern.choose('modern');
listeners.click({target:{closest:()=>({dataset:{modernAction:'customize'}})},preventDefault(){}});
const organizer=document.body.children[0];assert.equal(organizer.open,true);
const widgetList=organizer.querySelector('.modern-order-list');
const ids=()=>widgetList.children.map(r=>r.dataset.orderId);
assert.deepEqual(ids(),['metrics','favorites','recent','workspaces']);
widgetList.children[0].querySelector('.modern-order-buttons').children[1].click();
assert.deepEqual(ids(),['favorites','metrics','recent','workspaces']);assert.deepEqual(order(),ids());
const source=widgetList.children[3],target=widgetList.children[0],dataTransfer={setData(){}};
source.querySelector('.modern-order-grip').events.dragstart({dataTransfer});
target.events.dragover({preventDefault(){},dataTransfer});assert.equal(target.classList.contains('is-drop-target'),true);
target.events.drop({preventDefault(){}});assert.deepEqual(ids(),['workspaces','favorites','metrics','recent']);assert.deepEqual(order(),ids());
const favoriteRow=widgetList.children.find(r=>r.dataset.orderId==='favorites'),favoriteCheck=favoriteRow.querySelector('input');favoriteCheck.checked=false;favoriteCheck.events.change();
assert.equal(modern.preferences().showFavorites,false);assert.doesNotMatch(launcher.innerHTML,/<h2>Meine Favoriten<\/h2>/);
organizer.querySelector('.modern-widget-reset').onclick();assert.deepEqual(ids(),['metrics','favorites','recent','workspaces']);assert.equal(modern.preferences().showFavorites,true);
modern.sync(trainer,'dash',summary);assert.equal(organizer.open,false);assert.equal(document.body.children.length,0);
console.log('Modern widget organizer: real arrow/drag/drop handlers, visibility checkbox, reset, account-switch close passed');

modern.sync(admin,'dash',summary);modern.choose('modern');
const detailed=[{id:'kpi-personal',label:'Personal'},{id:'panel-links',label:'Links'},{id:'panel-bekanntmachungen',label:'Bekanntmachungen'},{id:'panel-geb',label:'Geburtstage'}];
const content=new WidgetNode('main'),grid=new WidgetNode('div');grid.className='dash-layout-grid';
const cells=detailed.map(item=>{const cell=new WidgetNode('div');cell.dataset.dashWidget=item.id;grid.append(cell);return cell});content.append(grid);
document.getElementById=id=>id==='modernLauncher'?launcher:id==='inhalt'?content:null;
modern.setDetailCatalog(detailed);
const detailIds=()=>grid.children.map(cell=>cell.dataset.dashWidget);
assert.equal(modern.moveWidget('detailOrder','panel-links','kpi-personal'),true);
assert.deepEqual(detailIds(),['panel-links','kpi-personal','panel-bekanntmachungen','panel-geb']);
assert.equal(grid.children[0],cells[1],'original widget moved without recreating it');
assert.equal(modern.toggleDetailWidget('panel-links',false),true);assert.equal(cells[1].dataset.modernDetailHidden,'true');
assert.equal(modern.toggleDetailWidget('panel-bekanntmachungen',false),false);assert.equal(modern.detailVisible('panel-bekanntmachungen'),true);
assert.equal(modern.toggleDetailWidget('panel-unauthorized',false),false);assert.equal(modern.moveWidget('detailOrder','panel-unauthorized','panel-links'),false);
const serverItems=detailed.map(x=>({id:x.id,sichtbar:true}));
assert.deepEqual(Array.from(modern.orderDetails(serverItems),x=>x.id),detailIds());assert.equal(serverItems[0].id,'kpi-personal');
const adminEditor=new WidgetNode('section');adminEditor.className='dash-editor';content.append(adminEditor);
modern.toggleDetailWidget('panel-links',true);assert.equal(cells[1].dataset.modernDetailHidden,'true','global admin edit untouched');adminEditor.remove();
modern.setPreference('detailHidden',['panel-links']);modern.choose('classic');
assert.deepEqual(detailIds(),detailed.map(x=>x.id));assert.equal(cells[1].dataset.modernDetailHidden,undefined);assert.equal(modern.detailVisible('panel-links'),true);
modern.choose('modern');assert.equal(cells[1].dataset.modernDetailHidden,'true');
modern.sync(trainer,'dash',summary);modern.choose('modern');modern.setDetailCatalog([{id:'panel-links',label:'Links'}]);
assert.equal(modern.preferences().detailHidden.length,0);assert.equal(modern.toggleDetailWidget('panel-geb',false),false);
modern.sync(admin,'dash',summary);modern.setDetailCatalog(detailed);assert.equal(modern.detailVisible('panel-links'),false);
assert.equal(modern.resetWidgets(),true);assert.equal(modern.detailVisible('panel-links'),true);assert.deepEqual(detailIds(),detailed.map(x=>x.id));
console.log('Modern detailed dashboard: local ordering, original nodes, global layout isolation, notice lock, permissions and classic restore passed');

const indexSource=readFileSync('public/index.html','utf8');
const dashStart=indexSource.indexOf('function vDash(){'),dashEnd=indexSource.indexOf('/* Kündigungsbutton',dashStart);assert.ok(dashStart>=0&&dashEnd>dashStart);
const globalLayout=[{id:'kpi-personal',sichtbar:true},{id:'panel-links',sichtbar:true},{id:'panel-bekanntmachungen',sichtbar:true},{id:'panel-geb',sichtbar:false},{id:'panel-bef',sichtbar:true}];
const defs=globalLayout.map(x=>({id:x.id,titel:x.id,typ:x.id.startsWith('kpi')?'kpi':'panel'}));
const dashContext=vm.createContext({window:{IDVModern:modern},D:{dashboard:{summary:{personal:40}}},ME:admin,DASH_EDITOR:null,DASH_WIDGETS:defs,DASH_WIDGET_ZIELE:{},MODS:[],dashboardItems:()=>globalLayout,dashboardEditierbar:()=>true,dashboardWidgetErlaubt:widget=>widget.id!=='panel-bef',can:()=>true,esc:String,navIcon:()=>'',fd:String,dashboardJonasHtml:()=>''});
vm.runInContext(indexSource.slice(dashStart,dashEnd)+'\nthis.render=vDash;',dashContext);
modern.sync(admin,'dash',summary);modern.choose('modern');
let dashHtml=dashContext.render();assert.match(dashHtml,/Zentrales Dashboard anpassen/);assert.doesNotMatch(dashHtml,/data-dash-widget="panel-geb"|data-dash-widget="panel-bef"/);
assert.equal(modern.toggleDetailWidget('panel-geb',false),false);assert.equal(modern.toggleDetailWidget('panel-bef',false),false);
assert.equal(modern.moveWidget('detailOrder','panel-links','kpi-personal'),true);assert.equal(modern.toggleDetailWidget('panel-links',false),true);
dashHtml=dashContext.render();assert.ok(dashHtml.indexOf('data-dash-widget="panel-links"')<dashHtml.indexOf('data-dash-widget="kpi-personal"'));assert.match(dashHtml,/data-dash-widget="panel-links" data-modern-detail-hidden="true"/);
dashContext.DASH_EDITOR={};dashHtml=dashContext.render();assert.doesNotMatch(dashHtml,/data-modern-detail-hidden/);assert.ok(dashHtml.indexOf('data-dash-widget="kpi-personal"')<dashHtml.indexOf('data-dash-widget="panel-links"'));assert.match(dashHtml,/draggable="true"/);
dashContext.DASH_EDITOR=null;modern.choose('classic');dashHtml=dashContext.render();assert.doesNotMatch(dashHtml,/data-modern-detail-hidden|Zentrales Dashboard anpassen/);assert.match(dashHtml,/>Dashboard anpassen</);assert.ok(dashHtml.indexOf('data-dash-widget="kpi-personal"')<dashHtml.indexOf('data-dash-widget="panel-links"'));
console.log('Full dashboard renderer: central hidden/unauthorized exclusions, modern/local layout, global editor and classic rendering passed');
