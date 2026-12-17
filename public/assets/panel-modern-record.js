/* Modern-only personnel dossier: rearrange existing nodes, preserve handlers and data gates. */
(()=>{'use strict';
function reset(dialog){if(dialog)delete dialog.dataset.modernRecord;}
function initials(p){return [p?.vorname,p?.nachname].map(v=>String(v||'').trim().charAt(0)).join('').toUpperCase()||'–';}
function decorate(dialog,p){
 reset(dialog);
 if(window.IDVModern?.mode()!=='modern'||!dialog)return false;
 const title=dialog.querySelector(':scope > h2'),subtitle=dialog.querySelector(':scope > .mut'),rank=dialog.querySelector(':scope > .pers-rank-preview'),details=dialog.querySelector(':scope > .pers-detail'),actions=dialog.querySelector(':scope > .actions');
 if(!title||!rank||!details||!actions)return false;
 const sections=[['Stammdaten',details]];
 for(const node of Array.from(dialog.children)){
   if(node.classList.contains('pers-activity'))sections.push(['Aktivität',node]);
   else if(node.classList.contains('pers-documents'))sections.push(['Dokumente',node]);
   else if(node.querySelector('#personalVerlauf'))sections.push(['Laufbahn',node]);
   else if(node.querySelector(':scope > h3')?.textContent==='Disziplinarmaßnahmen')sections.push(['Disziplinarakte',node]);
   else if(node.classList.contains('copnet-box'))sections.push(['Zugangsdaten',node]);
 }
 const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
 const hero=make('header','modern-record-hero'),avatar=make('div','modern-record-avatar',initials(p)),copy=make('div','modern-record-copy');
 copy.append(make('p','modern-record-eyebrow','PERSONALAKTE · DN '+String(p.personalnummer??'–')),title,rank);
 const badges=make('div','modern-record-badges');
 badges.append(make('span','modern-record-status'+(p.status==='Aktiv'?' is-active':''),p.status||'–'),make('span','modern-record-group',p.gruppe||'–'));copy.append(badges);hero.append(avatar,copy);
 const close=make('button','modern-record-close','×');close.type='button';close.setAttribute('aria-label','Personalakte schließen');close.addEventListener('click',()=>dialog.querySelector('#persAbbrechen')?.click());hero.append(close);
 const nav=make('div','modern-record-tabs');nav.setAttribute('role','tablist');nav.setAttribute('aria-label','Personalakte Bereiche');
 const content=make('div','modern-record-content');
 const tabs=[];
 function select(index,animate=true){tabs.forEach((v,i)=>{const on=i===index;v.button.setAttribute('aria-selected',String(on));v.button.tabIndex=on?0:-1;v.panel.hidden=!on;if(on){const activity=v.panel.querySelector('details.pers-activity');if(activity)activity.open=true;}});if(animate)window.IDVMotion?.play(tabs[index].panel,'tab');}
 for(const [label,node] of sections){
   const index=tabs.length,id='modern-record-'+index;
   const button=make('button','modern-record-tab',label);button.type='button';button.id=id+'-tab';button.setAttribute('role','tab');button.setAttribute('aria-controls',id);
   const panel=make('section','modern-record-pane');panel.id=id;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',button.id);panel.append(node);
   button.addEventListener('click',()=>select(index));
   button.addEventListener('keydown',e=>{let next=index;if(e.key==='ArrowRight')next=(index+1)%tabs.length;else if(e.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=tabs.length-1;else return;e.preventDefault();select(next);tabs[next].button.focus();});
   tabs.push({button,panel});nav.append(button);content.append(panel);
 }
 subtitle?.remove();
 dialog.prepend(hero,nav,content);
 dialog.dataset.modernRecord='on';
 select(0,false);return true;
}
window.IDVModernRecord={decorate,reset,initials};
})();
