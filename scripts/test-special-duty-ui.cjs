/* Mocked DOM and read-only UCP requests; no browser, credentials, or live writes. */
const assert=require('node:assert/strict');
const NativeDate=Date;global.Date=class extends NativeDate{constructor(...a){super(...(a.length?a:['2026-12-20T14:00:00Z']))}static now(){return NativeDate.parse('2026-12-20T14:00:00Z')}};
class Node {
 constructor(tag){this.tagName=tag;this.children=[];this.value='';this.dataset={};this.style={};this.attrs={};this._text='';this.hidden=false;this.isConnected=true;this.classList={toggle(){}}}
 set textContent(s){this._text=String(s);this.children=[]}
 get textContent(){return this._text+this.children.map(n=>n.textContent).join('')}
 get childNodes(){return this.children}
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n)}}
 replaceChildren(...n){this.children=[];this._text='';this.append(...n)}
 setAttribute(k,v){this.attrs[k]=v}
 addEventListener(){}
 remove(){this.parent.children=this.parent.children.filter(x=>x!==this)}
 click(){return this.onclick?.()}
 focus(){}
}
const body=new Node('body');global.document={createElement:t=>new Node(t),body};
global.window={};global.can=()=>true;global.D={personal:[{vorname:'Beispiel',nachname:'Beamter',personalnummer:17}]};
let sessionCalls=0;global.fetch=async url=>{
 const u=new URL(url,'https://panel.test');let data={data:[],meta:{letzte_seite:1}};
 if(u.pathname.endsWith('/config'))data={bereit:true,admin:false};
 if(u.pathname.endsWith('/sessions')){sessionCalls++;assert.equal(u.searchParams.get('from'),'2026-12-18');assert.equal(u.searchParams.get('to'),'2026-12-20');data={data:[{citizenid:'abc',name:'Beispiel Beamter',start:{iso:'2026-12-19T10:00:00+01:00'},ende:{iso:'2026-12-19T14:00:00+01:00'},laeuft:false}],meta:{letzte_seite:1,stand:'2026-12-20T15:00:00+01:00'}}}
 return {ok:true,json:async()=>data};
};
function find(n,p){if(p(n))return n;for(const c of n.children){const found=find(c,p);if(found)return found}}
const flush=()=>new Promise(r=>setImmediate(r));
require('../public/assets/duty-times.js');
(async()=>{
 const root=new Node('main');body.append(root);window.IDVDutyTimes.open(root);await flush();
 const tab=find(root,n=>n.tagName==='button'&&n.textContent.includes('Sonderdienste'));assert(tab);tab.click();await flush();
 assert.equal(sessionCalls,0);assert(find(root,n=>n.tagName==='input'&&n.value==='2026-12-19T12:00'));
 const run=find(root,n=>n.tagName==='button'&&n.textContent==='Auswertung erstellen');assert(run);await run.click();await flush();
 assert.equal(sessionCalls,1);assert(find(root,n=>n.tagName==='td'&&n.textContent==='17'));assert(find(root,n=>n.tagName==='td'&&n.textContent==='2 h 00 min'));assert(find(root,n=>n.tagName==='summary'&&n.textContent==='1 Block ansehen'));
 const csv=find(root,n=>n.tagName==='button'&&n.textContent==='CSV herunterladen');assert(csv&&!csv.disabled);
 const search=find(root,n=>n.attrs['aria-label']==='Teilnehmer suchen');search.value='nicht vorhanden';search.oninput();assert(root.textContent.includes('Keine passenden Teilnehmer.'));
 search.value='';search.oninput();assert(find(root,n=>n.tagName==='td'&&n.textContent==='17'));
 // Switching inputs removes outdated exports/results before re-running.
 const input=find(root,n=>n.tagName==='input'&&n.value==='2026-12-19T12:00');input.value='2026-12-19T13:00';input.oninput();assert(!find(root,n=>n.tagName==='button'&&n.textContent==='CSV herunterladen'));
 console.log('Sonderdienst-Integration: Tab, Vorgabe, manueller Abruf, DN, Dauer, Blöcke, Suchfilter und Zurücksetzen geprüft.');
})().catch(err=>{console.error(err);process.exitCode=1});
