import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
const pages=['public/index.html','public/ausbildung.html','public/ausbildung-status.html','public/aulk.html'];
for(const file of pages){
 const source=readFileSync(file,'utf8');
 const scripts=[...source.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].map(m=>m[1]);
 if(!scripts.length)throw Error(file+': no inline script');
 for(const script of scripts)new Script(script,{filename:file});
 console.log(file+': inline JavaScript parses ('+scripts.length+' scripts)');
}
const embedded=readFileSync('public/assets/ausbildung-panel.js','utf8');
new Script(embedded,{filename:'ausbildung-panel.js'});
const index=readFileSync('public/index.html','utf8');
if(!index.includes("window.IDVAusbildung.laden($('#inhalt'),AUSB_NAV[tab]"))
 throw Error('Native Ausbildung module missing from existing dashboard');
if(!index.includes('/assets/ausbildung-panel.js'))
 throw Error('Embedded module script not loaded by police panel');
if(index.includes("location.assign('/ausbildung.html')"))
 throw Error('Training must stay in the normal dashboard without redirects');
const sharedNav=readFileSync('public/assets/panel-navigation.js','utf8');
new Script(sharedNav,{filename:'panel-navigation.js'});
const navigation=sharedNav.slice(sharedNav.indexOf('const NAV_GRUPPEN'),sharedNav.indexOf('const AUSB_NAV'));
if(navigation.indexOf("id:'ausbildung'")<0 || navigation.indexOf("id:'verwaltung'")<0 || navigation.indexOf("id:'ausbildung'")>=navigation.indexOf("id:'verwaltung'"))
 throw Error('Ausbildung must appear above Administration in the main navigation');
if(embedded.includes('Zum Login</a>'))throw Error('Training database failure must not redirect to Login');
if(!embedded.includes('setup-status')||!embedded.includes('setup-schema'))
 throw Error('Administrator backup-gated database recovery missing from Ausbildung UI');
if(!embedded.includes('!setup.personalbindungBereit') ||
   !embedded.includes('Ausbildungs-Erweiterung einrichten') ||
   !embedded.includes('Administration → Backup-Übersicht'))
 throw Error('A finished training schema with only missing personnel binding must offer a backup-gated repair instead of a generic error');
if(!embedded.includes('attachShadow')||!embedded.includes('public-material'))
 throw Error('Native isolated module or public document approval control missing');
const old=readFileSync('public/ausbildung.html','utf8');
if(!old.includes('/#ausbildung'))throw Error('Legacy training bookmark must redirect into normal panel');
const aulk=readFileSync('public/aulk.html','utf8');
if(!aulk.includes('/api/ausbildung-oeffentlich'))throw Error('Public AuLK catalog must load only approved materials');
if(!aulk.includes('group.personen') ||
   !aulk.includes('person.module') ||
   !aulk.includes('person.stimmenAnzahl') ||
   !aulk.includes('person.zurPruefungZugelassen'))
 throw Error('Public AuLK must show each candidate and all module statuses, aggregate vote count only (no public points), admission status');
if(aulk.includes('nur zusammengefasste Ausbildungszahlen angezeigt') || aulk.includes('person.stimmenPunkte'))
 throw Error('Outdated anonymous-only public monitor statement');
const roomScript=readFileSync('public/assets/unterricht-raum.js','utf8');
new Script(roomScript,{filename:'unterricht-raum.js'});
const classroom=readFileSync('public/unterricht.html','utf8');
if(!classroom.includes('id="overlay"') || !classroom.includes('id="stream"') ||
   !classroom.includes('data-tool="laser"') || !classroom.includes('data-tool="pfeil"') ||
   !classroom.includes('id="teilen"'))
  throw Error('Classroom screen sharing / laser / annotations missing');
if(!embedded.includes("data-action=\"start-lesson\"") ||
   !embedded.includes("materialien/import") ||
   !embedded.includes("location.assign('/unterricht.html?raum='"))
  throw Error('Training module missing linked Google presentations, import or classroom launcher');
// Datenschutz: NEVER send an unrestricted desktop or another browser tab.
// Region Capture is mandatory and the crop must finish BEFORE pc.addTrack().
if(!roomScript.includes('CropTarget.fromElement($("tafel"))') ||
   !roomScript.includes('await video.cropTo(await CropTarget.fromElement($("tafel")))') ||
   !roomScript.includes('await cropOwnBoard(display)') ||
   !roomScript.includes('peer.addTrack(video,display)') ||
   !roomScript.includes('getDisplayMedia(') ||
   !roomScript.includes('preferCurrentTab:true') ||
   !roomScript.includes('surfaceSwitching:"exclude"'))
 throw Error('Classroom must crop exclusively to the presentation DOM element before WebRTC can send frames');
if(roomScript.indexOf('await cropOwnBoard(display)')>roomScript.indexOf('peer.addTrack(video,display)'))
 throw Error('Uncropped screen could be transmitted before Region Capture has completed');
if(!roomScript.includes('setCaptureHandleConfig') ||
   !roomScript.includes('getCaptureHandle()') ||
   !roomScript.includes('captured.handle!==captureHandle'))
 throw Error('Capture Handle should fail closed for a wrong selected tab');
if(!classroom.includes('id="aktualisieren"') ||
   !roomScript.includes('fresh.searchParams.set("idv_reload"') ||
   !classroom.includes('id="sendestatus"'))
 throw Error('Google Slides reload and simplified teaching-status UI missing');
if(classroom.includes('body.presentation-locked{height:100dvh') ||
   !classroom.includes('body.presentation-locked #tafel{') ||
   !classroom.includes('body.presentation-locked .workspace-main{position:sticky') ||
   !classroom.includes('class="board-tools"'))
 throw Error('The 16:9 board must stay pinned, with accessible moderation tools and no document scroll lock');
if(!roomScript.includes('document.body.classList.add("presentation-locked")') ||
   !roomScript.includes('document.body.classList.remove("presentation-locked")') ||
   !roomScript.includes('pinPresentation();') ||
   !roomScript.includes('unpinPresentation();'))
 throw Error('Pinned presentation mode must activate on sharing and reset when stream ends');
if(roomScript.indexOf('pinPresentation();')>roomScript.indexOf('display=await navigator.mediaDevices.getDisplayMedia(') ||
   roomScript.indexOf('await cropOwnBoard(display)')>roomScript.indexOf('peer.addTrack(video,display)'))
 throw Error('The capture must be pinned and cropped before its first WebRTC transmission');
if(!roomScript.includes('video.contentHint="detail"') ||
   !roomScript.includes('maxBitrate=12000000') ||
   !roomScript.includes('scaleResolutionDownBy=1') ||
   !roomScript.includes('degradationPreference="maintain-resolution"') ||
   !roomScript.includes('frameRate:{ideal:15,max:15}'))
 throw Error('Slide stream needs text-focused quality, consistent aspect ratio and bounded 15fps');

if(!embedded.includes('<th>Erstellt von</th>') || !embedded.includes("esc(r.erstellt_von||'Unbekannter Ausbilder')"))
 throw Error('Classroom dashboard must display the recorded creator of each room');
const signaling=readFileSync('php/AusbildungUnterricht.php','utf8');
if(!signaling.includes("einladung_hash") || !signaling.includes("teilnehmer_hash") ||
   !signaling.includes("ausbilder_user_id") || !signaling.includes("unterrichtGastRaum"))
  throw Error('Lesson signaling must validate hashed invitation, learner seat and presenter');
const migration=readFileSync('scripts/mysql/2026-11-24-ausbildung-unterricht.sql','utf8');
if(!migration.includes('CREATE TABLE IF NOT EXISTS ausbildung_unterricht'))
  throw Error('Additive lesson migration missing');

console.log('Ausbildung native integration, no extra admin page and public AuLK catalog: OK');

for(const key of ['ausbildung-pma','ausbildung-pka','ausbildung-ausbilder','ausbildung-materialien','ausbildung-unterricht']){
 if(!navigation.includes("'"+key+"'"))throw Error('Missing sidebar item '+key);
}
if(!embedded.includes('allowedRoute')||!embedded.includes("['ausbilder','materialien'].includes(next)")||!sharedNav.includes("m==='dash'||m==='design'"))
 throw Error('Training administration visibility and personal design access must be role-aware');

if(navigation.includes("'ausbildung-kka'")||!sharedNav.includes("track:'PKA-KKA'")||!embedded.includes("monitorMatches(selected.anwaerter.laufbahn,track)")||!embedded.includes('<th>Laufbahn</th>'))
 throw Error('PKA and KKA must share a monitor while retaining their track identity and detail views');
if(!embedded.includes('data-action="rsa"')||!embedded.includes("a.laufbahn==='PMA'")||!aulk.includes('RSA-Schulung (Pflicht)'))
 throw Error('PMA RSA control or public status missing');

if(!embedded.includes('data-action="open" data-id="'+ "'+Number(x.id)+'"+'" aria-label=')||!embedded.includes("detail.anwaerter.laufbahn==='PMA'?'PMA':'PKA-KKA'")||!embedded.includes("tab='monitore';track=targetTrack;selected=detail"))throw Error('Exam overview must open the correct individual trainee monitor');

// Notification preferences: normal instructors may receive notices but cannot configure them.
const notificationCan=new Function(sharedNav+'\nreturn panelCan;')();
for(const [rolle,ausbildung,expected] of [["Administrator",0,true],["Leitungsdienst",0,true],["Polizeirat",0,true],["Ausbildungsleitung",0,true],["Ausbilder",1,false],["Ausbilder",2,true],["Mitarbeiter",2,false],["Unbekannt",2,false]]){
 if(notificationCan({rolle,rechte:{ausbildung,por:2}},'benachrichtigungen')!==expected)throw Error('Wrong notification settings permission: '+rolle+'/'+ausbildung);
}

// Both types of login must start on the shared welcome dashboard unless returning to a training view.
if(!index.includes("else if(can('dash'))tab='dash';")||!index.includes("if(tab==='dash'&&ausbildungKonto())")||!index.includes("dashboardJonasHtml()+'</section><div class=\"box\"><h3>Ausbildung"))throw Error('Shared welcome dashboard missing for training logins');

// Both public monitor pages must show the same server-calculated seven-day duration.
for(const path of ['public/aulk.html','public/ausbildung-status.html']){
 const page=readFileSync(path,'utf8');
 const start=page.indexOf('function minimumView('),end=page.indexOf('function minimumCard(',start);
 if(start<0||end<0||!page.includes('mindestzeit'))throw Error(path+': minimum time display missing');
 const view=new Function(page.slice(start,end)+';return minimumView;')();
 const cases=[[{tage:4,resttage:3,erfuellt:false,ab:'2026-11-29'},4,false,'Noch 3 Tage'],[{tage:7,resttage:0,erfuellt:true},7,true,'Mindestzeit erfüllt'],[{tage:12,resttage:0,erfuellt:true},7,true,'Mindestzeit erfüllt'],[null,null,false,'Laufbahnbeginn nicht verfügbar']];
 for(const [m,days,ready,label] of cases){const v=view(m);if(v.days!==days||v.ready!==ready||v.label!==label)throw Error(path+': minimum status mismatch');}
 if(view(cases[0][0]).date!=='29.11.2026')throw Error(path+': minimum date format');
}

const deckSource=readFileSync('php/AusbildungDecks.php','utf8');
for(const id of ['10N4qSdER6y7qLKGPlDf4qFQI7fDi1lc8eWIBvgYC75U','1OF_AHUD5lPD2yxlUCTuBv-Qja7Pbz_2MNqujqOTkISM','1AqXgOrLXX7dogqjQEbS10qaqdEyglpno60WQ00a6a_I'])if(!deckSource.includes(id))throw Error('Missing updated Weiterbildung '+id);
if(!deckSource.includes('ausbildung_decks_v20261127')||!deckSource.includes('FOR UPDATE'))throw Error('One-time safe seed marker missing');
if(!embedded.includes('data-action="edit-material"')||!embedded.includes("method:id?'PATCH':'POST'"))throw Error('Direct editing of material links missing');

const lessonFits=new Function(embedded.match(/const lessonParticipantFits=.*?;/)[0]+'return lessonParticipantFits;')();
for(const [code,track,expected] of [['PM.1','PMA',true],['PM.1','PM',true],['PM.1','PKA',false],['PK.1','KKA',true],['PK.1','PM',false],['WB',null,true]])if(lessonFits(code,track)!==expected)throw Error('Incorrect classroom participant filter '+code+'/'+track);
if(!embedded.includes('unterrichtLadefehler')||!embedded.includes('unterrichtFreigabeGrund'))throw Error('Classroom errors must not be silently swallowed');

const selectorLine=embedded.split('\n').find(x=>x.includes("const trackBtn=e.target.closest"));
let participantRenderCount=0;
const clickRoute=new Function('e','render',"let track='',selected=null,editing=null;"+selectorLine);
const fakeOption={closest:selector=>selector==='[data-track]'?{dataset:{track:'PMA'}}:null};
clickRoute({target:fakeOption},()=>participantRenderCount++);
if(participantRenderCount!==0)throw Error('Selecting a participant must not trigger monitor navigation');
clickRoute({target:{closest:selector=>selector==='button[data-track]'?{dataset:{track:'PMA'}}:null}},()=>participantRenderCount++);
if(participantRenderCount!==1)throw Error('Monitor buttons still need to navigate');
const source=embedded.slice(embedded.indexOf('const lessonParticipantFits='),embedded.indexOf('const pill='));
const sync=new Function('document',source+'return lessonSyncParticipants;')({createElement:()=>({dataset:{}})});
const deck={selectedOptions:[{dataset:{code:'PM.1'}}]};
const person={value:'',options:[],replaceChildren(...options){this.options=options;this.value='';}};
const submit={disabled:false},hint={textContent:''};
const root={querySelector:s=>({'#lessonDeck':deck,'#lessonParticipant':person,'#lessonCreateForm button[type="submit"]':submit,'#lessonParticipantHint':hint}[s])};
const people=[{key:'pma',dn:1,name:'PMA Test',laufbahn:'PMA'},{key:'pm',dn:2,name:'Direct PM',laufbahn:'PM'},{key:'pka',dn:3,name:'PKA Test',laufbahn:'PKA'},{key:'wb',dn:4,name:'Other Test',laufbahn:null}];
sync(root,people);
if(person.options.map(o=>o.value).join(',')!==',pma,pm'||person.disabled||!submit.disabled)throw Error('PM trainer must see selectable PMA and PM options');
person.value='pm';sync(root,people);
if(person.value!=='pm'||submit.disabled||person.options[2].dataset.laufbahn!=='PM'||person.options[2].dataset.track!==undefined)throw Error('Valid PM selection must survive redraw');
deck.selectedOptions[0].dataset.code='PK.1';sync(root,people);
if(person.options.map(o=>o.value).join(',')!==',pka'||person.value!==''||!submit.disabled)throw Error('Changing module clears incompatible selection');
deck.selectedOptions[0].dataset.code='WB';sync(root,people);
if(person.options.length!==5)throw Error('WB includes current staff');
deck.selectedOptions[0].dataset.code='PK.1';sync(root,people.slice(0,2));
if(!person.disabled||!submit.disabled||person.options.length!==1)throw Error('Genuine empty cohort cannot create a room');
