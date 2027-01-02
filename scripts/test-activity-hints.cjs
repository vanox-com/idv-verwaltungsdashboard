const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/../public/assets/activity-control.js','utf8');
const env={window:{},document:{createElement:()=>({append(...nodes){this.children=nodes}})}};
const panel=fs.readFileSync(__dirname+'/../public/index.html','utf8');
vm.runInNewContext(panel.slice(panel.indexOf('function personalIstNebenberuf('),panel.indexOf('function personalNummerAbgleichen(')),env);
vm.runInNewContext(source.replace('window.IDVActivityControl={','window.IDVActivityControl={activityHints,personnelChips,dutyDays,'),env);
const period={from:'2026-12-01',to:'2026-12-31'};
const check=(p={},abs=[],events=[])=>Array.from(env.window.IDVActivityControl.activityHints(
 {personalnummer:4,status:'Aktiv',...p},period,abs,events));
assert.deepEqual(check({eintrittsdatum:'28.12.2026'}),['Eintritt 28.12. · 4 Kalendertage']);
assert.deepEqual(check({eintrittsdatum:'2026-12-31'}),['Eintritt 31.12. · 1 Kalendertag']);
assert.deepEqual(check({eintrittsdatum:'2027-01-01'}),[]);
const absence=(von,bis,status='angenommen',dienstnummer='04')=>({von,bis,status,dienstnummer});
assert.deepEqual(check({},[absence('2026-11-25','2026-12-02'),absence('2026-12-02','2026-12-04'),
 absence('2026-12-20','2026-12-22','offen'),absence('2026-12-10','2026-12-20','angenommen','05')]),
 ['Genehmigt abgemeldet · 4 Tage']);
assert.deepEqual(check({urlaub_von:'2026-12-23',urlaub_bis:'2027-01-03'}),['Urlaub 23.12.–31.12.']);
const change=(tag,vorher,nachher,nr=4)=>({tag,vorher,nachher,nr});
const start=change('2026-11-29','Aktiv','Suspendiert');
const end=change('2026-12-06','Suspendiert','Aktiv');
assert.deepEqual(check({},[],[start,end]),['Suspendiert · 01.12.–06.12.']);
assert.deepEqual(check({},[],[start,change('2027-01-06','Suspendiert','Aktiv')]),['Suspendiert · 01.12.–31.12.']);
assert.deepEqual(check({status:'Suspendiert'},[],[change('2027-01-01','Aktiv','Suspendiert')]),[]);
assert.deepEqual(check({status:'Suspendiert'}),[]);
for(const [nr,status,job] of [[49,'Aktiv','Hauptberuf'],[50,'Abgemeldet','Nebenberuf'],[59,'Inaktiv','Nebenberuf'],[60,'Suspendiert','Hauptberuf'],[64,'Aktiv','Hauptberuf']]){
 const chips=env.window.IDVActivityControl.personnelChips({personalnummer:nr,status},'Zuletzt gesehen · 31.12.2026');
 assert.deepEqual(chips.children.map(c=>c.textContent),['Zuletzt gesehen · 31.12.2026',job]);
}
assert.deepEqual(check({},[],[change('2026-12-02','Aktiv','Inaktiv',8)]),[]);
assert.deepEqual(check({eintrittsdatum:'2026-12-28'},[],[start,end]),['Eintritt 28.12. · 4 Kalendertage']);
Object.assign(env,{ME:{id:5},can:()=>true,URLSearchParams});
let calls=0;
env.fetch=async url=>{
 const page=new URL(url,'https://panel.invalid').searchParams.get('page');calls++;
 return {ok:true,json:async()=>({meta:{letzte_seite:2},data:page==='1'?
  [{citizenid:'abc',datum:'2026-12-01',minuten:60},{citizenid:'abc',datum:'2026-12-31',minuten:0}]:
  [{citizenid:'abc',datum:'2026-12-28',minuten:3},{citizenid:'xyz',datum:'2026-12-30',minuten:7}]})};
};
(async()=>{
 const days=await env.window.IDVActivityControl.dutyDays(period,5);
 assert.equal(days.get('abc'),'2026-12-28');
 assert.equal(days.get('xyz'),'2026-12-30');
 await env.window.IDVActivityControl.dutyDays(period,5);
 assert.equal(calls,2);
 console.log('PASS activity context, most recent day and pagination');
})();
