const fs=require('node:fs'),assert=require('node:assert/strict');
const js=fs.readFileSync(__dirname+'/../public/assets/rulebook.js','utf8');
const read=new Function('fetch',js.slice(js.indexOf(' async function streamAnswer'),js.indexOf(' async function send(){\n',js.indexOf(' async function streamAnswer')))+'\nreturn streamAnswer');
assert.doesNotMatch(js,/fetch\(['"]http|ollama pull|IDVPartnerLocalAI/);
const ask=body=>read(async(url,config)=>{
 assert.equal(url,'/api/pdv/ask');assert.equal(config.credentials,'same-origin');
 assert.equal(JSON.parse(config.body).mode,'panel-stream');
 return new Response(body,{headers:{'Content-Type':'application/x-ndjson'}});
});
(async()=>{
 const parts=[],events=[{event:'ready'},{event:'delta',text:'Grüß dich'},{event:'delta',text:' 👋'},{event:'done',result:{reply:'Grüß dich 👋'}}];
 const bytes=new TextEncoder().encode(events.map(o=>JSON.stringify(o)).join('\n'));
 const body=new ReadableStream({start(c){for(const b of bytes)c.enqueue(Uint8Array.of(b));c.close()}});
 const result=await ask(body)({},undefined,x=>parts.push(x));
 assert.equal(result.reply,parts.join(''));assert.equal(parts.length,2);
 await assert.rejects(ask('{"event":"ready"}\n')({},undefined,()=>{}),/unterbrochen/);
 const plain=await ask('{"event":"done","result":{"reply":"Dokumentensuche"}}\n')({},undefined,()=>{});
 assert.equal(plain.reply,'Dokumentensuche');
 const fault=read(async()=>new Response('{"error":"Kein Zugriff"}',{status:403}));
 await assert.rejects(fault({},undefined,()=>{}),/Kein Zugriff/);
 const frames=new Map();let seq=0,now=0;
 const reveal=new Function('requestAnimationFrame','cancelAnimationFrame',js.slice(js.indexOf('function partnerReveal('),js.indexOf('function partnerReplyContent('))+';return partnerReveal')(
   fn=>{frames.set(++seq,fn);return seq},id=>frames.delete(id));
 function drain(){let i=0;while(frames.size){assert.ok(++i<1000);const [id,fn]=frames.entries().next().value;frames.delete(id);fn(now+=16)}}
 class Node{
   children=[];dataset={};
   constructor(tag,text,cls){Object.assign(this,{tag,textContent:text,cls})}
   append(...els){for(const e of els){e.parent=this;this.children.push(e)}}
   querySelector(){return this.children.find(e=>e.cls?.includes('partner-live-line'))}
   remove(){this.parent.children=this.parent.children.filter(x=>x!==this)}
 }
 const pendingView=new Function('el',js.slice(js.indexOf('function partnerPending('),js.indexOf('function ai(host)'))+';return partnerPending')((...args)=>new Node(...args));
 const bodyNode=new Node(),chat={liveParts:[{text:'Erstens.',related:{document:'PDV',section:'§ 3',quote:'A'}},{text:'Zweitens.',training:{title:'Modul 1',text:'B'}}]};
 for(const partial of ['E','Erstens.','Erstens.\\n\\nZ','Erstens.\\n\\nZweitens.'])pendingView(bodyNode,{...chat,partial});
 assert.deepEqual(bodyNode.children.map(e=>e.tag),['p','details','p','details']);
 assert.equal(bodyNode.children[1].children[1].textContent,'A');
 assert.equal(bodyNode.children[3].children[1].textContent,'B');
 const shown=[],ctrl=new AbortController(),reply='Grüß dich 👨‍👩‍👧‍👦. Das ist die erste Antwort.';
 const queued=reveal(ctrl.signal,t=>shown.push(t),()=>false);
 const finished=queued.finish(reply);assert.equal(shown.length,0);drain();await finished;
 assert.ok(shown.length>5);assert.equal(shown.at(-1),reply);
 assert(!shown.some(t=>t.endsWith('👨')));
 shown.length=0;const slow=reveal(ctrl.signal,t=>shown.push(t),()=>false);
 slow.append('Erster Absatz.');drain();slow.append('\n\nZweiter Absatz.');
 const complete=slow.finish('Erster Absatz.\n\nZweiter Absatz.');drain();await complete;
 assert.equal(shown.at(-1),'Erster Absatz.\n\nZweiter Absatz.');
 shown.length=0;const reduced=reveal(ctrl.signal,t=>shown.push(t),()=>true);
 const instant=reduced.finish(reply);drain();await instant;assert.deepEqual(shown,[reply]);
 const stopped=reveal(ctrl.signal,()=>assert.fail('stopped'),()=>false);
 const pending=stopped.finish(reply);ctrl.abort();await assert.rejects(pending);assert.equal(frames.size,0);
 console.log('PASS: paced text, batched and split responses, reduced motion, cancellation');
 console.log('PASS: internal stream, split UTF-8, incomplete response, fallback and access errors');
})().catch(err=>{console.error(err);process.exitCode=1});

assert.match(js,/identity.classList.toggle\('partner-responding',c.busy/);
assert.match(js,/pending.classList.add\('partner-responding'\)/);
assert.match(fs.readFileSync(__dirname+'/../public/assets/rulebook.css','utf8'),/partner-responding[^{}]+::before\{\s*animation:partner-nod/);
