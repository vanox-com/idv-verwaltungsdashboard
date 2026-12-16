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
