/* Per-account pending absence notice; no personal absence details in popup. */
(()=>{
 let account='',ids=[],seen=new Set(),toast=null,timer=null,inFlight=false,epoch=0,last=0;
 const who=()=>String(ME?.id??ME?.dienstnummer??'');
 const eligible=()=>Boolean(typeof can==='function'&&['Administrator','Leitungsdienst','Polizeirat'].includes(ME?.rolle)&&can('abm')&&!document.getElementById('app')?.classList.contains('hide'));
 const enabled=()=>window.IDVNotificationSettings?.enabled('abm_offen')===true;
 function hide(){if(toast)toast.hidden=true}
 function reset(){const next=who();if(account!==next){account=next;ids=[];seen=new Set();epoch++;last=0;hide()}}
 function place(){if(!toast||toast.hidden)return;let top=window.innerWidth<=600?12:16;for(const id of ['idvPorHinweis','idvPmaHinweis']){const el=document.getElementById(id);if(el&&!el.hidden)top=Math.max(top,el.getBoundingClientRect().bottom+10)}toast.style.top=top+'px';toast.style.maxHeight=Math.max(80,window.innerHeight-top-12)+'px'}
 function dismiss(){ids.forEach(id=>seen.add(id));hide()}
 function ensure(){if(toast?.isConnected)return toast;
  toast=document.createElement('section');toast.id='idvAbmHinweis';toast.hidden=true;toast.setAttribute('role','status');toast.setAttribute('aria-live','polite');
  toast.innerHTML='<div class="abm-notice-icon" aria-hidden="true">!</div><div class="abm-notice-body"><strong></strong><span></span><button type="button" class="abm-notice-open">Offene Abmeldungen ansehen</button></div><button type="button" class="abm-notice-close" aria-label="Abmeldungshinweis schließen">×</button>';
  document.body.append(toast);
  toast.querySelector('.abm-notice-close').onclick=dismiss;
  toast.querySelector('.abm-notice-open').onclick=()=>{if(eligible()){window.IDVAbmeldungen?.offeneAnzeigen();if(wechsleZuModul('abm'))dismiss()}};
  return toast
 }
 function render(){if(!eligible()||!enabled()){hide();return}reset();if(!ids.some(id=>!seen.has(id))){hide();return}const box=ensure();box.querySelector('strong').textContent=ids.length===1?'Offene Abmeldung':ids.length+' offene Abmeldungen';box.querySelector('.abm-notice-body span').textContent=ids.length===1?'Eine Abmeldung wartet auf Bearbeitung.':ids.length+' Abmeldungen warten auf Bearbeitung.';box.hidden=false;place()}
 function accept(list){if(!eligible())return;reset();ids=[...new Set(list.filter(id=>typeof id==='string'&&id.length>0))];for(const id of seen)if(!ids.includes(id))seen.delete(id);render()}
 function observe(rows){if(!Array.isArray(rows)||!eligible())return;epoch++;accept(rows.filter(x=>x?.status==='offen').map(x=>x.id));last=Date.now()}
 async function refresh(){if(!eligible()){stop();return}reset();if(inFlight||!enabled())return;inFlight=true;const version=epoch,id=who();try{const r=await api('/abmeldungen/hinweise');if(eligible()&&id===who()&&version===epoch&&Array.isArray(r.offen)){accept(r.offen);last=Date.now()}}catch(e){if(version===epoch){hide();if([401,403].includes(e.status))ids=[]}}finally{inFlight=false}}
 function start(){if(!eligible()){stop();return}reset();if(!timer)timer=setInterval(()=>{if(!document.hidden)void refresh()},30000);if(Date.now()-last>1000)void refresh()}
 function stop(){if(timer){clearInterval(timer);timer=null}epoch++;ids=[];seen=new Set();account='';last=0;hide()}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)start()});window.addEventListener('resize',place);
 new MutationObserver(records=>{if(records.some(r=>['idvPorHinweis','idvPmaHinweis'].includes(r.target.id)||(r.target===document.body&&[...r.addedNodes,...r.removedNodes].some(n=>['idvPorHinweis','idvPmaHinweis'].includes(n.id)))))place()}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','style']});
 window.IDVAbmHinweise={start,stop,observe,refresh,settingsChanged:()=>{render();if(enabled())start()}};
})();