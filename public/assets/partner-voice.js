/* No network requests or external speech provider. Use only installed local German voices. */
(()=>{'use strict';
let active=null;
const synth=window.speechSynthesis;
function voices(){return (synth?.getVoices?.()||[]).filter(v=>v.localService===true&&/^de(?:[-_]|$)/i.test(v.lang))}
function select(persona){const pool=voices();const dialect=pool.filter(v=>/bayer|bair|bavarian|munich|münchen/i.test(v.name));const names=persona==='leonie'?/katja|anna|helena|amala|female|petra/i:/conrad|stefan|markus|hans|male|daniel/i;return dialect.find(v=>names.test(v.name))||dialect[0]||pool.find(v=>names.test(v.name))||pool[0]}
function textOf(result){return result.speech?.text||result.reply||[...(result.points||[]).map(p=>p.document+', '+String(p.section).replace(/§/g,'Paragraf ')+'. '+p.analysis),...(result.related||[]).slice(0,2).map(p=>p.document+', '+String(p.section).replace(/§/g,'Paragraf ')+'. '+p.quote),...(result.training||[]).map(t=>t.title+'. '+t.text),result.hint].filter(Boolean).join('\n\n')}
function chunks(text){const items=[];let s=text.replace(/\s+/g,' ').trim();while(s.length>240){let n=s.lastIndexOf(' ',240);if(n<120)n=240;items.push(s.slice(0,n));s=s.slice(n).trim()}if(s)items.push(s);return items}
function finish(a,state='idle',label=''){if(active!==a)return;active=null;clearTimeout(a.timer);cancelAnimationFrame(a.raf);try{synth.cancel()}catch{}if(a.connected())a.update(state,0,label)}
function stop(){if(active)finish(active)}
function play(message,{connected,update}){
 if(active?.message===message){stop();return}
 stop();if(!connected())return;
 const voice=select(message.persona);
 if(!synth||!window.SpeechSynthesisUtterance||!voice){update('error',0,'Keine lokale deutsche Geräte-Stimme verfügbar. Installiere eine deutsche Systemstimme. Es wird keine kostenpflichtige Stimme verwendet.');return}
 const list=chunks(textOf(message.result||{}));if(!list.length){update('error',0,'Kein Text zum Vorlesen.');return}
 const a={message,connected,update,timer:null,raf:0,index:0,last:0};active=a;
 const label='Lokale Geräte-Stimme · '+voice.name;
 function next(){
  if(active!==a||!connected()){finish(a);return}
  if(a.index>=list.length){finish(a);return}
  const u=new window.SpeechSynthesisUtterance(list[a.index++]);a.utterance=u;u.voice=voice;u.lang=voice.lang;u.rate=.95;u.pitch=message.persona==='leonie'?1.04:.93;
  update('loading',0,'Lokale Stimme startet …');
  a.timer=setTimeout(()=>finish(a,'error','Lokale Geräte-Stimme startet nicht. Bitte System-Audio und Sprachpaket prüfen.'),7000);
  u.onstart=()=>{if(active!==a)return;clearTimeout(a.timer);update('speaking',.15,label);a.last=performance.now();a.timer=setTimeout(()=>finish(a,'error','Lokale Sprachausgabe unterbrochen.'),45000)};
  u.onboundary=()=>{if(active===a)a.last=performance.now()};
  u.onend=()=>{if(active===a){clearTimeout(a.timer);next()}};
  u.onerror=()=>{if(active===a)finish(a,'error','Lokale Stimme konnte nicht abgespielt werden. Keine externe Ersatzstimme verwendet.')};
  try{synth.speak(u)}catch{finish(a,'error','Lokale Stimme konnte nicht gestartet werden.')}
 }
 function frame(){if(active!==a)return;if(!connected()){finish(a);return}if(synth.speaking&&!synth.pending)update('speaking',Math.max(.13,.5-(performance.now()-a.last)/600),label);a.raf=requestAnimationFrame(frame)}
 next();if(active===a)a.raf=requestAnimationFrame(frame)
}
synth?.getVoices?.();
window.IDVPartnerVoice={play,stop,isPlaying:m=>active?.message===m};
})();