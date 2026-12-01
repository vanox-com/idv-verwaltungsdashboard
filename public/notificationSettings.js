/* Persönliche Popup-Einstellungen des angemeldeten Kontos. Keine Änderung fachlicher Freigaben. */
(()=>{
 const groups=[
   {right:'abm',roles:['Administrator','Leitungsdienst','Polizeirat'],title:'Abmeldungen',desc:'Hinweise auf noch nicht entschiedene Abmeldungen.',items:[['abm_offen','Offene Abmeldungen','Zeigt einen Hinweis, wenn Abmeldungen auf Bearbeitung warten.']]},
   {right:'por',title:'POR-Freigaben',desc:'Orange Hinweise für berechtigte Entscheider.',items:[
     ['por_bef','Beförderungsfreigaben','Offene reguläre POR-Freigabeanfragen.'],
     ['por_rang','Rangänderungsanträge','Offene Anträge auf Rangänderung.']
   ]},
   {right:'ausbildung',title:'PMA · Ausbildungsbenachrichtigungen',desc:'Rote Hinweise für berechtigte Ausbilder.',items:[
     ['pma_warnung','Zieltermin nähert sich','Ab Tag 7 bis Tag 9, wenn noch Stimmenpunkte fehlen und weitere Voraussetzungen offen sind.'],
     ['pma_stimmen','Nur Stimmen fehlen','Sofort, wenn Module und RSA erfüllt sind und nur Stimmen fehlen (vor Tag 10 oder ohne Eintrittsdatum).'],
     ['pma_dringend','10-Tage-Ziel erreicht','Ab Tag 10 bei fehlenden Stimmenpunkten.']
   ]}
 ];
 let flags=null,account='',timer=null,inFlight=null,sequence=0,saving=false;
 const keys=groups.flatMap(g=>g.items.map(i=>i[0]));
 const who=()=>String(ME?.id??ME?.dienstnummer??'');
 const allowed=()=>typeof can==='function'&&can('benachrichtigungen');
 // Accounts without access cannot customize popups; their eligible notices stay enabled by default.
 const enabled=key=>keys.includes(key)&&(!allowed()?true:flags?.[key]===true);
 function accept(payload){
   const next=payload?.einstellungen;
   if(!next||!keys.every(k=>typeof next[k]==='boolean'))throw Error('Ungültige Einstellungen vom Server');
   flags=next;window.IDVPMA?.settingsChanged();window.IDVPOR?.settingsChanged();window.IDVAbmHinweise?.settingsChanged();paint();
 }
 function reset(){
   if(account!==who()){account=who();flags=null;sequence++;inFlight=null;window.IDVPMA?.settingsChanged();window.IDVPOR?.settingsChanged();window.IDVAbmHinweise?.settingsChanged();}
 }
 async function refresh(){
   if(!ME)return;reset();if(!allowed()){if(flags||inFlight){flags=null;sequence++;inFlight=null;window.IDVPMA?.settingsChanged();window.IDVPOR?.settingsChanged();window.IDVAbmHinweise?.settingsChanged();}return;}if(saving)return;if(inFlight)return inFlight;
   const id=who(),version=++sequence;
   const pending=(async()=>{try{const data=await api('/benachrichtigungs-einstellungen');if(who()===id&&sequence===version&&allowed())accept(data);}
     catch(e){if(who()===id&&sequence===version){if([401,403].includes(e.status)){flags=null;window.IDVPMA?.settingsChanged();window.IDVPOR?.settingsChanged();window.IDVAbmHinweise?.settingsChanged();}paint();status('Einstellungen konnten nicht geladen werden.',true);}}
   })();
   inFlight=pending;try{await pending;}finally{if(inFlight===pending)inFlight=null;}
 }
 function status(message,error=false){const el=document.querySelector('#nsStatus');if(el){el.textContent=message;el.classList.toggle('error',error);}}
 function paint(){
   document.querySelectorAll('[data-notify-setting]').forEach(b=>{
     const key=b.dataset.notifySetting,on=enabled(key);b.disabled=!flags||saving||!allowed();b.setAttribute('aria-checked',String(on));
     const label=b.parentElement.querySelector('span');if(label)label.textContent=flags?(on?'Aktiv':'Aus'):'Lädt …';
   });
 }
 async function save(key){
   if(!allowed()||!flags||saving||!keys.includes(key))return;
   saving=true;++sequence;paint();status('Speichert …');
   const id=who();
   try{const result=await api('/benachrichtigungs-einstellungen/'+key,{method:'PUT',body:JSON.stringify({aktiv:!enabled(key)})});if(who()===id&&allowed()){accept(result);status('Gespeichert. Gilt nur für deinen Zugang.');}}
   catch(e){status('Speichern fehlgeschlagen: '+e.message,true);}
   finally{saving=false;paint();}
 }
 function open(){
   const root=document.querySelector('#inhalt');if(!root)return;
   if(!allowed()){root.textContent='Keine Berechtigung.';return;}
   root.innerHTML='<section class="notify-settings"><div class="ns-heading"><h1>Benachrichtigungen</h1><p>Hier steuerst du deine eigenen automatischen Popup-Hinweise. Die Einstellungen gelten nur für deinen Zugang und bleiben bei der nächsten Anmeldung erhalten.</p></div>'+
     groups.filter(g=>(!g.roles||g.roles.includes(ME?.rolle))&&(['Administrator','Leitungsdienst'].includes(ME?.rolle)||can(g.right,g.right==='por'?2:1))).map(g=>'<section class="ns-group"><h2>'+g.title+'</h2><p>'+g.desc+'</p>'+g.items.map(([key,label,desc])=>'<div class="ns-row"><div><strong>'+label+'</strong><small>'+desc+'</small></div><div class="ns-control"><span></span><button type="button" role="switch" aria-label="'+label+'" aria-checked="false" data-notify-setting="'+key+'" disabled></button></div></div>').join('')+'</section>').join('')+
     '<div id="nsStatus" class="ns-status" role="status"></div><p class="ns-legend">Das Ausschalten blendet nur deine eigenen Popups aus. Andere Nutzer erhalten ihre Hinweise unverändert. Offene Anträge, Ausbildungsstände, Prüfungsregeln und Rechte bleiben bestehen.</p></section>';
   root.querySelectorAll('[data-notify-setting]').forEach(b=>b.addEventListener('click',()=>void save(b.dataset.notifySetting)));
   paint();void refresh();
 }
 function start(){if(!ME)return;reset();if(!allowed()){if(timer){clearInterval(timer);timer=null;}void refresh();return;}if(!timer)timer=setInterval(()=>{if(!document.hidden)void refresh();},15000);void refresh();}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)start();});
 window.IDVNotificationSettings={enabled,start,open};
})();
