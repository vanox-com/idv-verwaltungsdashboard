const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.resolve(__dirname,'../public/assets/partner-voice.js'),'utf8');
let pool=[{name:'Cloud German',lang:'de-DE',localService:false}],played=[],states=[];
const synth={getVoices:()=>pool,cancel(){},speak(u){played.push(u);u.onstart();queueMicrotask(()=>u.onend())},speaking:true,pending:false};
const window={speechSynthesis:synth,SpeechSynthesisUtterance:class{constructor(text){this.text=text}}};
vm.runInNewContext(source,{window,performance:{now:()=>1},setTimeout,clearTimeout,requestAnimationFrame:()=>1,cancelAnimationFrame(){},fetch(){throw Error('Network forbidden')}});
const voice=window.IDVPartnerVoice,options={connected:()=>true,update:(s,e,l)=>states.push([s,l])},m={persona:'guenther',result:{reply:'Servus, alles klar?',related:[{quote:'Nicht vorlesen'}]}};
(async()=>{voice.play(m,options);assert.equal(states.at(-1)[0],'error');assert.equal(played.length,0);pool.push({name:'Stefan',lang:'de-DE',localService:true});voice.play(m,options);await Promise.resolve();assert.equal(played.length,1);assert.equal(played[0].voice.localService,true);assert.equal(played[0].text,'Servus, alles klar?');assert.equal(states.at(-1)[0],'idle');console.log('PASS: cloud voices rejected, local voice selected, no external request');})().catch(err=>{console.error(err);process.exitCode=1});
