/* On-demand read-aloud for verified answers. No microphone, no continuous stream.
   One playback at a time; original text remains authoritative. */
(()=>{'use strict';
let active=null,serial=0;
const caches=new WeakMap();
function textOf(result){return result.speech?.text||[...(result.points||[]).map(p=>p.document+', '+String(p.section).replace(/§/g,'Paragraf ')+'. '+p.analysis),...(result.training||[]).map(t=>'Ergänzender Ausbildungshinweis, keine Rechtsgrundlage: '+t.title+'. '+t.text),result.hint].filter(Boolean).join('\n\n')}
function stop(){serial++;const a=active;active=null;if(!a)return;a.abort?.abort();try{a.source?.stop()}catch{}try{a.ctx?.close()}catch{}cancelAnimationFrame(a.raf);a.update('idle',0,'')}
function unavailable(a,reason){if(active!==a)return;serial++;active=null;a.abort.abort();cancelAnimationFrame(a.raf);try{a.source?.stop()}catch{}try{a.ctx?.close()}catch{}if(a.connected())a.update('error',0,reason)}
async function play(message,{connected,update}){
 if(active?.message===message){stop();return}stop();const result=message.result;if(!result)return;const text=textOf(result);if(!text.trim())return;const a={message,persona:message.persona,connected,update,abort:new AbortController(),ctx:null,source:null,raf:0};active=a;const token=++serial;
 if(!result.speech?.parts?.length){unavailable(a,'KI-Stimme für diese Antwort nicht verfügbar. OpenAI-Verbindung prüfen und eine neue Frage stellen.');return}
 if(!(window.AudioContext||window.webkitAudioContext)){unavailable(a,'Audioausgabe in diesem Browser nicht verfügbar.');return}
 try{a.ctx=new (window.AudioContext||window.webkitAudioContext)();await a.ctx.resume()}catch{unavailable(a,'Audioausgabe konnte nicht gestartet werden. Bitte erneut versuchen.');return}
 const parts=result.speech.parts;let cached=caches.get(message);if(!cached){cached=new Map();caches.set(message,cached)}
 for(let i=0;i<parts.length;i++){
  if(token!==serial||!connected()){if(active===a)stop();return}let pcm=cached.get(i);
  if(!pcm){update('loading',0,'Bayerische KI-Stimme wird erstellt …');try{const p=parts[i],r=await fetch('/api/pdv/voice',{method:'POST',credentials:'same-origin',cache:'no-store',signal:a.abort.signal,headers:{'Content-Type':'application/json','Accept':'application/json','X-Requested-With':'XMLHttpRequest'},body:JSON.stringify({text:p.text,token:p.token,persona:result.speech.persona,expires:result.speech.expires})});let j;try{j=await r.json()}catch{throw Error('Sprachserver antwortet nicht korrekt (HTTP '+r.status+').')}if(!r.ok||typeof j.audio!=='string')throw Error(typeof j.error==='string'?j.error:typeof j.message==='string'?j.message:'KI-Stimme nicht verfügbar (HTTP '+r.status+').');const bytes=Uint8Array.from(atob(j.audio),c=>c.charCodeAt(0));pcm=bytes.buffer;cached.set(i,pcm)}catch(e){if(token!==serial||!connected()){if(active===a)stop();return}unavailable(a,e.message||'KI-Stimme nicht verfügbar.');return}}
  if(token!==serial||!connected()){if(active===a)stop();return}
  try{const buffer=await a.ctx.decodeAudioData(pcm.slice(0));if(token!==serial||!connected())return;const source=a.ctx.createBufferSource(),analyser=a.ctx.createAnalyser();a.source=source;source.buffer=buffer;analyser.fftSize=256;source.connect(analyser);analyser.connect(a.ctx.destination);const samples=new Uint8Array(analyser.fftSize);update('speaking',.15,'Bayerische KI-Stimme · '+(i+1)+'/'+parts.length);await new Promise((resolve,reject)=>{source.onended=resolve;function frame(){if(token!==serial||!connected()){if(active===a)stop();resolve();return}analyser.getByteTimeDomainData(samples);let sum=0;for(const x of samples)sum+=((x-128)/128)**2;const energy=Math.min(1,Math.sqrt(sum/samples.length)*5);update('speaking',energy,'Bayerische KI-Stimme · '+(i+1)+'/'+parts.length);a.raf=requestAnimationFrame(frame)}try{source.start();frame()}catch(e){reject(e)}});cancelAnimationFrame(a.raf);a.source=null}catch(e){if(token!==serial||!connected())return;unavailable(a,'KI-Audio konnte nicht abgespielt werden. Bitte erneut versuchen.');return}
 }
 if(active===a)stop()
}
window.IDVPartnerVoice={play,stop,isPlaying:m=>active?.message===m};
})();