
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').resolve(__dirname,'../public/assets/rulebook.js'),'utf8');
const code=source.slice(source.indexOf('function partnerDictation('),source.indexOf('\nfunction ai(host)'));
const listeners=new Map();
global.document={body:{},addEventListener:(k,v)=>listeners.set(k,v),removeEventListener:k=>listeners.delete(k),hidden:false};
global.MutationObserver=class{constructor(f){this.f=f}observe(){}disconnect(){}};
let last;
class Rec{constructor(){last=this}start(){this.onstart()}stop(){this.stopped=true}abort(){this.aborted=true}}
global.window={SpeechRecognition:Rec,isSecureContext:true,addEventListener(){},removeEventListener(){}};
const attach=new Function(code+';return partnerDictation')();
const input={value:'Vorhandener Text',maxLength:3000},button={setAttribute(k,v){this[k]=v}},status={};
let connected=true,canStart=true,updates=0,stops=0;
const d=attach({input,button,status,connected:()=>connected,canStart:()=>canStart,update:()=>updates++,beforeStart:()=>stops++});
button.onclick();assert.equal(last.lang,'de-DE');assert.equal(d.active,true);assert.equal(input.readOnly,true);assert.equal(stops,1);
last.onresult({results:[[{transcript:'ein Kollege'}]]});assert.equal(input.value,'Vorhandener Text ein Kollege');
last.onresult({results:[[{transcript:'ein Kollege'}],[{transcript:'hat etwas gesehen'}]]});assert.equal(input.value,'Vorhandener Text ein Kollege hat etwas gesehen');
button.onclick();assert.ok(last.stopped);last.onend();assert.equal(input.readOnly,false);
button.onclick();let old=last;d.cancel();assert.ok(old.aborted);old.onresult({results:[[{transcript:'late'}]]});assert.ok(!input.value.includes('late'));
button.onclick();last.onerror({error:'not-allowed'});assert.match(status.textContent,/nicht erlaubt/);assert.equal(d.active,false);
button.onclick();document.hidden=true;listeners.get('visibilitychange')();assert.equal(d.active,false);assert.ok(last.aborted);
canStart=false;d.refresh();assert.ok(button.disabled);button.onclick();assert.equal(d.active,false);
window.SpeechRecognition=undefined;const unsupported={setAttribute(){}};attach({input,button:unsupported,status,connected:()=>true,canStart:()=>true,update(){},beforeStart(){}});assert.ok(unsupported.disabled);assert.match(status.textContent,/nicht verfügbar/);
console.log('Dictation: start, interim, final, stop, cancel, late results, permission denial, hidden tab, busy state, unsupported browser passed');
