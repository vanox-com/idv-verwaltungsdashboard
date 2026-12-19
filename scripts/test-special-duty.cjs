const assert=require('node:assert/strict');
global.window={};
require('../public/assets/duty-times.js');
const {eventWindow,localBerlinTime,aggregateEvent,eventPages,eventCsv,eventDuration}=window.IDVDutyTimes;
const start='2026-12-19T12:00',end='2026-12-20T12:00';
const closed=eventWindow(start,end,Date.parse('2026-12-20T14:00:00Z'));
assert.equal(closed.from,Date.parse('2026-12-19T11:00:00Z'));
assert.equal(closed.to-closed.from,86400000);
assert.equal(closed.queryFrom,'2026-12-18');
assert.equal(closed.queryTo,'2026-12-20');
const ongoing=eventWindow(start,end,Date.parse('2026-12-19T15:00:00Z'));
assert.equal(ongoing.provisional,true);assert.equal(ongoing.queryTo,'2026-12-19');
assert.equal(eventWindow(start,end,closed.from-1).started,false);
assert.throws(()=>eventWindow(end,start),/Ende/);
assert.throws(()=>localBerlinTime('2026-03-29T02:30'),/Zeitumstellung/);
assert.throws(()=>localBerlinTime('2026-10-25T02:30'),/Zeitumstellung/);
assert.equal(localBerlinTime('2026-07-12T12:00'),Date.parse('2026-07-12T10:00:00Z'));
const session=(citizenid,name,start,ende,laeuft=false)=>({citizenid,name,start:{iso:start},ende:ende?{iso:ende}:null,laeuft});
const roster=[{vorname:'Tobias',nachname:'Test',personalnummer:12},{vorname:'Lena',nachname:'Test',personalnummer:21}];
const sessions=[
 session('a','Tobias Test','2026-12-19T10:00:00+01:00','2026-12-19T13:00:00+01:00'),
 session('a','Tobias Test','2026-12-19T12:30:00+01:00','2026-12-19T14:00:00+01:00'),
 session('a','Tobias Test','2026-12-19T12:30:00+01:00','2026-12-19T14:00:00+01:00'),
 session('a','Tobias Test','2026-12-20T11:00:00+01:00','2026-12-20T14:00:00+01:00'),
 session('b','Lena Test','2026-12-19T12:00:00+01:00','2026-12-19T12:45:00+01:00'),
 session('b','Lena Test','2026-12-20T12:00:00+01:00','2026-12-20T13:00:00+01:00'),
 session('c','Unbekannt Test','2026-12-19T15:00:00+01:00','2026-12-19T16:00:00+01:00'),
 session('d','Nicht dabei','2026-12-19T08:00:00+01:00','2026-12-19T12:00:00+01:00')
];
const rows=aggregateEvent(sessions,roster,closed.from,closed.to);
assert.equal(rows.length,3);assert.equal(rows[0].dn,'12');assert.equal(rows[0].ms,3*3600000);assert.equal(rows[0].intervals.length,2);
assert.equal(rows[1].dn,'');assert.equal(rows[2].dn,'21');assert.equal(rows[2].ms,45*60000);
const duplicate=aggregateEvent([...sessions,session('z','Tobias Test','2026-12-19T15:00:00+01:00','2026-12-19T15:15:00+01:00')],roster,closed.from,closed.to);
assert(duplicate.filter(r=>r.name==='Tobias Test').every(r=>!r.dn));
assert(aggregateEvent(sessions,[...roster,{...roster[0]}],closed.from,closed.to).find(r=>r.id==='a').dn==='');
const running=session('a','Tobias Test','2026-12-19T12:00:00+01:00',null,true);
running._reportStand=ongoing.cutoff-120000;const live=aggregateEvent([running],roster,ongoing.from,ongoing.cutoff);
assert(live[0].running);assert.equal(live[0].ms,ongoing.cutoff-ongoing.from-120000);
assert.throws(()=>aggregateEvent([session('x','Nobody','bad',null,false)],roster,closed.from,closed.to),/Einstempelzeit/);
assert.throws(()=>aggregateEvent([session('x','Nobody','2026-12-19T14:00:00+01:00',null,false)],roster,closed.from,closed.to),/Ausstempelzeit/);
assert.equal(eventDuration(3661000),'1 h 01 min 01 s');
const csv=eventCsv(rows,closed);assert(csv.startsWith('\ufeff'));assert(csv.includes('"12";"Tobias Test";"3 h 00 min"'));
assert(eventCsv([{...rows[0],name:'=SUM(1)'}],closed).includes('"\'=SUM(1)"'));
(async()=>{
 const calls=[];const data=await eventPages({from:'2026-12-18',to:'2026-12-20'},()=>true,()=>{},async(path,p)=>{calls.push(p.page);return {data:[sessions[p.page-1]],meta:{letzte_seite:2,stand:'2026-12-20T13:00:00+01:00'}}});
 assert.deepEqual(calls,[1,2]);assert.equal(data.length,2);
 await assert.rejects(eventPages({},()=>true,()=>{},async(path,p)=>({data:[],meta:{letzte_seite:p.page===1?2:3}})),/geändert/);
 await assert.rejects(eventPages({},()=>true,()=>{},async()=>({data:[],meta:{letzte_seite:26}})),/Zu viele/);
 console.log('Sonderdienste: Grenzzeiten, Sommerzeit, Mehrfachschichten, Dubletten, laufende Dienste, Zuordnung, CSV und Pagination erfolgreich geprüft.');
})().catch(err=>{console.error(err);process.exitCode=1});
