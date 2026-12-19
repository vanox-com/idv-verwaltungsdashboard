/* Mock the local Ollama API; no actual network or provider account. */
const assert=require('node:assert/strict');
const ai=require('../public/assets/partner-local-ai.js');
const evidence=[{id:'Q1',kind:'rule',document:'Fiktive PDV',section:'§ 1',text:'Dienstliche Ausrüstung darf nicht\nan unbefugte Dritte überlassen werden.',url:'/pdv.html'},{id:'T1',kind:'training',document:'Lernhinweis',section:'Keine Rechtsgrundlage',text:'Die Lage und die Ausrüstung sind zu prüfen.'}];
const valid={status:'grounded',answer:'Nein, wenn die Person unbefugt ist. Klär erst, wer zur Übernahme berechtigt ist.',citations:[{id:'Q1',quote:'Dienstliche Ausrüstung darf nicht an unbefugte Dritte überlassen werden.'}]};
assert.equal(ai.parse(JSON.stringify(valid),evidence).related[0].quote,evidence[0].text);
assert.equal(ai.parse(JSON.stringify(valid),evidence).related[0].url,'/pdv.html');
assert.throws(()=>ai.parse(JSON.stringify({...valid,citations:[{id:'Q99',quote:evidence[0].text}]}),evidence),/Originaltext/);
assert.throws(()=>ai.parse(JSON.stringify({...valid,citations:[{id:'Q1',quote:'Die Weitergabe ist zulässig.'}]}),evidence),/Originaltext/);
assert.throws(()=>ai.parse(JSON.stringify({...valid,citations:[]}),evidence),/Beleg/);
assert.equal(ai.parse(JSON.stringify({status:'uncertain',answer:'Dazu fehlen mir passende Vorschriften.',citations:[]}),evidence).related.length,0);
assert.equal(ai.parse(JSON.stringify({status:'social',answer:'Hey, wie läuft die Schicht?',citations:[]}),[]).reply,'Hey, wie läuft die Schicht?');
assert.throws(()=>ai.parse(JSON.stringify({...valid,status:'social'}),evidence),/widersprüchlich/);
assert.equal(ai.parse(JSON.stringify({status:'grounded',answer:'Lernhinweis beachten.',citations:[{id:'T1',quote:evidence[1].text}]}),evidence).training.length,1);
assert.equal(ai.verifiedQuote('Test (a) $100 [12].\nBeleg.','Test (a) $100 [12]. Beleg.'),'Test (a) $100 [12].\nBeleg.');
assert.equal(ai.modelName('qwen3:cloud'),'qwen3:8b');
const sent=[];
global.fetch=async (url,options)=>{
 sent.push({url,options});
 if(url.endsWith('/api/tags'))return {ok:true,json:async()=>({models:[{name:'qwen3:8b',size:5200000000},{name:'qwen3:14b',size:1,remote_model:'cloud'}]})};
 return {ok:true,json:async()=>({done:true,done_reason:'stop',message:{content:JSON.stringify(valid)}})};
};
(async()=>{
 await assert.rejects(ai.check('qwen3:14b'),/fehlt/);
 const result=await ai.answer({model:'qwen3:8b',question:'Darf ich das weitergeben?',persona:'leonie',history:[{role:'user',content:'Dienstwaffe'}],result:{version:5,sources:2,evidence}});
 assert.equal(result.reply,valid.answer);
 assert.equal(result.provider,'Lokale KI');
 assert.equal(result.related.length,1);
 assert.ok(sent.every(x=>x.url.startsWith('http://127.0.0.1:11434/api/')));
 assert.ok(sent.every(x=>x.options.redirect==='error'&&x.options.credentials==='omit'));
 const payload=JSON.parse(sent.at(-1).options.body);
 assert.equal(payload.model,'qwen3:8b');assert.equal(payload.stream,false);assert.equal(payload.think,false);
 assert.equal(payload.tools,undefined);assert.equal(payload.messages[0].role,'system');
 assert.match(payload.messages[0].content,/nie echtes Recht/);
 const input=JSON.parse(payload.messages[1].content);assert.equal(input.rpQuellen[0].text,evidence[0].text);assert.equal(input.gespraech[0].content,'Dienstwaffe');
 console.log('PASS: local-only model, evidence verification, cloud model rejection and contextual answer.');
})().catch(err=>{console.error(err);process.exitCode=1});
