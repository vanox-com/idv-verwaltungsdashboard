const assert=require('node:assert/strict');
const {ranges,summary,pages}=require('../public/assets/duty-stats.js');
const now='2026-12-29';
for(const mode of ['week','month','last','weeks','half','year','all']){
 for(const day of [now,'2024-02-29','2025-01-01','2026-03-30','2026-10-25']){
  const bins=ranges(mode,day);
  for(const [i,b] of bins.entries()){
   assert(b.to>=b.from&&b.to<=day&&Date.parse(b.to)-Date.parse(b.from)<=91*86400000);
   if(i)assert.equal(Date.parse(b.from)-Date.parse(bins[i-1].to),86400000);
  }
  if(mode!=='last')assert.equal(bins.at(-1).to,day);
 }
}
assert.equal(ranges('last','2024-03-01').at(-1).to,'2024-02-29');
const row=(id,name,n)=>({citizenid:id,name,minuten:n,tage:1,kategorien:[{key:'dgl',minuten:12}]});
const s=summary([{from:'2026-11-30',to:'2026-11-30',rows:[row('a','Alt',60),row('b','Neu',240)]},
 {from:'2026-12-01',to:'2026-12-13',rows:[row('a','Neu',300),row('c','C',0)]}]);
assert.deepEqual([s.count,s.minutes,s.days,s.weeks,s.months,s.median],[2,600,3,2,2,300]);
assert.deepEqual(s.people[0],{id:'a',name:'Neu',minutes:360,days:2,dgl:24});
assert.throws(()=>summary([{rows:[{minuten:20}]}]));
(async()=>{
 const r=ranges('month',now)[0];
 assert.deepEqual(await pages(r,async({page})=>({meta:{letzte_seite:2},data:[page]})),[1,2]);
 await assert.rejects(pages(r,async({page})=>({meta:{letzte_seite:2},data:page===1?[1]:[]})));
 console.log('PASS Dienstzeitstatistik: Zeiträume, Rangfolge, ID, Median, DGL, Seiten');
})();
