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
 console.log('PASS: internal stream, split UTF-8, incomplete response, fallback and access errors');
})().catch(err=>{console.error(err);process.exitCode=1});
