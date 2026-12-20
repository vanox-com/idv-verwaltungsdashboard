const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
(async()=>{let b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox']});try{
let p=await b.newPage();p.setDefaultTimeout(8000);p.on('pageerror',console.error);p.on('dialog',d=>d.accept());
let items=[],revision=0,stale=false;
await p.route('https://ac.test/**',async route=>{
 const req=route.request(),u=new URL(req.url()).pathname;
 if(u==='/')return route.fulfill({contentType:'text/html',body:'<body style="background:#0b1521;color:white"><div id="app"></div></body>'});
 if(u.endsWith('/warteliste')){
 if(req.method()==='POST'){
 if(stale)return route.fulfill({status:409,json:{error:'Konflikt'}});
 const d=req.postDataJSON();assert.equal(d.revision,revision++);const i=items.findIndex(v=>v.id===d.id);let o=i<0?{id:String(revision)}:items.splice(i,1)[0];if(d.action!=='remove')items.splice((d.rank??(i<0?items.length+1:i+1))-1,0,{...o,...d});}
 return route.fulfill({json:{items,revision,tests:[{id:'25',name:'Mia Berg',title:'Einstellungstest',date:'2026-12-17',result:'bestanden',reviewer:'1'}]}})}
 return route.fulfill({json:{bereit:true,verwaltung:true,leitung:true,pruefungen:[],vorlagen:[],pruefungsauswahl:[],pruefer:[{id:1,anzeigename:'Lena Maier'}],user:1}})
});
await p.goto('https://ac.test/');await p.addStyleTag({path:'public/assets/pruefungszentrum.css'});await p.addScriptTag({path:'public/assets/assessment-center.js'});await p.evaluate(()=>window.IDVAssessment.open(document.querySelector('#app')));
const click=t=>p.getByRole('button',{name:t,exact:true}).first().click(),f=t=>p.locator('.acq-form').getByLabel(t);
await click('Warteliste');await click('+ Eintragen');await f('Vorhandener Test').selectOption('25');assert.equal(await f('Name').inputValue(),'Mia Berg');assert.equal(await f('Testergebnis').inputValue(),'bestanden');await f('Eindruck').fill('Sehr ruhig.');await click('Speichern');await click('+ Eintragen');await f('Name').fill('Lars Roth');await f('Test geschrieben am').fill('2026-12-12');await click('Speichern');await p.locator('.acq-row').nth(1).waitFor();
assert.deepEqual(items.map(x=>x.name),['Mia Berg','Lars Roth']);
await click('+ Eintragen');assert.equal(await f('Platz auf der Warteliste').getAttribute('placeholder'),'Automatisch · Platz 3');
await f('Name').fill('Nina');await f('Test geschrieben am').fill('2026-12-13');await f('Platz auf der Warteliste').fill('2');
await click('Speichern');await p.locator('.acq-row').nth(2).waitFor();assert.deepEqual(items.map(x=>x.name),['Mia Berg','Nina','Lars Roth']);
await click('Platz 2 von Nina ändern');await f('Platz auf der Warteliste').fill('3');await click('Speichern');
await click('Platz 3 von Nina ändern');await click('Entfernen');await click('Lars Roth einen Platz nach oben');await p.locator('.acq-first strong').getByText('Lars Roth').or(p.locator('.acq-first strong').filter({hasText:'Lars Roth'})).first().waitFor();
await p.setViewportSize({width:375,height:720});
for(const k of ['list','form']){if(k==='form')await click('Bearbeiten');assert(await p.locator('.acq-body').evaluate(x=>x.scrollWidth<=x.clientWidth+1));}
await f('Eindruck').fill('Gespräch vereinbaren');await click('Speichern');await click('Bearbeiten');await click('Entfernen');await p.locator('.acq-first strong').filter({hasText:'Mia'}).waitFor();
await click('Bearbeiten');stale=true;await click('Speichern');await p.getByText('Konflikt',{exact:false}).first().waitFor();await click('Neu laden');await click('Schließen');console.log('PASS',revision,items)
}finally{await b.close()}})()
