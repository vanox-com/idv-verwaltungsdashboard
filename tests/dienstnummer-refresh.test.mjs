import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../public/liveUpdates.js',import.meta.url),'utf8');

// Focused headless smoke test of the live reconciliation dispatcher:
// render() rebuilds the async POR box, and updateView must reload its data.
function makeHarness(tab){
  const counts={dn:0,persRanks:0,rank:0};
  const area={childNodes:[],querySelectorAll:()=>[]};
  const document={
    querySelector:s=>s==='#inhalt'?area:null,
    createElement:()=>({childNodes:[],innerHTML:''}),
    addEventListener:()=>{},
    activeElement:null
  };
  const window={scrollY:0,scrollTo:()=>{},EventSource:null};
  const context={
    window,document,tab,
    ME:{rolle:'Polizeirat'},D:{},
    can:()=>true,
    personalFiltern:()=>{},
    ladePersonalRangantraege:()=>{counts.persRanks++;},
    ladeRangantraege:()=>{counts.rank++;},
    ladeDashboardMeldungen:()=>{},
    ladeDienstnummerAntraege:()=>{counts.dn++;},
    ...Object.fromEntries(['vDash','vPers','vBef','vSonder','vKue','vDis',
       'vRout','vChk','vRl','vUsers'].map(n=>[n,()=>'<section>Lade …</section>'])),
    console
  };
  vm.runInNewContext(source,context,{filename:'liveUpdates.js',timeout:1000});
  return {counts,refresh:()=>window.IDVLive.updateView()};
}

for(const tab of ['pers','bef']){
  test('Live-Aktualisierung im Tab '+tab+' lädt Dienstnummern-Anträge erneut',()=>{
    const h=makeHarness(tab);
    assert.equal(h.refresh(),true);
    assert.equal(h.counts.dn,1,'POR-Ladefunktion muss aufgerufen werden');
    h.refresh();
    assert.equal(h.counts.dn,2,'auch ein zweiter Refresh muss neu laden');
    if(tab==='pers')assert.equal(h.counts.persRanks,2);
    else assert.equal(h.counts.rank,2);
  });
}

test('Live-Aktualisierung anderer Module fordert keine Dienstnummern-Anträge an',()=>{
  const h=makeHarness('dash');
  assert.equal(h.refresh(),true);
  assert.equal(h.counts.dn,0);
});

test('DN-Dialog defaults to personal renumbering and never silently switches the selected mode',()=>{
 const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 const start=html.indexOf('function dienstnummerAntragOeffnen('),end=html.indexOf('async function dienstnummerEntscheiden(',start);
 const source=html.slice(start,end);
 assert.match(source,/<option value="personal" selected>/);
 const nodes={};
 for(const id of ['dnAbbrechen','dnArt','dnZiel','dnArtInfo','dnAntragForm','dnAlt','dnBegruendung','dnBeantragen','dnFormFehler'])
  nodes['#'+id]={value:'',events:{},addEventListener(k,v){this.events[k]=v;}};
 nodes['#dnArt'].value='personal';nodes['#dnAlt'].value='23';nodes['#dnBegruendung'].value='Wechsel in den Nebenberuf';
 const dlg={querySelector:s=>nodes[s],showModal(){},close(){}};
 const calls=[];
 const fn=new Function('can','D','ME','document','esc','personalArt','api','ladeDienstnummerAntraege','alert',source+';return dienstnummerAntragOeffnen;');
 fn(()=>true,{personal:[{personalnummer:23,status:'Aktiv'},{personalnummer:52,status:'Aktiv'},{personalnummer:53,status:'Aktiv',administrativ_geloescht_am:'2026-11-29'}]}, {},{getElementById:()=>dlg},String,n=>n>=50&&n<=60?'Nebenberuf':'Hauptberuf',async(p,o)=>calls.push(JSON.parse(o.body)),async()=>{},()=>{})(23);
 for(const target of ['52','53','54']){nodes['#dnZiel'].value=target;nodes['#dnZiel'].events.input();assert.equal(nodes['#dnArt'].value,'personal');}
 assert.match(nodes['#dnArtInfo'].textContent,/Nebenberuf/);
 nodes['#dnArt'].value='zugang';nodes['#dnArt'].events.change();assert.equal(nodes['#dnArt'].value,'zugang');
 nodes['#dnArt'].value='personal';
 return nodes['#dnAntragForm'].onsubmit({preventDefault(){}}).then(()=>assert.equal(calls[0].art,'personal'));
});
