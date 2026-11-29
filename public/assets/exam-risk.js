/* Shared browser-event review heuristic. Not a probability or a disciplinary decision. */
(()=>{'use strict';
function assess(focus,status){
 const f=focus&&typeof focus==='object'?focus:{};
 const events=Array.isArray(f.events)?f.events.filter(e=>e&&typeof e==='object'):[];
 const count=(...types)=>events.filter(e=>types.includes(e.ereignis)).length;
 const raw=Number(f.wechsel),switches=Math.max(Number.isFinite(raw)?Math.max(0,Math.floor(raw)):0,count('verlassen'));
 const paste=count('paste'),attempts=count('paste_versuch'),copies=count('copy','cut'),reloads=count('reload'),fullscreen=count('vollbild_aus');
 const incomplete=Boolean(f.limit)||!events.length;
 const signals=[
  {label:'Tab-/Fensterwechsel',count:switches,points:switches===0?0:Math.min(5,1+Math.floor((switches-1)/2)),hint:'Auch technische oder unbeabsichtigte Fokuswechsel sind möglich.'},
  {label:'Registrierte Einfügevorgänge',count:paste,points:Math.min(9,paste*3),hint:'Einfügeereignis erkannt; Herkunft und Inhalt sind unbekannt.'},
  {label:'Einfügeversuche',count:attempts,points:Math.min(2,attempts),hint:'Tastenkürzel ohne bestätigtes Einfügen.'},
  {label:'Kopieren / Ausschneiden',count:copies,points:Math.min(2,copies),hint:'Kein Nachweis einer externen Informationsquelle.'},
  {label:'Neuladen',count:reloads,points:Math.min(2,reloads),hint:'Kann durch Verbindungs- oder Browserprobleme entstehen.'},
  {label:'Vollbild verlassen',count:fullscreen,points:Math.min(2,fullscreen),hint:'Technischer Hinweis, kein Beweis.'}
 ];
 const points=signals.reduce((n,x)=>n+x.points,0);
 const strong=paste>=3||(paste>=1&&switches>=3&&points>=8)||(paste>=2&&points>=8);
 let level=strong?'high':points>=4||paste>0?'medium':'low';
 if(!points&&(incomplete||status==='bereit'))level='unknown';
 const questions=Array.from(new Set(events.filter(e=>e.ereignis==='paste'&&Number.isInteger(e.frage)&&e.frage>0).map(e=>e.frage))).sort((a,b)=>a-b);
 return {level,points,signals,questions,incomplete,limited:Boolean(f.limit),eventCount:events.length,live:status==='laufend',notStarted:status==='bereit'};
}
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
function render(p){
 const r=assess(p.fokus,p.status);
 const labels={unknown:'Nicht ausreichend beurteilbar',low:'Geringe Auffälligkeit',medium:'Erhöhte Auffälligkeit',high:'Hohe Auffälligkeit'};
 const hints={unknown:'Es liegen keine ausreichenden Ereignisdaten für eine Einschätzung vor.',low:'Die erfassten Ereignisse liefern wenige oder keine auffälligen Hinweise.',medium:'Die erfassten Hinweise sollten im Zusammenhang mit den Antworten geprüft werden.',high:'Mehrere gewichtete Hinweise oder wiederholte Einfügeereignisse – eine gezielte manuelle Prüfung wird empfohlen.'};
 const root=make('section',undefined,'review-risk review-risk-'+r.level);root.setAttribute('aria-label','Schummelrisiko – technische Auffälligkeit');
 const top=make('div',undefined,'review-risk-top'),mark=make('span',r.level==='unknown'?'?':r.level==='low'?'✓':'!','review-risk-icon'),copy=make('div',undefined,'review-risk-copy');
 copy.append(make('small','PRÜFUNGSINTEGRITÄT · TECHNISCHE RISIKOEINSCHÄTZUNG'),make('h3',labels[r.level]),make('p',hints[r.level]));
 const scale=make('div',undefined,'review-risk-scale');for(const [key,label] of [['low','Gering'],['medium','Erhöht'],['high','Hoch']]){const x=make('span',label,'review-risk-step '+key+(r.level===key?' selected':''));if(r.level===key)x.setAttribute('aria-current','true');scale.append(x)}
 top.append(mark,copy,scale);root.append(top);
 const relevant=r.signals.filter(s=>s.count>0);
 if(relevant.length){const chips=make('div',undefined,'review-risk-signals');for(const x of relevant){const chip=make('span',x.count+' × '+x.label,'review-risk-chip');chip.title=x.hint;chips.append(chip)}root.append(chips)}
 if(r.questions.length)root.append(make('p','Einfügeereignisse bei Frage '+r.questions.slice(0,12).map(n=>'#'+n).join(', ')+(r.questions.length>12?' und weiteren Fragen.':'.'),'review-risk-context'));
 if(r.limited)root.append(make('p','Protokolllimit erreicht: Die Einschätzung basiert auf unvollständigen Daten.','review-risk-context'));
 else if(r.incomplete)root.append(make('p',r.notStarted?'Die Prüfung hat noch nicht begonnen.':'Keine detaillierten Ereignisse aufgezeichnet. Fehlende Daten sind kein Entlastungsnachweis.','review-risk-context'));
 if(r.live)root.append(make('p','Vorläufige Einschätzung während der laufenden Prüfung.','review-risk-context'));
 const d=make('details',undefined,'review-risk-explain');d.append(make('summary','Wie wird die Auffälligkeit eingeschätzt?'));const list=make('ul');for(const x of r.signals)list.append(make('li',x.label+': '+x.count+' Ereignis(se) · '+x.points+' Indikatorpunkt(e). '+x.hint));d.append(list,make('p','Regelbasierte Orientierung: Ein einzelner Fokuswechsel ist gering gewichtet. Ein registriertes Einfügeereignis oder mindestens vier Indikatorpunkte ergeben eine erhöhte Auffälligkeit. Hoch wird erst bei wiederholtem Einfügen bzw. einer Kombination von Einfügen und mehreren Fokuswechseln erreicht. Fragenavigation und Rückkehr werden nicht als zusätzliche Risikosignale gewertet.'));root.append(d);
 root.append(make('p','Hinweis: Keine Schummelwahrscheinlichkeit und kein Täuschungsnachweis. Die Bewertung und die Entscheidung bleiben beim Prüfer; keine automatische Sanktion oder Punkteänderung.','review-risk-disclaimer'));return root;
}
window.IDVExamRisk={assess,render};
})();