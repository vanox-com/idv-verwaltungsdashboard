/* Gemeinsamer Generator für RP-Verwaltungsdokumente.
   Berechtigungen, Aktenzuordnung und Speicherung werden serverseitig geprüft. */
const DG_GOOGLE_MAIN_ORIGIN='https://pol-panel.identityvalley.de';
/* Opens a newly created Google Doc and shows a clickable link if the
   browser blocks tabs opened from an asynchronous Google OAuth callback. */
window.IDVDokumentOeffnen = function(value) {
  let url;
  try { url = new URL(String(value)); }
  catch { throw new Error('Google hat keinen gültigen Dokumentlink zurückgegeben.'); }
  if (url.protocol !== 'https:' || url.hostname !== 'docs.google.com' ||
      !url.pathname.startsWith('/document/d/')) {
    throw new Error('Ungültiger Google-Dokumentlink.');
  }
  let opened = null;
  try {
    opened = window.open(url.href, '_blank');
    if (opened) opened.opener = null;
  } catch { /* Popup-Blocker: the real link below always works. */ }

  const existing = document.getElementById('idv-document-open-notice');
  if (existing) existing.remove();
  const notice = document.createElement('aside');
  notice.id = 'idv-document-open-notice';
  notice.setAttribute('role', 'status');
  notice.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:99999;max-width:min(380px,calc(100vw - 40px));padding:17px;border:1px solid #52769e;border-radius:12px;background:#18283b;color:#e8f0ff;box-shadow:0 8px 25px #0009;font:14px/1.5 system-ui,sans-serif';
  const heading = document.createElement('strong');
  heading.textContent = 'Google-Dokument erfolgreich erstellt';
  const description = document.createElement('p');
  description.style.cssText = 'margin:8px 0 12px;color:#bbcce0';
  description.textContent = opened
    ? 'Das Dokument wurde in einem neuen Tab geöffnet.'
    : 'Dein Browser hat den neuen Tab möglicherweise blockiert. Öffne das fertige Dokument hier:';
  const link = document.createElement('a');
  link.href = url.href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'Google-Dokument öffnen';
  link.style.cssText = 'color:#acd6ff;font-weight:600;text-decoration:underline';
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Schließen';
  close.style.cssText = 'margin-left:15px;padding:5px 9px;background:transparent;color:inherit;border:1px solid #687f9b;border-radius:6px;cursor:pointer';
  close.addEventListener('click', () => notice.remove());
  notice.append(heading, description, link, close);
  document.body.appendChild(notice);
  return !!opened;
};

const DG_FIELDS={
 datum:['Ausstellungsdatum','date'],unterzeichner:['Polizeilicher Unterzeichner (angemeldetes Konto)','text'],
 rang:['Dienstgrad des Unterzeichners','text'],anrede:['Anrede','select'],
 strasse:['Straße','text'],hausnummer:['Hausnummer','text'],
 wohnort:['Wohnort','text'],beginn:['Beginn des Arbeitsverhältnisses','date'],
 enddatum:['Letzter Arbeitstag','date'],probezeit:['Probezeit (Wochen)','text'],
 taetigkeit:['Nebentätigkeit / Funktion','text'],arbeitgeber:['Arbeitgeber / Unternehmen','text'],
 sachverhalt:['Sachverhalt / Begründung','textarea'],paragraphen:['Verstoß gegen Paragraphen','textarea'],
 begruendung:['Kündigungsgrund','textarea'],stufe:['Abmahnungsstufe','select-stufe'],
 praktikumsdatum:['Praktikumstag','date'],
 uhrzeit_von:['Beginn (Uhrzeit)','time'],uhrzeit_bis:['Ende (Uhrzeit)','time']
};
const DG_TYPES={
 abmahnung:['Abmahnung',['stufe','paragraphen','sachverhalt','anrede']],
 fristgerecht:['Fristgerechte Kündigung',['enddatum','anrede','strasse','hausnummer']],
 fristlos:['Fristlose Kündigung',['begruendung','anrede','strasse','hausnummer']],
 hauptvertrag:['Arbeitsvertrag Hauptberuf',['beginn','probezeit']],
 pmavertrag:['Arbeitsvertrag PMA',['beginn']],
 nebenvertrag:['Arbeitsvertrag Nebenberuf',['beginn','taetigkeit','arbeitgeber']],
 praktikum:['Praktikumsvertrag',['anrede','strasse','hausnummer','wohnort']],
 praktikumsbestaetigung:['Praktikumsbestätigung',['praktikumsdatum','uhrzeit_von','uhrzeit_bis','anrede','strasse','hausnummer']],
 nebenjob:['Nebenjobfreigabe',['arbeitgeber','anrede','strasse','hausnummer']]
};
const dgEsc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let dgCodeClient=null,dgPending=null,dgClientId='',dgScript;
function dgPruefeGooglePortalUrsprung(config){
  // The backend supplies an explicitly configured and validated HTTPS origin.
  // Never accept arbitrary hosts or derive OAuth trust from the request Host alone.
  if(!config?.origin||window.location.origin!==config.origin)
    throw Error('Google-Dokumente bitte auf der für diesen Hoster freigegebenen Portal-Adresse öffnen.');
}
function dgLoadGoogle(){
 if(window.google?.accounts?.oauth2)return Promise.resolve();
 if(!dgScript)dgScript=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src='https://accounts.google.com/gsi/client';script.async=true;
  script.onload=resolve;script.onerror=()=>reject(Error('Google-Anmeldung nicht erreichbar'));
  document.head.appendChild(script);
 });
 return dgScript;
}
void dgLoadGoogle().catch(()=>{});
const dgNow=()=>new Date().toLocaleDateString('sv-SE');
function dgField(key,defaults){
 const [label,type]=DG_FIELDS[key];const value=defaults[key]||'';
 const input=type==='textarea'?'<textarea rows="4" id="dg_'+key+'" maxlength="3000">'+dgEsc(value)+'</textarea>':
 type==='select'?'<select id="dg_'+key+'"><option value="Herr">Herr</option><option value="Frau">Frau</option></select>':
 type==='select-stufe'?'<select id="dg_'+key+'"><option value="1">1. Abmahnung</option><option value="2">2. Abmahnung</option><option value="3">3. Abmahnung</option></select>':
 '<input id="dg_'+key+'" type="'+type+'" value="'+dgEsc(value)+'" maxlength="160">';
 return '<div class="dg-input"><label for="dg_'+key+'">'+label+'</label>'+input+'</div>';
}
const dgBlocks=[
 ['Allgemeiner Pflichtverstoß','Es wurde gegen die geltende Polizeidienstvorschrift verstoßen.'],
 ['Unentschuldigtes Fernbleiben','Die betroffene Person ist dem eingeteilten Dienst ohne rechtzeitige Abmeldung ferngeblieben.'],
 ['Weisungen nicht befolgt','Eine dienstliche Anweisung wurde trotz entsprechender Belehrung nicht befolgt.'],
 ['Wiederholter Verstoß','Der beanstandete Sachverhalt ist trotz vorheriger Hinweise erneut aufgetreten.'],
 ['Dienstliche Pflichten','Die erforderlichen dienstlichen Pflichten wurden nicht in der vorgesehenen Weise erfüllt.']
];
async function dgTextbausteine(){
 let liste=dgBlocks.map(x=>({titel:x[0],inhalt:x[1]}));
 try{if(can('texte')){const more=await api('/textbausteine');if(Array.isArray(more))liste=liste.concat(more);}}catch{}
 const sel=document.getElementById('dg_block');
 if(sel)sel.innerHTML='<option value="">Textbaustein auswählen …</option>'+
   liste.map((x,i)=>'<option value="'+i+'">'+dgEsc(x.titel)+'</option>').join('');
 window.dgCurrentBlocks=liste;
}
async function dgPrepareAuth(){
  try{
   const result=await api('/dokumentgenerator/status');
   if(!result.eingerichtet)throw Error(result.hinweis||'Google OAuth ist noch nicht eingerichtet.');
   dgPruefeGooglePortalUrsprung(result);
   const nameInput=document.getElementById('dg_unterzeichner');
   if(nameInput){
    nameInput.value=result.ersteller||'';
    nameInput.readOnly=true;
    nameInput.title='Wird automatisch aus dem angemeldeten Benutzerkonto übernommen';
   }
   if(!result.erstellerVollstaendig)
    throw Error('Dein Benutzerkonto benötigt einen vollständigen Vor- und Nachnamen für die polizeiliche Unterschrift.');
   await dgLoadGoogle();
   if(!dgCodeClient||dgClientId!==result.clientId){
    dgClientId=result.clientId;
    dgCodeClient=google.accounts.oauth2.initCodeClient({
     client_id:dgClientId,
     // Nur die neue Datei im persönlichen Drive anlegen; Quelle bleibt privat auf dem Server.
     scope:'https://www.googleapis.com/auth/drive.file',
     ux_mode:'popup',select_account:true,
     callback:async response=>{
      const job=dgPending;dgPending=null;if(!job)return;
      try{
       if(!response.code)throw Error('Google-Kontoauswahl abgebrochen');
       const saved=await api('/dokumentgenerator/erstellen',{
        method:'POST',headers:{'Content-Type':'application/json','X-Requested-With':'XMLHttpRequest'},
        body:JSON.stringify({...job.payload,google_code:response.code})
       });
       job.dialog.close();
       window.IDVDokumentOeffnen(saved.url);
       await starten();
      }catch(err){alert('Dokument konnte nicht erstellt werden: '+err.message);}
      finally{if(job.button.isConnected){job.button.disabled=false;job.button.textContent='Mit Google Drive erstellen';}}
     },
     error_callback:err=>{
      if(dgPending){const b=dgPending.button;dgPending=null;b.disabled=false;b.textContent='Mit Google Drive erstellen';}
      if(err.type!=='popup_closed')alert('Google-Anmeldung konnte nicht abgeschlossen werden.');
     }
    });
   }

  }catch(err){throw err;}
}
async function dgShow(typ,nr=0,kontext=0){
 if(!DG_TYPES[typ])return;
 const right=['abmahnung'].includes(typ)?'dis':['fristgerecht','fristlos'].includes(typ)?'kue':['praktikum','praktikumsbestaetigung'].includes(typ)?'praktika':'pers';
 if(!can(right,2))return;
 const person=(D.personal||[]).find(x=>Number(x.personalnummer)===Number(nr));
 // Die Nummer führt die Vertragskategorie, auch bei älteren Akten.
 if(person&&['hauptvertrag','nebenvertrag','pmavertrag'].includes(typ)){
  const n=Number(person.personalnummer);
  typ=n>=50&&n<=60?'nebenvertrag':person.dienstgrad==='Polizeimeisteranwärter'?'pmavertrag':'hauptvertrag';
 }
 const name=person?[person.vorname,person.nachname].join(' '):'Externe Person';
 const defaults={datum:dgNow(),beginn:person?.eintrittsdatum?String(person.eintrittsdatum).slice(0,10):dgNow(),
  unterzeichner:ME?.anzeigename||'',rang:'',
  arbeitgeber:person?.nebenjob||''};
 let dlg=document.getElementById('dgDialog');
 if(!dlg){dlg=document.createElement('dialog');dlg.id='dgDialog';document.body.appendChild(dlg);}
 const contract=['hauptvertrag','pmavertrag','nebenvertrag'].includes(typ);
 let contractStatus=null;
 const fields=['datum','unterzeichner','rang',...DG_TYPES[typ][1]];
 const external=!person&&['praktikum','praktikumsbestaetigung'].includes(typ);
 const own=external?'<fieldset><legend>Praktikant (noch keine Personalakte)</legend>'+
   '<div class="dg-grid">'+
   '<div><label>Vorname</label><input id="dg_ext_vorname" maxlength="120" required></div>'+
   '<div><label>Nachname</label><input id="dg_ext_nachname" maxlength="120" required></div>'+
   '<div><label>Geburtsdatum</label><input type="date" id="dg_ext_geburtsdatum" required></div>'+
   '</div></fieldset>':'';
 const snippets=['abmahnung','fristlos'].includes(typ)?
  '<div class="dg-input"><label for="dg_block">Textbaustein einfügen</label><select id="dg_block"></select><p class="mut">Der Text kann anschließend vollständig bearbeitet werden.</p></div>':'';
 dlg.innerHTML='<div class="dg-head"><div><h2>'+DG_TYPES[typ][0]+'</h2><p class="mut">'+dgEsc(name)+
   (nr?' · Nr. '+Number(nr):'')+'</p></div><button type="button" id="dg_close">✕</button></div>'+
  '<p class="mut">Die Personaldaten werden automatisch aus der Akte eingesetzt. Freitextfelder kannst du bearbeiten. Die Originalvorlage bleibt unverändert. Google darf ausschließlich das fertige Dokument in deinem eigenen Drive erstellen. Die Originalvorlage wird privat auf dem Server bereitgestellt.</p>'+
  '<form id="dg_form">'+own+'<div class="dg-grid">'+
   fields.map(k=>dgField(k,defaults)).join('')+'</div>'+snippets+
  (contract?'<div id="dg_contract_notice" class="mut" style="margin-top:12px">Vertragsstand wird geprüft …</div><label id="dg_replace_label" style="display:none;margin:10px 0;align-items:center;gap:8px"><input type="checkbox" id="dg_replace_contract" style="width:auto"> Bisherigen Arbeitsvertrag durch den neuen ersetzen (alter Vertrag bleibt im Archiv).</label>':'')+
  '<div class="dg-bottom"><span class="fehler" id="dg_error" role="alert"></span><button type="submit" class="p" id="dg_submit">Mit Google Drive erstellen</button></div></form>';
 dlg.showModal();document.getElementById('dg_close').onclick=()=>dlg.close();
 // Name ist ausschließlich aus der Benutzeridentität zu übernehmen.
 const creatorInput=document.getElementById('dg_unterzeichner');
 if(creatorInput){
  creatorInput.readOnly=true;
  creatorInput.title='Der Name wird aus deiner aktuellen Anmeldung übernommen';
 }
 const createButton=document.getElementById('dg_submit');
 createButton.disabled=true;createButton.textContent='Google-Anmeldung wird geladen …';
 const prepareContract=async()=>{
  if(!contract)return;
  contractStatus=await api('/dokumentgenerator/vertrag-status?nr='+Number(nr));
  if(contractStatus.typ!==typ)throw Error('Die Vertragsart hat sich geändert. Bitte die Personalakte neu öffnen.');
  if(!createButton.isConnected)return;
  document.getElementById('dg_contract_notice').textContent=contractStatus.vorhanden?
   'Es ist bereits ein Arbeitsvertrag hinterlegt. Du kannst einen neuen erstellen; der bisherige bleibt im Dokumentenarchiv.':'Noch kein Arbeitsvertrag hinterlegt.';
  document.getElementById('dg_replace_label').style.display=contractStatus.vorhanden?'flex':'none';
 };
 void Promise.all([dgPrepareAuth(),prepareContract()]).then(()=>{
  if(createButton.isConnected){createButton.disabled=false;createButton.textContent='Mit Google Drive erstellen';}
 }).catch(err=>{
  if(!createButton.isConnected)return;
  const fehler=document.getElementById('dg_error');
  if(fehler){
    fehler.textContent=err.message;
    if(window.location.origin!==DG_GOOGLE_MAIN_ORIGIN){
      const link=document.createElement('a');
      link.href=DG_GOOGLE_MAIN_ORIGIN;
      link.target='_blank';
      link.rel='noopener noreferrer';
      link.textContent=' IDV-Hauptdomain öffnen ↗';
      link.style.cssText='display:block;margin-top:8px;color:#b9d8ff;text-decoration:underline';
      fehler.appendChild(link);
    }
  }
  createButton.textContent='Google nicht verfügbar';
 });
 if(snippets){
  void dgTextbausteine();
  document.getElementById('dg_block').onchange=e=>{
   const selected=window.dgCurrentBlocks?.[Number(e.target.value)];
   const target=document.getElementById(typ==='abmahnung'?'dg_sachverhalt':'dg_begruendung');
   if(selected&&target)target.value+=(target.value?'\n':'')+selected.inhalt;
  };
 }
 document.getElementById('dg_form').onsubmit=async e=>{
  e.preventDefault();
  const data={};
  for(const key of fields)data[key]=document.getElementById('dg_'+key)?.value?.trim()||'';
  if(!data.unterzeichner.includes(' ')){document.getElementById('dg_error').textContent='Vor- und Nachname des Unterzeichners angeben.';return;}
  const extern=external?{
   vorname:document.getElementById('dg_ext_vorname').value.trim(),
   nachname:document.getElementById('dg_ext_nachname').value.trim(),
   geburtsdatum:document.getElementById('dg_ext_geburtsdatum').value
  }:null;
  const replace=Boolean(document.getElementById('dg_replace_contract')?.checked);
  if(contract&&(!contractStatus||(contractStatus.vorhanden&&!replace))){
   document.getElementById('dg_error').textContent='Bitte bestätige, dass der bisherige Vertrag ersetzt werden soll.';return;
  }
  document.getElementById('dg_error').textContent='';
  const request={typ,nr:Number(nr)||0,kontext:Number(kontext)||0,felder:data,extern,
   ...(contract?{vertrag_ersetzen:replace,vertrag_stand:contractStatus.stand}:{})};
  const btn=document.getElementById('dg_submit');btn.disabled=true;
  btn.textContent='Google-Anmeldung …';
  if(!dgCodeClient){
   document.getElementById('dg_error').textContent='Google-Anmeldung wird vorbereitet. Bitte erneut versuchen.';
   btn.disabled=false;btn.textContent='Mit Google Drive erstellen';return;
  }
  dgPending={payload:request,dialog:dlg,button:btn};
  try{dgCodeClient.requestCode();}
  catch(err){dgPending=null;document.getElementById('dg_error').textContent=err.message;btn.disabled=false;btn.textContent='Mit Google Drive erstellen';}
 };
}
window.dgShow=dgShow;
window.dgArchivLaden=async (nr,target)=>{
 const el=document.getElementById(target);if(!el)return;
 try{
  let docs=await api('/dokumentgenerator/archiv'+(nr?'?nr='+Number(nr):''));
  if(target==='dgPraktikaArchiv')docs=docs.filter(d=>['praktikum','praktikumsbestaetigung'].includes(d.typ));
  if(!el.isConnected)return;
  el.innerHTML=docs.length?docs.map(x=>'<div class="dashboard-line"><span>'+dgEsc(x.titel)+' · '+new Date(x.erstellt).toLocaleDateString('de-DE')+
   '</span><a class="l" target="_blank" rel="noopener noreferrer" href="'+dgEsc(x.url)+'">Dokument öffnen</a></div>').join(''):
   '<p class="mut">Noch keine generierten Dokumente.</p>';
 }catch(err){el.textContent='Archiv nicht verfügbar: '+err.message;}
};
window.dgPraktika=()=>{
 const persons=(D.personal||[]).filter(p=>p.vorname&&p.nachname);
 return '<h1>Praktika</h1><p class="mut">Praktikumsverträge und Bestätigungen erstellen. Auch Praktikanten ohne Personalnummer sind möglich.</p>'+
 '<div class="box">'+(can('praktika',2)?
 '<label for="dgPraktikaPerson">Personalakte übernehmen (optional)</label>'+
 '<select id="dgPraktikaPerson"><option value="0">Externer Praktikant – Daten manuell eintragen</option>'+
 persons.map(p=>'<option value="'+Number(p.personalnummer)+'">'+dgEsc(p.personalnummer+' · '+p.vorname+' '+p.nachname)+'</option>').join('')+'</select>'+
 '<div style="margin-top:12px"><button class="p" type="button" data-dg-type="praktikum">Praktikumsvertrag erstellen</button> '+
 '<button type="button" data-dg-type="praktikumsbestaetigung">Praktikumsbestätigung erstellen</button></div>':
 '<p class="mut">Du hast nur Leserechte für diesen Bereich.</p>')+'</div>'+
 '<section class="box"><h3>Praktikumsarchiv</h3><div id="dgPraktikaArchiv">Lade …</div></section>';
};
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-dg-type]');
 if(b){const k=Number(b.dataset.dgContext||0),nr=Number(b.dataset.dgNr||document.getElementById('dgPraktikaPerson')?.value||0);void dgShow(b.dataset.dgType,nr,k);}
});
