/* Run with Node.js from the repository root; no credentials or production API. */
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const context=vm.createContext({window:{},document:{documentElement:{},addEventListener(){}},console,Intl,Date,Map,Set});
for(const f of ['panel-navigation.js','activity-control.js','panel-focus.js','rulebook.js'])
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/assets',f),'utf8'),context);
const result=vm.runInContext(`
const u={rolle:'Polizeirat',rechte:{pers:1,dienstzeiten:1,abm:1}};
const a={personalnummer:1,vorname:'Tobias',nachname:'Renner',status:'Aktiv',eintrittsdatum:'2025-01-01'};
const b={personalnummer:2,vorname:'Lou',nachname:'Beckenbauer',status:'Aktiv'};
const c={personalnummer:3,vorname:'Jonas',nachname:'Schulz',status:'Aktiv'};
const p={from:'2026-11-01',to:'2026-11-30'};
const dir=[{name:'Tobias Renner',citizenid:'abc'},{name:'Lou Beckenbauer',citizenid:'xyz'}];
const act=window.IDVActivityControl;
const rows=act.classify([a,b,c],dir,[{citizenid:'abc',minuten:719},{citizenid:'xyz',minuten:720}],p);
const zero=act.classify([a],dir,[],p)[0];
const dup=act.classify([a],dir.concat({name:'Tobias Renner',citizenid:'another'}),[],p)[0];
const absent=act.absencesFor(a,[{dienstnummer:'01',von:'02.11.2026',bis:'10.11.2026'},{dienstnummer:1,von:'2026-08-01',bis:'2026-08-05'},{dienstnummer:2,von:'2026-11-02',bis:'2026-11-10'}],p.from,p.to);
const groups=window.IDVFocus.groups(u), mods=MODS.filter(m=>panelCan(u,m[0])&&m[0]!=='dash').map(m=>m[0]);
const rule=window.IDVRulebook; const diff=rule.diffLines('A\\nAlter Text\\nB\\nEntfernt\\nC','A\\nNeuer Text\\nB\\nC\\nNeu');
JSON.stringify({diff:diff.map(x=>x.kind),states:rows.map(r=>r.state),zero:zero.minutes,duplicate:dup.state,abm:absent.length,access:[panelCan(u,'aktivitaet'),panelCan(u,'regelki'),panelCan({rolle:'Ausbilder',rechte:{pers:2,dienstzeiten:2}},'regelki'),panelCan({rolle:'Polizeirat',rechte:{pers:1,dienstzeiten:0}},'aktivitaet')],groups:groups.flatMap(g=>g.items.map(m=>m[0])).sort(),mods:mods.sort(),sections:window.IDVRulebook.sections('§1 Grundsatz\\nText\\n§2 Pflicht\\nText').length})`,context);
const r=JSON.parse(result);
assert.deepEqual(r.states,['flag','ok','unknown']);
assert.equal(r.zero,0);
assert.equal(r.duplicate,'unknown');
assert.equal(r.abm,1);
assert.deepEqual(r.access,[true,true,false,false]);
assert.deepEqual(r.groups,r.mods);
assert.equal(r.sections,2);
assert.deepEqual(r.diff,['same','changed','same','removed','same','added']);
console.log('PASS: threshold, zero, duplicates, absences, roles, navigation completeness, reader section parsing.');
