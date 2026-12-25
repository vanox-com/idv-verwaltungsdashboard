(()=>{'use strict';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const btn=(text,action,cls)=>{const b=el('button',text,cls);b.type='button';b.onclick=action;return b};
const stamp=s=>s?new Date(s).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Berlin'}):'–';
const write=(path,data,method='PUT')=>api(path,{method,body:JSON.stringify(data)});
function sections(text){return String(text||'').split(/(?=^[ \t]*(?:§\s*\d+[a-z]?|Art(?:ikel|\.)\s*\d+[a-z]?)(?:\s|[.:–—-]|$))/mi).map(s=>s.trim()).filter(Boolean).map(s=>({title:s.split('\n')[0],text:s}));}
const normalize=s=>String(s||'').toLocaleLowerCase('de-DE').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/§\s*/g,'§').trim();
function match(s,q){return normalize(s).includes(normalize(q))}
function highlight(node,text,query){const q=query.trim();if(!q){node.textContent=text;return}const escaped=q.replace(/[.*+?^\$\{\}()|[\]\\]/g,'\\$&');let cursor=0;for(const m of text.matchAll(new RegExp(escaped,'giu'))){node.append(document.createTextNode(text.slice(cursor,m.index)),el('mark',m[0]));cursor=m.index+m[0].length}node.append(document.createTextNode(text.slice(cursor)))}
function reader(host,text){host.replaceChildren();if(!text){host.append(el('div','Noch keine PDV veröffentlicht.','pdv-empty'));return}
 const all=sections(text),layout=el('div',null,'pdv-reader'),side=el('aside',null,'pdv-reader-side'),searchWrap=el('div',null,'pdv-search-wrap'),search=el('input');search.type='search';search.placeholder='§, Begriff oder Stichwort …';search.setAttribute('aria-label','Regelwerk durchsuchen');
 const clear=btn('×',()=>{search.value='';draw();search.focus()},'pdv-search-clear');clear.setAttribute('aria-label','Suche zurücksetzen');searchWrap.append(el('span','⌕','pdv-search-icon'),search,clear);
 const status=el('div','','pdv-search-status'),nav=el('nav',null,'pdv-toc');side.append(el('h3','Inhalt'),searchWrap,status,nav);const article=el('div',null,'pdv-article');layout.append(side,article);host.append(layout);let selected=0,timer;
 function show(index){selected=index;const s=all[index];article.replaceChildren();if(!s)return;const q=search.value.trim(),top=el('div',null,'pdv-reading-top');top.append(el('span','Polizeidienstvorschrift','pdv-reading-label'),el('small',(index+1)+' / '+all.length,'mut'));const heading=el('h2');highlight(heading,s.title,q);const content=el('div',null,'pdv-reading-body');for(const line of s.text.split('\n').slice(1)){if(!line.trim()){content.append(el('div',null,'pdv-spacer'));continue}const p=el('p');highlight(p,line,q);content.append(p)}
 const pagination=el('div',null,'pdv-reader-pagination');const prev=btn('← Vorheriger Abschnitt',()=>{show(index-1);article.scrollIntoView({block:'start'})}),next=btn('Nächster Abschnitt →',()=>{show(index+1);article.scrollIntoView({block:'start'})});prev.disabled=index===0;next.disabled=index===all.length-1;pagination.append(prev,next);article.append(top,heading,content,pagination);for(const n of nav.querySelectorAll('button[data-section]')){n.classList.toggle('pdv-active',Number(n.dataset.section)===selected);n.setAttribute('aria-current',Number(n.dataset.section)===selected?'true':'false')}}
 function draw(){const q=search.value.trim();nav.replaceChildren();const hits=all.map((s,i)=>({s,i})).filter(({s})=>!q||match(s.text,q));status.textContent=q?hits.length+' Treffer':all.length+' Abschnitte';clear.hidden=!q;for(const {s,i} of hits){const a=btn('',()=>show(i),'pdv-toc-link');a.dataset.section=String(i);const t=el('strong');highlight(t,s.title,q);a.append(t);if(q){const line=s.text.split('\n').slice(1).find(x=>match(x,q));if(line){const preview=el('small');highlight(preview,line.length>190?line.slice(0,187)+'…':line,q);a.append(preview)}}nav.append(a)}if(!hits.length){article.replaceChildren(el('div','Keine passenden Abschnitte.','pdv-empty'));return}show(hits.some(h=>h.i===selected)?selected:hits[0].i)}
 search.oninput=()=>{clearTimeout(timer);timer=setTimeout(draw,90)};search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(timer);draw();nav.querySelector('button')?.click()}};draw();
}

// Public reading view: formatting only; the published source remains unchanged.
const publicChapters=new Set(['Allgemeines','Regelungen zum täglichen Dienstbetrieb','Laufbahnen','Beschwerde und Disziplinar Management','Sonstiges','Ausbildung','Beweismittel']);
function publicLinebreaks(text){return String(text||'').replace(/\r\n?|\u000b|\u000c|\u2028|\u2029/g,'\n')}
function publicBlocks(text){
 const blocks=[];let depth=0,space=false;
 for(const raw of publicLinebreaks(text).split('\n')){
  const line=raw.trim();if(!line){space=true;continue}
  const numbered=line.match(/^(\d+(?:\.\d+)*\.|\(\d+\)|[a-z]\))\s+(.+)$/i),bullet=line.match(/^([-–—•▪◦])\s+(.+)$/);
  let kind='plain',marker='',body=line,indent=0;
  if(numbered){kind='number';marker=numbered[1];body=numbered[2];depth=marker.startsWith('(')||/[a-z]\)/i.test(marker)?1:Math.max(0,marker.split('.').length-2);indent=depth}
  else if(bullet){kind='bullet';marker=bullet[1];body=bullet[2];indent=Math.min(depth+1,3)}
  else{indent=blocks.length&&!space?depth:0}
  blocks.push({kind,marker,text:body,depth:Math.min(indent,3),space});space=false;
 }
 return blocks;
}
function publicDocument(text,options={}){
 const out=[],used=new Set();let group='';
 const chapter=line=>publicChapters.has(line)||!!options.external&&/^(?:(?:Erster|Zweiter|Dritter|Vierter|Fünfter|Sechster|Siebter|Achter|Neunter|Zehnter)\s+Teil\s*[-–—:]|(?:Teil|Kapitel|Abschnitt)\s+(?:\d+|[IVX]+)\s*[-–—:])/i.test(line);
 for(const [index,s] of (options.parts||sections(publicLinebreaks(text))).entries()){
  const lines=s.text.split('\n'),title=lines.shift().trim(),isContents=title.toLowerCase()==='inhaltsverzeichnis';
  const body=[];let nextGroup='';
  // Chapter captions imported at the END of the preceding paragraph belong to the next chapter.
  while(lines.length&&(!lines[lines.length-1].trim()||chapter(lines[lines.length-1].trim()))){
   const last=lines.pop().trim();if(last){if(nextGroup){lines.push(last);break}nextGroup=last}
  }
  for(const line of lines)body.push(line);
  if(isContents&&nextGroup&&!body.some(l=>l.trim())){group=nextGroup;continue}
  const m=title.match(/^((?:§\s*\d+[a-z]?|Art(?:ikel|\.)\s*\d+[a-z]?))(?=\s|[.:–—-]|$)/i);
  const number=m?m[1]:'',name=m?title.slice(m[0].length).replace(/^\s+/, ''):title;
  let id=number?(number.startsWith('§')?'paragraf-':'artikel-')+number.match(/\d+[a-z]?/i)[0].toLowerCase():'abschnitt-'+(index+1);
  if(used.has(id))id+='-'+(index+1);used.add(id);
  out.push({id,index,title,number,name,group,blocks:publicBlocks(body.join('\n')),searchText:[title,...body,group].join('\n')});
  if(nextGroup)group=nextGroup;
 }
 return out;
}

// Google Docs text exports can contain a table of contents followed by the
// same headings. Remove only an explicitly labelled, repeated TOC.
function publicExternalDocument(text,kind){
 const clean=publicLinebreaks(text).replace(/^\uFEFF/,'').split('\n').filter(l=>!/^[ \t]*_{5,}[ \t]*$/.test(l)).join('\n');
 let lines=clean.split('\n'),tocIndex=lines.findIndex(l=>/^\s*Inhalts(?:übersicht|verzeichnis)\s*$/i.test(l));
 if(tocIndex>=0){
  // Google Docs automatic TOCs export a tab or a wide gap followed by a page number.
  // Stop at the first substantive line to preserve e.g. the preamble.
  let stop=tocIndex+1,rows=0;
  while(stop<lines.length){
   const line=lines[stop];
   if(!line.trim()){stop++;continue}
   if(/(?:\t+| {2,}|\.{2,}\s*)\d+\s*$/.test(line)){rows++;stop++;continue}
   break;
  }
  if(rows>=2){lines=lines.slice(0,tocIndex).concat(lines.slice(stop));tocIndex=-1}
 }
 let parts=sections(lines.join('\n'));
 if(tocIndex>=0&&parts.length>2){
  // Manually typed TOCs (like the clothing rule) have no page numbers.
  const toc=parts[0]?.text.match(/(?:^|\n)\s*Inhalts(?:übersicht|verzeichnis)\s*(?:\n|$)/i);
  if(toc){
   const first=normalize(parts[1].title);
   const repeat=parts.findIndex((s,i)=>i>1&&normalize(s.title)===first);
   if(repeat>1){
    const initial=parts.slice(1,repeat),repeated=initial.every(s=>parts.slice(repeat).some(t=>normalize(t.title)===normalize(s.title)));
    const justIndex=initial.every(s=>s.text.split('\n').slice(1).every(l=>!l.trim()||/^(?:Anlagen?|Seite\s+\d+|\d+)$/i.test(l.trim())));
    if(repeated&&justIndex){const prefix=parts[0].text.slice(0,toc.index).trim();parts=parts.slice(repeat);if(prefix)parts.unshift({title:prefix.split('\n')[0],text:prefix})}
   }
  }
 }
 let source=parts.map(p=>p.text).join('\n'),annex='';
 if(kind==='dress'){
  const pos=source.search(/^[ \t]*Anlage\s+1[ \t]*$/mi);
  if(pos>=0){annex=source.slice(pos);source=source.slice(0,pos)}
 }
 // Keep standalone chapter titles visible before their rules, and give the
 // preamble its own navigable section rather than folding it into a cover.
 const externalParts=sections(source).flatMap(s=>{
  if(/^\s*(?:§|Art(?:ikel|\.))\s*\d+/i.test(s.title))return [s];
  const i=s.text.search(/^[ \t]*Präambel[ \t]*$/mi);if(i<=0)return [s];
  return [s.text.slice(0,i).trim(),s.text.slice(i).trim()].filter(Boolean).map(text=>({title:text.split('\n')[0],text}));
 });
 const result=publicDocument(source,{parts:externalParts,external:true});
 if(annex){const lines=annex.split('\n'),title=lines.shift().trim();const body=lines.filter(l=>normalize(l)!==normalize(title)).join('\n');result.push({id:'anlage-1',index:result.length,title,number:'',name:title,group:'Anlagen',blocks:publicBlocks(body),searchText:annex,annex:true})}
 return result;
}
function publicParagraphs(text){
 if(text.length<420||typeof Intl.Segmenter!=='function')return [text];
 const segments=Array.from(new Intl.Segmenter('de',{granularity:'sentence'}).segment(text),s=>s.segment);
 const out=[];let current='';for(const sentence of segments){if(current.trim().length>=220&&current.length+sentence.length>400){out.push(current.trim());current=''}current+=sentence}if(current.trim())out.push(current.trim());return out;
}
function publicTerms(q){return normalize(q).split(/\s+/).filter(Boolean)}
function publicMatches(s,q){const value=normalize(s);return publicTerms(q).every(t=>value.includes(t))}
function publicHighlight(node,value,query){
 const terms=publicTerms(query).sort((a,b)=>b.length-a.length);if(!terms.length){node.textContent=value;return}
 // Map normalized characters back to the original positions, including umlauts and § whitespace.
 let folded='',positions=[];let previous='';for(let i=0;i<value.length;i++){
  const c=value[i];if(/\s/.test(c)&&previous==='§')continue;
  const n=c.toLocaleLowerCase('de-DE').normalize('NFD').replace(/[\u0300-\u036f]/g,'');for(const ch of n){folded+=ch;positions.push(i)}previous=c;
 }
 const ranges=[];for(const term of terms){let at=0;while((at=folded.indexOf(term,at))!==-1){ranges.push([positions[at],positions[at+term.length-1]+1]);at+=term.length}}
 ranges.sort((a,b)=>a[0]-b[0]);let cursor=0;for(let i=0;i<ranges.length;i++){let [start,end]=ranges[i];while(i+1<ranges.length&&ranges[i+1][0]<=end){end=Math.max(end,ranges[++i][1])}if(start>cursor)node.append(document.createTextNode(value.slice(cursor,start)));node.append(el('mark',value.slice(start,end)));cursor=end}if(cursor<value.length)node.append(document.createTextNode(value.slice(cursor)));
}
function continuousReader(host,text,options={}){
 host.replaceChildren();const all=options.kind?publicExternalDocument(text,options.kind):publicDocument(text);if(!all.length){host.append(el('p','Noch kein lesbarer Inhalt verfügbar.','pdv-public-empty'));return ()=>{}}
 const layout=el('div',null,'pdv-public-reader'),side=el('aside',null,'pdv-public-sidebar'),nav=el('nav',null,'pdv-public-toc'),status=el('div','','pdv-public-count');
 nav.setAttribute('aria-label','Inhaltsverzeichnis '+(options.title||'der Polizeidienstvorschrift'));status.setAttribute('aria-live','polite');side.id='pdvInhalt';
 const controls=el('div',null,'pdv-public-search'),search=el('input');search.type='search';search.placeholder='Paragraph oder Stichwort';search.setAttribute('aria-label',options.kind?'Dokument durchsuchen':'PDV durchsuchen');
 const clear=btn('×',()=>{search.value='';draw();search.focus()},'pdv-public-clear');clear.setAttribute('aria-label','Suche zurücksetzen');
 controls.append(el('span','⌕','pdv-public-search-icon'),search,clear);
 const mobile=btn('Inhaltsverzeichnis',()=>setMenu(!layout.classList.contains('menu-open')),'pdv-mobile-menu');mobile.setAttribute('aria-controls',side.id);mobile.setAttribute('aria-expanded','false');
 const label=el('div',null,'pdv-public-sideheading');label.append(el('h2','Inhaltsverzeichnis'),el('span',all.length+(options.kind?' Abs.':' §'),'pdv-public-total'));
 side.append(label,controls,status,nav);
 const body=el('article',null,'pdv-public-document');body.setAttribute('aria-label',options.title||'Polizeidienstvorschrift');layout.append(mobile,side,body);host.append(layout);
 let timer=0,frame=0,active='',links=[],rules=[],focusTimer=0;
 const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 function setMenu(open){layout.classList.toggle('menu-open',open);mobile.setAttribute('aria-expanded',String(open));mobile.textContent=open?'Inhaltsverzeichnis schließen':'Inhaltsverzeichnis'}
 function select(id,scrollSide=false){if(id===active)return;active=id;for(const a of links){const on=a.dataset.id===id;a.classList.toggle('current',on);if(on){a.setAttribute('aria-current','location');if(scrollSide&&nav.clientHeight){const r=a.getBoundingClientRect(),b=nav.getBoundingClientRect();if(r.top<b.top||r.bottom>b.bottom)nav.scrollTop+=r.top-b.top-30}}else a.removeAttribute('aria-current')}}
 function onScroll(){if(frame)return;frame=requestAnimationFrame(()=>{frame=0;if(!rules.length)return;const top=(document.querySelector('.pdv-appbar')?.offsetHeight||88)+(window.innerWidth>760?54:70);let item=rules[0];for(const s of rules){if(s.getBoundingClientRect().top>top)break;item=s}select(item.id,true)})}
 function moveTo(rule,update=true){if(!rule)return;setMenu(false);if(update)history.replaceState(null,'','#'+rule.id);select(rule.id,true);rule.scrollIntoView({block:'start',behavior:reduced()?'auto':'smooth'});rule.focus({preventScroll:true})}
 function hashTarget(){const hash=location.hash.slice(1);return rules.find(r=>r.id===hash||r.dataset.legacy===hash)}
 function onHash(){if(search.value){search.value='';draw()}const item=hashTarget();if(item)moveTo(item,false)}
 function onKey(e){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(window.innerWidth<=760)setMenu(true);search.focus()}else if(e.key==='Escape'&&layout.classList.contains('menu-open')){setMenu(false);mobile.focus()}}
 function draw(){
  const q=search.value.trim(),exact=normalize(q).match(/^§\d+[a-z]?$/i),hits=exact?all.filter(s=>normalize(s.number)===exact[0]):[],matches=hits.length?hits:all.filter(s=>publicMatches(s.searchText,q));nav.replaceChildren();body.replaceChildren();links=[];rules=[];active='';let lastGroup=null,groupNav=null;
  status.textContent=q?matches.length+' von '+all.length+' Abschnitten':'';
  clear.hidden=!q;
  if(!matches.length){const empty=el('div',null,'pdv-public-empty');empty.append(el('h2','Keine Treffer'),el('p','Versuche einen anderen Suchbegriff oder eine Paragraphennummer.'),btn('Suche zurücksetzen',()=>{search.value='';draw();search.focus()},'pdv-public-reset'));body.append(empty);return}
  for(const s of matches){
   if(s.group!==lastGroup){lastGroup=s.group;groupNav=el('div',null,'pdv-public-navgroup');if(s.group){groupNav.append(el('h3',s.group));body.append(el('h2',s.group,'pdv-public-chapter'))}nav.append(groupNav)}
   const rule=el('section',null,'pdv-public-rule');rule.id=s.id;rule.dataset.legacy='pdv-section-'+s.index;rule.tabIndex=-1;
   const head=el('header',null,'pdv-public-rulehead'),title=el('h3',null,'pdv-public-rule-title');if(s.number){if(!s.name)title.classList.add('number-only');const n=el('span',null,'pdv-public-number');publicHighlight(n,s.number,q);title.append(n)}const name=el('span',null,'pdv-public-rulename');publicHighlight(name,s.name,q);title.append(name);
   const link=btn('Link',async()=>{const url=new URL(location.href);url.hash=s.id;try{await navigator.clipboard.writeText(url.href);link.textContent='Kopiert';setTimeout(()=>{if(link.isConnected)link.textContent='Link'},1800)}catch{history.replaceState(null,'',url.hash);link.textContent='Link in Adresszeile';setTimeout(()=>{if(link.isConnected)link.textContent='Link'},2200)}},'pdv-public-copy');link.title='Direktlink zu '+s.title+' kopieren';link.setAttribute('aria-label',link.title);
   head.append(title,link);rule.append(head);
   const contents=el('div',null,'pdv-public-clauses');
   for(const block of s.blocks){const p=el('div',null,'pdv-clause '+block.kind+(block.space?' has-space':''));p.style.setProperty('--depth',block.depth);p.dataset.depth=String(block.depth);
    if(block.marker){const marker=el('span',null,'pdv-clause-marker');publicHighlight(marker,block.marker,q);p.append(marker)}
    const paragraphs=el('div',null,'pdv-clause-paragraphs');const cells=options.kind?block.text.split(/\t+/).map(v=>v.trim()).filter(Boolean):[];
    if(cells.length===2){paragraphs.classList.add('pdv-public-tabrow');for(const cell of cells){const value=el('span');publicHighlight(value,cell,q);paragraphs.append(value)}}
    else for(const part of publicParagraphs(block.text)){const paragraph=el('p',null,'pdv-clause-text');publicHighlight(paragraph,part,q);paragraphs.append(paragraph)}p.append(paragraphs);contents.append(p)}
   if(s.annex&&options.url){const original=el('div',null,'pdv-annex');original.append(el('p','Die Abbildungen der Anlage sind im Google-Docs-Original enthalten.'));const show=btn('Anlage im Original ansehen',()=>{if(original.querySelector('iframe')){original.querySelector('iframe').remove();show.textContent='Anlage im Original ansehen';return}const frame=el('iframe',null,'pdv-annex-frame');frame.src=options.url.replace(/\/edit$/,'/preview');frame.title='Originaldokument mit Abbildungen';frame.loading='lazy';frame.referrerPolicy='no-referrer';original.append(frame);show.textContent='Originalansicht schließen'},'pdv-public-reset');const originalLink=el('a','In Google Docs öffnen ↗','pdv-source-anchor');originalLink.href=options.url;originalLink.target='_blank';originalLink.rel='noopener noreferrer';original.append(show,originalLink);contents.append(original)}
   rule.append(contents);body.append(rule);rules.push(rule);
   const a=el('a',null,'pdv-public-navlink');a.href='#'+s.id;a.dataset.id=s.id;a.onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();moveTo(rule)};const label=el('span',null,'pdv-public-navlabel');
   if(s.number){const n=el('span',null,'pdv-public-navnum');publicHighlight(n,s.number,q);label.append(n)}
   const t=el('span');publicHighlight(t,s.name,q);label.append(t);a.append(label);
   if(q){const snippet=s.blocks.find(b=>publicMatches(b.marker+' '+b.text,q));if(snippet){const preview=el('small');const text=snippet.marker+' '+snippet.text;publicHighlight(preview,text.length>180?text.slice(0,177)+'…':text,q);a.append(preview)}}
   groupNav.append(a);links.push(a);
  }
  select(rules[0].id);
 }
 search.oninput=()=>{clearTimeout(timer);timer=setTimeout(draw,100)};
 search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(timer);draw();moveTo(rules[0])}};
 window.addEventListener('scroll',onScroll,{passive:true});window.addEventListener('hashchange',onHash);document.addEventListener('keydown',onKey);
 draw();if(hashTarget())focusTimer=setTimeout(()=>moveTo(hashTarget(),false),80);else onScroll();
 return ()=>{clearTimeout(timer);clearTimeout(focusTimer);cancelAnimationFrame(frame);window.removeEventListener('scroll',onScroll);window.removeEventListener('hashchange',onHash);document.removeEventListener('keydown',onKey)};
}
function publicLink(){const a=el('a','Öffentliche PDV ↗','pdv-public-link');a.href='/pdv.html';a.target='_blank';a.rel='noopener noreferrer';return a}
function diffLines(before,after){const a=before?before.split('\n'):[],b=after?after.split('\n'):[];if(!a.length)return b.map(text=>({kind:'added',text}));if(!b.length)return a.map(text=>({kind:'removed',text}));if(a.length*b.length>100000){return [{kind:'changed',before,after}]}
 const dp=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)dp[i][j]=a[i]===b[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
 let i=0,j=0;const out=[],removed=[],added=[];const flush=()=>{const count=Math.min(removed.length,added.length);for(let k=0;k<count;k++)out.push({kind:'changed',before:removed[k],after:added[k]});for(const text of removed.slice(count))out.push({kind:'removed',text});for(const text of added.slice(count))out.push({kind:'added',text});removed.length=added.length=0};
 while(i<a.length||j<b.length){if(i<a.length&&j<b.length&&a[i]===b[j]){flush();out.push({kind:'same',text:a[i]});i++;j++}else if(j>=b.length||(i<a.length&&dp[i+1][j]>=dp[i][j+1]))removed.push(a[i++]);else added.push(b[j++])}flush();return out}
function diffView(changes){const root=el('div',null,'pdv-diff');if(!changes?.length){root.append(el('p','Keine inhaltlichen Änderungen.','mut'));return root}const totals={added:0,removed:0,changed:0};for(const ch of changes){const kind=!ch.before?'added':!ch.after?'removed':'changed';totals[kind]++}const legend=el('div',null,'pdv-diff-legend');for(const [kind,label] of [['added','Hinzugefügt'],['removed','Entfernt'],['changed','Geändert']])legend.append(el('span',totals[kind]+' '+label,'pdv-diff-chip '+kind));root.append(legend);
 for(const ch of changes){const kind=!ch.before?'added':!ch.after?'removed':'changed',details=el('details',null,'pdv-diff-section '+kind),summary=el('summary');summary.append(el('span',kind==='added'?'+':kind==='removed'?'−':'~','pdv-diff-symbol'),el('strong',ch.title||ch.section),el('span',kind==='added'?'Neu':kind==='removed'?'Entfernt':'Geändert','pdv-diff-chip '+kind));details.append(summary);const lines=el('div',null,'pdv-diff-lines');for(const row of diffLines(ch.before||'',ch.after||'')){if(row.kind==='same')lines.append(el('div',row.text,'pdv-diff-line same'));else if(row.kind==='changed'){const block=el('div',null,'pdv-diff-line changed');block.append(el('span','GEÄNDERT','pdv-change-label'),el('del',row.before||' '),el('ins',row.after||' '));lines.append(block)}else{const line=el('div',null,'pdv-diff-line '+row.kind);line.append(el('span',row.kind==='added'?'+':'−','pdv-diff-symbol'),el(row.kind==='added'?'ins':'del',row.text||' '));lines.append(line)}}details.append(lines);root.append(details)}return root}
async function publicGet(path){const r=await fetch(path,{cache:'no-store'});if(!r.ok)throw Error('PDV derzeit nicht erreichbar.');return r.json()}
function showHistory(host,initial,internal=false){let page=1;function render(data){host.replaceChildren();const head=el('div',null,'pdv-history-head');head.append(el('h2','Was hat sich geändert?'),el('p','Alle veröffentlichten Fassungen im Überblick.','mut'));host.append(head);const timeline=el('div',null,'pdv-timeline');host.append(timeline);for(const item of data.entries||[]){const d=el('article',null,'pdv-history-item'),meta=el('div',null,'pdv-version-meta');meta.append(el('span','Version '+item.version,'pdv-version-pill'),el('span',stamp(item.date),'mut'));if(item.author)meta.append(el('span',item.author,'mut'));d.append(meta,el('h3',item.message||'Veröffentlichung'),el('p',(item.sections||[]).length+' betroffene Abschnitte','mut'));const content=el('div');const toggle=btn('Änderungen anzeigen',async()=>{if(content.childElementCount){content.replaceChildren();toggle.textContent='Änderungen anzeigen';return}toggle.disabled=true;toggle.textContent='Wird geladen …';try{const v=internal?await api('/pdv/history/'+item.version):await publicGet('/api/pdv-public/history/'+item.version);if(!d.isConnected)return;content.replaceChildren(diffView(v.changes));toggle.textContent='Änderungen ausblenden'}catch(err){content.replaceChildren(el('p',err.message,'fehler'));toggle.textContent='Erneut versuchen'}finally{toggle.disabled=false}},'pdv-history-toggle');d.append(toggle,content);timeline.append(d)}
 if(!data.entries?.length)timeline.append(el('p','Noch keine Änderungen.','mut'));const controls=el('div',null,'pdv-controls');const goto=async n=>{try{const r=internal?await api('/pdv/history?page='+n):await publicGet('/api/pdv-public/history?page='+n);page=n;render(r)}catch(err){host.append(el('p',err.message,'fehler'))}};if(page>1)controls.append(btn('Zurück',()=>goto(page-1)));if(data.hasMore)controls.append(btn('Weitere Versionen',()=>goto(page+1)));host.append(controls)}render(initial)}
function open(host,mode){const root=el('section',null,'pdv-workspace');host.replaceChildren(root);const head=el('header',null,'pdv-head'),intro=el('div');intro.append(el('h1',mode==='ai'?'Streifenpartner':mode==='laws'?'Gesetzesquellen':'Polizeidienstvorschrift'),el('p',mode==='ai'?'Dein Partner für das IdentityValley-Regelwerk.':mode==='laws'?'Gesetzestexte aus den verbindlichen Google Docs.':'Lesen, bearbeiten und veröffentlichen.','mut'));head.append(intro);if(mode!=='ai')head.append(publicLink());root.append(head);const area=el('div',null,'pdv-body');root.append(area);const alive=()=>root.isConnected;const error=err=>{if(alive())area.append(el('p',err.message||String(err),'fehler'))};
 if(mode==='ai'){ai(area);return}if(mode==='laws'){sources(area);return}
 async function load(){area.replaceChildren(el('p','PDV wird geladen …','mut'));try{const data=await api('/pdv');if(!alive())return;const doc=data.document,nav=el('div',null,'pdv-controls'),content=el('div');area.replaceChildren(el('p',doc.version?'Version '+doc.version+' · veröffentlicht '+stamp(doc.date):'Noch nicht veröffentlicht.','mut'),nav,content);
 const show=(mode)=>{for(const b of nav.querySelectorAll('button[data-view]'))b.classList.toggle('pdv-active',b.dataset.view===mode);if(mode==='read')reader(content,doc.text);else if(mode==='history')showHistory(content,data.history,true);else editor(content,doc,()=>load());};
 for(const [id,title] of [['read','Lesen'],['history','Änderungsverlauf'],...(data.edit?[['edit','Bearbeiten & veröffentlichen']]:[])]){const b=btn(title,()=>show(id));b.dataset.view=id;nav.append(b)}show('read');
 }catch(err){area.replaceChildren();error(err);area.append(btn('Erneut versuchen',load))}}void load();
}
function editor(host,doc,done){host.replaceChildren();const draft=sections(doc.text).map(s=>({title:s.title,lines:s.text.split('\n').slice(1)}));let selected=0;const top=el('div',null,'pdv-editor-toolbar'),file=el('input');file.type='file';file.accept='.json,.txt';file.setAttribute('aria-label','PDV importieren');const fileLabel=el('label','Datei importieren','pdv-import');fileLabel.append(file);const state=el('p','','pdv-editor-state');state.setAttribute('role','status');const message=el('input');message.placeholder='Änderungen zusammenfassen (Pflichtfeld)';message.maxLength=1000;message.setAttribute('aria-label','Änderungsbeschreibung');const normalizedDraft=()=>draft.map(x=>[x.title,...x.lines].join('\n').trim()).filter(Boolean).join('\n\n');const originalDraft=normalizedDraft();const serialize=()=>normalizedDraft()===originalDraft?doc.text:normalizedDraft();const layout=el('div',null,'pdv-editor-layout'),nav=el('div',null,'pdv-editor-nav'),work=el('div',null,'pdv-editor-work');layout.append(nav,work);const footer=el('div',null,'pdv-publish-bar');const updateStatus=()=>{state.textContent=draft.length+' Abschnitte · '+(serialize()===doc.text?'keine Änderung':'Entwurf')};
 function drawNav(){nav.replaceChildren(el('h3','Abschnitte'));for(const [i,s] of draft.entries()){const a=btn(s.title||'Unbenannter Abschnitt',()=>{selected=i;draw()},'pdv-toc-link');a.classList.toggle('pdv-active',i===selected);nav.append(a)}nav.append(btn('+ Paragraf hinzufügen',()=>{const max=Math.max(0,...draft.map(s=>Number(s.title.match(/§\s*(\d+)/)?.[1])||0));draft.push({title:'§ '+(max+1)+' Neuer Paragraf',lines:['']});selected=draft.length-1;draw()},'pdv-add-section'))}
 function move(delta){const next=selected+delta;if(next<0||next>=draft.length)return;[draft[selected],draft[next]]=[draft[next],draft[selected]];selected=next;draw()}
 function draw(){drawNav();work.replaceChildren();updateStatus();if(!draft.length){work.append(el('div','Importiere eine PDV oder füge einen neuen Paragrafen hinzu.','pdv-empty'));return}const s=draft[selected];const heading=el('div',null,'pdv-editor-heading');heading.append(el('span','Abschnitt '+(selected+1)+' von '+draft.length,'mut'));const actions=el('div',null,'pdv-editor-actions'),up=btn('↑',()=>move(-1)),down=btn('↓',()=>move(1)),del=btn('Abschnitt entfernen',()=>{if(confirm('Diesen Abschnitt aus dem Entwurf entfernen?')){draft.splice(selected,1);selected=Math.max(0,Math.min(selected,draft.length-1));draw()}},'pdv-danger');up.disabled=selected===0;down.disabled=selected===draft.length-1;up.setAttribute('aria-label','Abschnitt nach oben');down.setAttribute('aria-label','Abschnitt nach unten');actions.append(up,down,del);heading.append(actions);const label=el('label','Überschrift / Paragraf');const input=el('input');input.value=s.title;input.oninput=()=>{s.title=input.value;drawNav();updateStatus()};label.append(input);work.append(heading,label,el('h3','Absätze'));const lines=el('div',null,'pdv-editor-lines');for(const [i,line] of s.lines.entries()){const row=el('div',null,'pdv-editor-line');const index=el('span',String(i+1),'pdv-line-index'),ta=el('textarea');ta.value=line;ta.rows=Math.min(7,Math.max(1,Math.ceil(line.length/85)));ta.setAttribute('aria-label','Absatz '+(i+1));ta.oninput=()=>{s.lines[i]=ta.value;updateStatus()};const controls=el('div',null,'pdv-line-actions');const moveLine=delta=>{const n=i+delta;if(n<0||n>=s.lines.length)return;[s.lines[i],s.lines[n]]=[s.lines[n],s.lines[i]];draw()};const a=btn('↑',()=>moveLine(-1)),b=btn('↓',()=>moveLine(1)),c=btn('×',()=>{if(!s.lines[i].trim()||confirm('Absatz entfernen?')){s.lines.splice(i,1);draw()}});a.disabled=i===0;b.disabled=i===s.lines.length-1;a.setAttribute('aria-label','Absatz nach oben');b.setAttribute('aria-label','Absatz nach unten');c.setAttribute('aria-label','Absatz entfernen');controls.append(a,b,c);row.append(index,ta,controls);lines.append(row)}work.append(lines,btn('+ Absatz hinzufügen',()=>{s.lines.push('');draw();work.querySelector('.pdv-editor-line:last-child textarea')?.focus()},'pdv-add-section'))}
 file.onchange=async()=>{try{const f=file.files[0];if(!f||f.size>2000000)throw Error('Importdatei fehlt oder ist zu groß.');const raw=await f.text();const data=f.name.endsWith('.json')?JSON.parse(raw).pdv?.text:raw;if(typeof data!=='string'||!data.trim())throw Error('Keine PDV in der Datei.');if(draft.length&&!confirm('Aktuellen Entwurf mit dem Import ersetzen?'))return;draft.splice(0,draft.length,...sections(data).map(s=>({title:s.title,lines:s.text.split('\n').slice(1)})));selected=0;message.value='Übernahme aus Google Docs';draw();state.textContent='Importiert, noch nicht veröffentlicht.'}catch(err){state.textContent=err.message}finally{file.value=''}};
 const preview=btn('Vorschau',()=>{const dlg=el('dialog',null,'pdv-preview-dialog');const close=btn('Schließen',()=>dlg.close());const body=el('div');dlg.append(close,body);document.body.append(dlg);dlg.addEventListener('close',()=>dlg.remove(),{once:true});reader(body,serialize());dlg.showModal()});
 const save=btn('Veröffentlichen',async()=>{const text=serialize();if(text===doc.text){state.textContent='Keine inhaltlichen Änderungen vorhanden.';return}if(!text.trim()||!message.value.trim()||draft.some(s=>!s.title.trim())){state.textContent='Überschriften, Text und Änderungshinweis sind erforderlich.';return}if(!confirm('Diese PDV-Fassung wird öffentlich sichtbar. Veröffentlichung bestätigen?'))return;save.disabled=true;state.textContent='Veröffentliche …';try{await write('/pdv',{version:doc.version,text,message:message.value,publish:true});if(host.isConnected)done()}catch(err){state.textContent=err.message}finally{save.disabled=false}},'p');
 top.append(el('h2','PDV-Editor'),fileLabel);footer.append(message,preview,save);host.append(top,layout,state,footer);draw()
}
async function sources(host){host.replaceChildren(el('p','Quellen werden geladen …','mut'));try{const r=await api('/pdv/sources');if(!host.isConnected)return;let values=(r.sources||[]).map(x=>({...x}));const editing=['Administrator','Leitungsdienst'].includes(ME.rolle);const controls=el('div',null,'pdv-controls'),list=el('div'),state=el('p','','mut');host.replaceChildren(controls,state,list);
 function draw(){list.replaceChildren();for(const [i,s] of values.entries()){const box=el('details',null,'pdv-source');const title=el('summary',s.title||'Neue Quelle');box.append(title);if(editing){const t=el('input');t.placeholder='Gesetzestitel';t.value=s.title;t.oninput=()=>{s.title=t.value;title.textContent=t.value||'Neue Quelle'};const url=el('input');url.placeholder='Google Docs URL';url.value=s.url||'';url.oninput=()=>s.url=url.value;const content=el('textarea');content.rows=10;content.value=s.text||'';content.setAttribute('aria-label',s.title+' Text');content.oninput=()=>s.text=content.value;box.append(t,url,content,btn('Entfernen',()=>{if(confirm('Quelle aus dem Entwurf entfernen?')){values.splice(i,1);draw()}}))}else{if(s.url){const a=el('a','Original in Google Docs ↗');a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';box.append(a)}const text=el('div',s.text,'pdv-text');box.append(text)}list.append(box)}if(!values.length)list.append(el('p','Noch keine Gesetzesquellen importiert.','mut'))}draw();
 if(editing){const f=el('input');f.type='file';f.accept='.json';f.setAttribute('aria-label','Gesetzesquellen importieren');f.onchange=async()=>{try{const file=f.files[0];if(!file||file.size>2000000)throw Error('Ungültige Datei');const d=JSON.parse(await file.text());if(!Array.isArray(d.sources)||!d.sources.every(s=>typeof s.title==='string'&&typeof s.text==='string'))throw Error('Keine gültige Quellensammlung.');if(values.length&&!confirm('Import ersetzt die Quellen im Entwurf. Fortfahren?'))return;values=d.sources;draw();state.textContent=values.length+' Quellen importiert – noch nicht gespeichert.'}catch(err){state.textContent=err.message}};
 const save=btn('Quellen speichern',async()=>{save.disabled=true;try{const next=await write('/pdv/sources',{revision:r.revision,sources:values});if(host.isConnected){r.revision=next.revision;values=next.sources;draw();state.textContent='Quellen gespeichert.'}}catch(err){state.textContent=err.message}finally{save.disabled=false}},'p');
 const refresh=btn('Google Docs aktualisieren',async()=>{refresh.disabled=true;state.textContent='Google Docs werden abgerufen …';try{const reply=await write('/pdv/sources/refresh',{revision:r.revision},'POST');if(host.isConnected){r.revision=reply.revision;values=reply.sources;draw();state.textContent=reply.message}}catch(err){state.textContent=err.message}finally{refresh.disabled=false}});
 controls.append(f,btn('+ Gesetz',()=>{values.push({title:'',url:'',text:''});draw();list.lastElementChild.open=true}),save,refresh)}
 }catch(err){host.replaceChildren(el('p',err.message,'fehler'),btn('Erneut versuchen',()=>sources(host)))}}
let chatAccount=null,conversations=[],chatId=null,chatCounter=0,voiceMessageCounter=0,refreshAt=0,refreshState='Gespeicherte Quellen verfügbar.';
const partners={guenther:{name:'Scheiß Günther',initial:'G',greeting:'Servus! Wos gibt’s? Na, alles fit? Erzähl, was steht an.'},leonie:{name:'Scheiß Leonie',initial:'L',greeting:'Grüß di! Wie läuft die Schicht? Erzähl mir, was los ist.'}};
function newConversation(persona='guenther'){const c={id:++chatCounter,title:'Neuer Chat',persona,messages:[],busy:false};conversations.unshift(c);chatId=c.id;return c}

// Browser dictation is independent of the RP answer provider; only reviewed text is submitted.
function partnerDictation({input,button,status,connected,canStart,update,beforeStart}){
 const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 let active=null;
 const available=!!Recognition&&window.isSecureContext!==false;
 function state(message=''){
  button.disabled=!available||!canStart()||!!active?.stopping;
  button.setAttribute('aria-pressed',String(!!active));
  button.setAttribute('aria-label',active?'Diktat beenden':'Spracheingabe starten');
  button.title=active?'Diktat beenden':available?'Diktieren (Spracherkennung über den Browserdienst)':'Spracheingabe nicht verfügbar. Verwende einen unterstützten Browser über HTTPS.';
  input.readOnly=!!active;
  if(message)status.textContent=message;
  update();
 }
 function finish(session,message,abort=false){
  if(active!==session)return;
  active=null;clearTimeout(session.timer);session.observer?.disconnect();
  document.removeEventListener('visibilitychange',session.visibility);
  window.removeEventListener('pagehide',session.leave);
  if(abort)try{session.recognition.abort()}catch{}
  state(message);
 }
 function cancel(message=''){if(active)finish(active,message||'Spracheingabe über den Browserdienst. Keine personenbezogenen Daten diktieren.',true)}
 function stop(){
  const session=active;if(!session||session.stopping)return;
  session.stopping=true;state('Diktat wird abgeschlossen …');
  clearTimeout(session.timer);session.timer=setTimeout(()=>finish(session,'Diktat beendet. Du kannst den Text noch bearbeiten.',true),3000);
  try{session.recognition.stop()}catch{finish(session,'Diktat beendet. Du kannst den Text noch bearbeiten.',true)}
 }
 function start(){
  if(!available||!canStart()||!connected()||active)return;
  beforeStart();
  let recognition;try{recognition=new Recognition()}catch{state('Spracherkennung konnte nicht gestartet werden.');return}
  recognition.lang='de-DE';recognition.continuous=true;recognition.interimResults=true;recognition.maxAlternatives=1;
  const session={recognition,base:input.value,stopping:false,timer:null,observer:null};
  active=session;
  session.leave=()=>cancel('Diktat beendet.');
  session.visibility=()=>{if(document.hidden)session.leave()};
  document.addEventListener('visibilitychange',session.visibility);
  window.addEventListener('pagehide',session.leave);
  session.observer=new MutationObserver(()=>{if(!connected())session.leave()});
  session.observer.observe(document.body,{childList:true,subtree:true});
  recognition.onstart=()=>{if(active===session&&!session.stopping)state('Ich höre zu … Zum Beenden erneut auf das Mikrofon klicken.')};
  recognition.onresult=event=>{
   if(active!==session)return;
   if(!connected()){session.leave();return}
   const speech=Array.from(event.results,r=>r[0]?.transcript||'').join(' ').replace(/\s+/g,' ').trim();
   const base=session.base;
   input.value=(base+(speech?(base&&!/\s$/.test(base)?' ':'')+speech:'')).slice(0,input.maxLength);
   update();
   if(input.value.length>=input.maxLength)stop();
  };
  recognition.onerror=event=>{
   const messages={'not-allowed':'Mikrofonzugriff nicht erlaubt. Bitte die Website-Berechtigung prüfen.','service-not-allowed':'Der Browserdienst für Spracheingabe ist nicht verfügbar.','audio-capture':'Kein verfügbares Mikrofon gefunden.','no-speech':'Keine Sprache erkannt. Erneut auf das Mikrofon klicken.','network':'Spracherkennung konnte den Browserdienst nicht erreichen.','aborted':'Diktat beendet.','language-not-supported':'Deutsche Spracherkennung ist in diesem Browser nicht verfügbar.'};
   finish(session,messages[event.error]||'Spracherkennung fehlgeschlagen. Du kannst die Nachricht weiterhin tippen.',true);
  };
  recognition.onend=()=>finish(session,'Diktat beendet. Prüfe den Text und sende ihn ab.');
  state('Mikrofon wird aktiviert …');
  session.timer=setTimeout(stop,90000);
  try{recognition.start()}catch{finish(session,'Spracherkennung konnte nicht gestartet werden.',true)}
 }
 button.onclick=()=>active?stop():start();
 state(available?'Spracheingabe über den Browserdienst. Keine personenbezogenen Daten diktieren.':'Spracheingabe in diesem Browser nicht verfügbar.');
 return {cancel,stop,refresh:()=>state(),get active(){return !!active}};
}

// Network chunks can contain an entire reply. Pace the visible text independently.
function partnerReveal(signal,paint,skip){
 let target='',shown=0,chars=[],last=0,budget=0,frame=null,resolve,finished=false;
 const drained=new Promise(done=>{resolve=done});
 const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('de',{granularity:'grapheme'}):null;
 function cancel(){if(frame!==null)cancelAnimationFrame(frame);frame=null;resolve()}
 function tick(now){
   frame=null;
   if(signal.aborted){cancel();return}
   const elapsed=last?Math.min(55,now-last):16;
   last=now;
   budget+=elapsed*Math.min(.44,.082+(chars.length-shown)/4500);
   const count=skip()?chars.length:Math.floor(budget);
   budget-=Math.floor(budget);
   if(count>0){shown=Math.min(chars.length,shown+count);paint(chars.slice(0,shown).join(''))}
   if(shown<chars.length)frame=requestAnimationFrame(tick);
   else{last=0;if(finished)resolve()}
 }
 function append(chunk){
   if(signal.aborted||!chunk)return;
   target+=chunk;
   const units=segmenter?Array.from(segmenter.segment(chunk),item=>item.segment):Array.from(chunk);
   chars.push(...units);
   if(frame===null)frame=requestAnimationFrame(tick);
 }
 signal.addEventListener('abort',cancel,{once:true});
 return {append,cancel,async finish(full){
   if(full.startsWith(target))append(full.slice(target.length));
   else{chars=[];target='';shown=0;append(full)}
   finished=true;
   if(shown<chars.length&&!signal.aborted)await drained;
   signal.removeEventListener('abort',cancel);
   signal.throwIfAborted();
 }};
}
function partnerPending(body,c){
 const lines=c.liveParts||[];
 let offset=0;
 for(let i=0;i<lines.length;i++){
   const part=lines[i],end=offset+part.text.length;
   if(c.partial.length<end)break;
   if(i>=Number(body.dataset.finished||0)){
     body.querySelector('.partner-live-line')?.remove();
     partnerReplyContent(body,{parts:[part]});
     body.dataset.finished=String(i+1);
   }
   offset=end+2;
 }
 const next=c.partial.slice(offset);
 if(!next)return;
 let line=body.querySelector('.partner-live-line');
 if(!line){line=el('p','','partner-user-text partner-reply partner-live-line');body.append(line)}
 line.textContent=next;
}
function partnerReplyContent(body,r){
 const parts=r.parts?.length?r.parts:[{text:r.reply,related:r.related?.[0],training:r.training?.[0]}];
 for(const part of parts){
   const line=el('p',part.text,'partner-user-text partner-reply');
   body.append(line);
   const source=part.related||part.training;
   if(!source)continue;
   const label=part.related?source.document+' · '+source.section:'Ausbildung · '+source.title;
   const details=el('details',null,'partner-citation');
   const summary=el('summary',label);
   summary.title='Originalstelle anzeigen';
   details.append(summary,el('blockquote',source.quote||source.text));
   if(part.related&&source.url&&(source.url==='/pdv.html'||/^https:\/\/docs\.google\.com\/document\/d\/[A-Za-z0-9_-]+(?:[/?].*)?$/.test(source.url))){
     const link=el('a','Im Original öffnen ↗','partner-source-link');
     link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';details.append(link);
   }
   if(part.training)details.append(el('small','Ausbildungshinweis · keine Rechtsgrundlage'));
   body.append(details);
 }
 if(r.incomplete)body.append(el('small','Die Verbindung wurde unterbrochen. Die Antwort ist unvollständig.','partner-hint'));
}
function ai(host){const account=String(ME?.id??'');if(chatAccount!==account){chatAccount=account;conversations=[];chatId=null;refreshAt=0;refreshState='Gespeicherte Quellen verfügbar.'}if(!conversations.length)newConversation();host.replaceChildren();
 const shell=el('div',null,'partner-chat'),rail=el('div',null,'partner-rail'),stage=el('section',null,'partner-stage'),header=el('div',null,'partner-header'),thread=el('div',null,'partner-thread'),composer=el('form',null,'partner-composer');thread.setAttribute('role','log');thread.setAttribute('aria-live','polite');stage.append(header,thread,composer);shell.append(rail,stage);host.append(shell);
 const input=el('textarea');input.rows=2;input.maxLength=3000;input.placeholder='Was ist im Dienst passiert?';input.setAttribute('aria-label','Nachricht an Streifenpartner');const submit=el('button','↑','partner-send');submit.type='submit';submit.setAttribute('aria-label','Nachricht senden');const sub=el('div',null,'partner-composer-note');sub.append(el('span','Interne Quellen · Keine personenbezogenen Daten eingeben.'),el('span','Enter senden · Umschalt+Enter Zeilenumbruch'));const inputRow=el('div',null,'partner-input-row');const mic=el('button',null,'partner-mic');mic.type='button';const ns='http://www.w3.org/2000/svg',icon=document.createElementNS(ns,'svg');for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:'20',height:'20',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))icon.setAttribute(k,v);for(const d of ['M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z','M5 10v2a7 7 0 0 0 14 0v-2','M12 19v3','M9 22h6']){const p=document.createElementNS(ns,'path');p.setAttribute('d',d);icon.append(p)}mic.append(icon);const dictationStatus=el('small',null,'partner-dictation-status');dictationStatus.setAttribute('role','status');inputRow.append(input,mic,submit);composer.append(inputRow,dictationStatus,sub);
 const current=()=>conversations.find(c=>c.id===chatId)||conversations[0];
 const isAdmin=ME?.rolle==='Administrator';let voiceState=null;window.IDVPartnerVoice?.stop();
 const updateSubmit=()=>{
   const active=current().busy;
   submit.disabled=!active&&(input.readOnly||input.value.trim().length<2);
   submit.textContent=active?'■':'↑';
   submit.setAttribute('aria-label',active?'Antwort stoppen':'Nachricht senden');
 };
 const dictation=partnerDictation({input,button:mic,status:dictationStatus,connected:()=>shell.isConnected&&chatAccount===account,canStart:()=>!current().busy,update:updateSubmit,beforeStart:()=>window.IDVPartnerVoice?.stop()});
 function avatar(persona){const a=el('span',partners[persona].initial,'partner-avatar '+persona);a.setAttribute('aria-hidden','true');return a}

 function connectionSettings(){
 const d=el('dialog',null,'partner-config-dialog'),head=el('div',null,'partner-config-head');head.append(el('h2','Über den Streifenpartner'),btn('Schließen',()=>d.close()));
 const form=el('div',null,'partner-config-form'),status=el('p','','partner-connection-status');
 form.append(el('p','Du kannst direkt mit deiner Panel-Anmeldung schreiben. Günther und Leonie nutzen die PDV, die hinterlegten Dokumente und freigegebenes Ausbildungswissen.'),
   el('p','Wenn das Sprachmodell auf dem Panelserver verfügbar ist, siehst du die Antwort absatzweise. Sonst liefert die Dokumentensuche passende Hinweise. Prüfe wichtige Aussagen anhand der Originalstellen.'),status);
 if(isAdmin)form.append(btn('Servermodell prüfen',async()=>{
   status.textContent='Prüfe den Modellbestand auf dem Panelserver …';
   try{
     const result=await api('/pdv/partner-status');
     status.textContent=result.available?'gpt-oss-20b ist auf dem Panelserver installiert.':'Dokumentensuche aktiv. Das Panel findet auf dem Server kein lokales gpt-oss-20b unter 127.0.0.1:11434.';
   }catch(err){status.textContent=err.message}
 }));
 if(isAdmin)form.append(btn('Alte OpenAI-Schlüssel entfernen',async()=>{if(!confirm('Alte OpenAI-Schlüssel entfernen? GroqCloud für Prüfungen bleibt erhalten.'))return;try{await write('/pdv/ai-config',{action:'remove'},'POST');status.textContent='Alte OpenAI-Schlüssel entfernt.'}catch(err){status.textContent=err.message}}));
 d.append(head,form);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal()
 }

 function partnerSelect(c){const select=el('select');select.setAttribute('aria-label','Streifenpartner auswählen');for(const [id,p] of Object.entries(partners)){const op=el('option',p.name);op.value=id;select.append(op)}select.value=c.persona;select.onchange=()=>{window.IDVPartnerVoice?.stop();c.persona=select.value;render()};return select}
 function renderRail(){rail.replaceChildren();const head=el('div',null,'partner-rail-head');head.append(el('h3','Streifenfunk'),btn('+ Neuer Chat',()=>{dictation.cancel('');window.IDVPartnerVoice?.stop();newConversation(current()?.persona);input.value='';render();input.focus()},'partner-new'));rail.append(head);const list=el('div',null,'partner-chat-list');for(const c of conversations){const a=btn(c.title,()=>{dictation.cancel('');window.IDVPartnerVoice?.stop();chatId=c.id;input.value='';render()},'partner-chat-link'+(c.id===chatId?' active':''));a.title=c.title;const item=el('div',null,'partner-chat-row');item.append(a);const del=btn('×',()=>{if(c.busy)return;if(!confirm('Diesen Chat löschen?'))return;if(chatId===c.id)dictation.cancel('');conversations=conversations.filter(x=>x.id!==c.id);if(!conversations.length)newConversation();else if(chatId===c.id)chatId=conversations[0].id;render()},'partner-delete');del.disabled=c.busy;del.setAttribute('aria-label','Chat löschen');item.append(del);list.append(item)}rail.append(list,el('div','Chats bleiben nur während dieser geöffneten Sitzung im Arbeitsspeicher.','partner-rail-note'))}

 function markVoice(m,state,energy,label){voiceState=state==='idle'?null:{m,state,energy,label};const matching=thread.querySelector('[data-voice-id="'+m.voiceId+'"]');const targets=[matching?.querySelector('.partner-avatar'),header.querySelector('.partner-avatar')].filter(Boolean);for(const av of targets){av.classList.toggle('speaking',state==='speaking'&&av.classList.contains(m.persona));av.classList.toggle('voice-loading',state==='loading');av.style.setProperty('--voice-energy',String(energy))}if(matching){const control=matching.querySelector('.partner-voice-play'),status=matching.querySelector('.partner-voice-status');if(control){const next=state==='speaking'||state==='loading'?'■ Stoppen':state==='error'?'↻ Erneut versuchen':'▶ Lokal vorlesen';if(control.textContent!==next)control.textContent=next;control.setAttribute('aria-pressed',String(state==='speaking'||state==='loading'))}if(status&&status.textContent!==label)status.textContent=label}}
 function speak(m){if(!window.IDVPartnerVoice)return;dictation.cancel('Diktat beendet.');window.IDVPartnerVoice.play(m,{connected:()=>shell.isConnected&&current()?.messages.includes(m),update:(state,energy,label)=>markVoice(m,state,energy,label)})}
 function render(preserve=false){if(!host.isConnected||!shell.isConnected)return;const oldTop=thread.scrollTop,reading=preserve===true&&thread.scrollHeight-oldTop-thread.clientHeight>105;const c=current(),p=partners[c.persona];renderRail();header.replaceChildren();const identity=el('div',null,'partner-identity');identity.append(avatar(c.persona));identity.classList.toggle('partner-responding',c.busy&&c.pendingPersona===c.persona);const text=el('div');text.append(el('strong',p.name),el('small','Identity Valley · Interne Quellen','mut'));identity.append(text);const headerActions=el('div',null,'partner-header-actions');headerActions.append(partnerSelect(c));headerActions.append(btn('Info',connectionSettings,'partner-config-button'));header.append(identity,headerActions);thread.replaceChildren();
 if(!c.messages.length){const welcome=el('div',null,'partner-welcome');welcome.append(avatar(c.persona),el('h2',p.name+' meldet sich zum Dienst.'),el('p',p.greeting));const suggestions=el('div',null,'partner-suggestions');for(const q of ['Welche PDV-Regelungen gelten bei Missachtung einer Weisung?','Wann darf ich eine Person durchsuchen?','Welche Regeln gelten für den Dienstalltag?'])suggestions.append(btn(q,()=>{dictation.cancel('');input.value=q;updateSubmit();input.focus()}));welcome.append(suggestions,el('p','Antworten aus eurem RP-Regelwerk und freigegebenem Ausbildungswissen. Frag einfach drauflos.','mut'));thread.append(welcome)}
 for(const m of c.messages){const row=el('article',null,'partner-message '+m.role);if(m.role==='assistant'){row.append(avatar(m.persona));if(!m.voiceId)m.voiceId='v'+(++voiceMessageCounter);row.dataset.voiceId=m.voiceId;}const body=el('div',null,'partner-message-body');if(m.role==='user'){body.append(el('p',m.text,'partner-user-text'))}else{body.append(el('strong',partners[m.persona].name,'partner-message-name'));if(m.error){body.append(el('p',m.error,'fehler'),btn('Frage erneut senden',()=>{dictation.cancel('');input.value=m.question;updateSubmit();input.focus()}));}else{const r=m.result;if(r.reply)partnerReplyContent(body,r);if(r.provider?.startsWith('Dokumentensuche')&&r.reply)body.append(el('small','Dokumentensuche · ohne Sprachmodell','info-chip'));if(!r.reply&&r.hint)body.append(el('p',r.hint,'partner-hint'));const info=el('details',null,'partner-source-info');info.append(el('summary','Quellenstand · PDV '+r.version+' · '+r.sources+' Dokumente'+(r.provider?' · '+r.provider:'')),el('p',r.freshness||'Gespeicherte Quellen.'));if(!r.reply||r.related?.length||r.training?.length)body.append(info);if(r.reply&&window.IDVPartnerVoice){const voice=el('div',null,'partner-voice-controls'),play=btn('▶ Lokal vorlesen',()=>speak(m),'partner-voice-play'),state=el('small','','partner-voice-status');play.setAttribute('aria-pressed','false');state.setAttribute('role','status');voice.append(play,state,el('small','Lokale Geräte-Stimme · keine API-Kosten','partner-voice-disclaimer'));body.append(voice)}}}row.append(body);thread.append(row)}
 if(c.busy){const pending=el('article',null,'partner-message assistant');const who=c.pendingPersona||c.persona;pending.dataset.pending='true';pending.classList.add('partner-responding');const pendingBody=el('div',null,'partner-message-body');pendingBody.append(el('strong',partners[who].name,'partner-message-name'));pending.append(avatar(who),pendingBody);const dots=el('div',null,'partner-thinking');dots.append(el('span'),el('span'),el('span'),el('small','Ich prüfe die Unterlagen …'));if(c.partial)partnerPending(pendingBody,c);else pendingBody.append(dots);thread.append(pending)}
 const status=el('div',refreshState,'partner-source-status');thread.append(status);if(voiceState&&c.messages.includes(voiceState.m))markVoice(voiceState.m,voiceState.state,voiceState.energy,voiceState.label);input.disabled=c.busy;dictation.refresh();updateSubmit();requestAnimationFrame(()=>{thread.scrollTop=reading?oldTop:(c.messages.length||c.busy?thread.scrollHeight:0)})}
 async function streamAnswer(data,signal,append){
   const response=await fetch('/api/pdv/ask',{method:'POST',credentials:'same-origin',cache:'no-store',signal,
     headers:{'Content-Type':'application/json','Accept':'application/x-ndjson'},body:JSON.stringify({...data,mode:'panel-stream'})});
   if(!response.ok){
     const fault=await response.json().catch(()=>({}));
     throw Error(fault.error||'Die Anfrage ist fehlgeschlagen. Bitte versuche es erneut.');
   }
   if(!response.headers.get('Content-Type')?.includes('application/x-ndjson')){
     const result=await response.json();
     if(!result.reply)throw Error('Das Panel wird aktualisiert. Bitte neu laden.');
     return result;
   }
   const reader=response.body.getReader(),decoder=new TextDecoder();
   let buffer='';
   try{
     while(true){
       const {done,value}=await reader.read();
       buffer+=decoder.decode(value,{stream:!done});
       const lines=buffer.split('\n');buffer=done?'':lines.pop();
       for(const line of lines){
         if(!line.trim())continue;
         const event=JSON.parse(line);
         if(event.event==='delta'&&typeof event.text==='string')append(event.text,event.part);
         if(event.event==='done'&&event.result?.reply)return event.result;
       }
       if(done)throw Error('Die Verbindung wurde unterbrochen. Bitte sende die Frage erneut.');
     }
   }finally{reader.cancel().catch(()=>{});}
 }
 async function send(){
   const c=current(),q=input.value.trim();
   if(c.busy){c.controller?.abort();return;}
   if(dictation.active||q.length<2)return;
   window.IDVPartnerVoice?.stop();
   const persona=c.persona,context=c.messages.filter(x=>x.role==='user').slice(-3).map(x=>x.text);
   const previous=c.messages.at(-1)?.result?.reply?.slice(0,1800)||'';
   c.messages.push({role:'user',text:q});
   if(c.title==='Neuer Chat')c.title=q.length>40?q.slice(0,39)+'…':q;
   c.controller=new AbortController();c.busy=true;c.partial='';c.liveParts=[];c.pendingPersona=persona;input.value='';render();
   const timeout=setTimeout(()=>c.controller?.abort('timeout'),105000);
   const reveal=partnerReveal(c.controller.signal,text=>{
       c.partial=text;
       if(current()!==c||chatAccount!==account||!shell.isConnected)return;
       const follow=thread.scrollHeight-thread.scrollTop-thread.clientHeight<100;
       const pending=thread.querySelector('[data-pending]');
       if(!pending)return;
       pending.querySelector('.partner-thinking')?.remove();
       partnerPending(pending.querySelector('.partner-message-body'),c);
       if(follow)thread.scrollTop=thread.scrollHeight;
     },()=>document.hidden||current()!==c||!shell.isConnected||document.documentElement.dataset.panelMotion==='off'||window.matchMedia('(prefers-reduced-motion: reduce)').matches);
   try{
     const result=await streamAnswer({question:q,persona,context,previous},c.controller.signal,(delta,part)=>{
       if(part?.text)c.liveParts.push(part);
       reveal.append(delta);
     });
     clearTimeout(timeout);
     await reveal.finish(result.reply);
     c.messages.push({role:'assistant',persona,result});
   }catch(err){
     const error=c.controller.signal.aborted?(c.controller.signal.reason==='timeout'?'Die Antwort hat zu lange gedauert.':'Antwort gestoppt.'):err.message;
     c.messages.push({role:'assistant',persona,error,question:q});
   }finally{
     clearTimeout(timeout);reveal.cancel();c.busy=false;c.controller=null;c.partial='';c.liveParts=[];
     if(host.isConnected&&chatAccount===account&&current()===c){
       const expanded=Array.from(thread.querySelectorAll('.partner-citation'),node=>node.open);
       render(true);
       thread.querySelectorAll('.partner-citation').forEach((node,i)=>{if(expanded[i])node.open=true});
       input.focus({preventScroll:true});
     }
   }
 }
 composer.onsubmit=event=>{event.preventDefault();send()};input.oninput=updateSubmit;input.onkeydown=event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();send()}};render();
 if(Date.now()-refreshAt>900000){refreshAt=Date.now();refreshState='Quellenprüfung läuft im Hintergrund · Chat ist bereits verfügbar.';render();void write('/pdv/ai-sources/refresh',{},'POST').then(r=>{if(chatAccount!==account)return;refreshState=r.status==='running'?'Quellenprüfung läuft bereits.':r.fresh+' Gesetzesquellen überprüft bzw. aus aktuellem Zwischenspeicher.';if(host.isConnected)render()}).catch(()=>{if(chatAccount===account){refreshState='Quellenprüfung nicht verfügbar · gespeicherter Stand.';if(host.isConnected)render()}})}
}
async function publicOpen(host){
 const version=document.getElementById('pdvVersion'),bar=document.getElementById('pdvViewControls');host.replaceChildren(el('div','Dienstvorschrift wird geladen …','pdv-public-empty'));
 try{
  const header=document.querySelector('.pdv-appbar');
  if(header&&typeof ResizeObserver==='function'){const observer=new ResizeObserver(()=>document.body.style.setProperty('--header-measured',header.offsetHeight+'px'));observer.observe(header)}
  const d=await publicGet('/api/pdv-public');
  const pdvVersionText=d.version?'Version '+d.version+' · '+stamp(d.date):'Keine veröffentlichte Fassung';if(version)version.textContent=pdvVersionText;
  host.replaceChildren();bar.replaceChildren();
  const tabs=el('div',null,'pdv-public-tabs'),content=el('div',null,'pdv-public-view');host.append(content);
  let cleanup=()=>{},mode='read',generation=0,pollTimer=0,retryTimer=0;
  const read=btn('Dienstvorschrift',()=>switchView('read')),laws=btn('Gesetze',()=>switchView('laws')),dress=btn('Kleiderordnung',()=>switchView('dress')),log=btn('Änderungen',()=>switchView('history'));
  tabs.append(read,laws,dress,log);bar.append(tabs);
  const preferences=el('div',null,'pdv-public-preferences'),size=btn('Aa',()=>{const large=document.body.classList.toggle('pdv-large-type');size.setAttribute('aria-pressed',String(large));try{localStorage.setItem('pdv-font',large?'large':'normal')}catch{}},'pdv-public-pref');
  size.title='Schriftgröße umschalten';size.setAttribute('aria-label','Größere Schrift');size.setAttribute('aria-pressed',String(document.body.classList.contains('pdv-large-type')));
  const theme=btn('',()=>{const light=document.body.classList.toggle('pdv-light');updateTheme();try{localStorage.setItem('pdv-theme',light?'light':'dark')}catch{}},'pdv-public-pref');
  function updateTheme(){const light=document.body.classList.contains('pdv-light');theme.textContent=light?'☾':'☀';theme.title=light?'Dunkles Design':'Helles Design';theme.setAttribute('aria-label',theme.title)}
  try{document.body.classList.toggle('pdv-light',localStorage.getItem('pdv-theme')==='light');document.body.classList.toggle('pdv-large-type',localStorage.getItem('pdv-font')==='large')}catch{}size.setAttribute('aria-pressed',String(document.body.classList.contains('pdv-large-type')));updateTheme();
  preferences.append(size,theme);bar.append(preferences);
  const modeNames={read:'',laws:'gesetze',dress:'kleiderordnung',history:'aenderungen'};
  function modeUrl(next,key,keepHash=false){const url=new URL(location.href);if(modeNames[next])url.searchParams.set('ansicht',modeNames[next]);else url.searchParams.delete('ansicht');if(next==='laws'&&key)url.searchParams.set('gesetz',key);else url.searchParams.delete('gesetz');if(!keepHash)url.hash='';history.replaceState(null,'',url)}
  function showExternal(kind,token){
   const toolbar=el('div',null,'pdv-source-toolbar'),info=el('div',null,'pdv-source-info'),label=el('h2',kind==='laws'?'Gesetze':'Kleiderordnung'),checked=el('p','Google-Docs-Quellen werden geprüft …','pdv-source-status');
   info.append(label,checked);const actions=el('div',null,'pdv-source-actions'),picker=el('select');picker.setAttribute('aria-label','Gesetz auswählen');picker.hidden=true;
   const source=el('a','Google Docs ↗','pdv-source-anchor');source.target='_blank';source.rel='noopener noreferrer';source.hidden=true;
   const refresh=btn('↻',()=>load(false),'pdv-public-pref');refresh.title='Quellenstand prüfen';refresh.setAttribute('aria-label','Quellenstand prüfen');actions.append(picker,source,refresh);toolbar.append(info,actions);
   const area=el('div',null,'pdv-external-reader');content.replaceChildren(toolbar,area);area.append(el('div','Dokumente werden geladen …','pdv-public-empty'));
   const fallbackDress='https://docs.google.com/document/d/10Ul82vEedywvf0Vx9yw8keLmTTQBsyXPHEJwQGO3N-c/edit?tab=t.0';
   let docs=[],selected=new URL(location.href).searchParams.get('gesetz')||'',rendered=null,loading=false,attempts=0;
   function renderDoc(keepHash,force=false){
    const doc=docs.find(x=>x.key===selected)||docs[0];if(!doc)return;
    const previously=rendered;selected=doc.key;picker.value=selected;source.href=doc.url;source.hidden=false;
    modeUrl(kind,selected,keepHash);if(!force&&previously&&previously.key===doc.key&&previously.text===doc.text)return;
    cleanup();rendered=doc;const scroll=window.scrollY;cleanup=continuousReader(area,doc.text,{kind,title:doc.title,url:doc.url});
    if(previously&&previously.key===doc.key&&!location.hash)window.scrollTo({top:scroll,behavior:'auto'});else if(!keepHash)window.scrollTo({top:0,behavior:'auto'});
   }
   picker.onchange=()=>{selected=picker.value;renderDoc(false,true)};
   function empty(message){cleanup();cleanup=()=>{};rendered=null;area.replaceChildren(el('div',message,'pdv-public-empty'));picker.hidden=true;if(kind==='dress'){source.href=fallbackDress;source.hidden=false}else source.hidden=true}
   async function load(initial){
    if(loading||generation!==token)return;loading=true;refresh.disabled=true;
    try{
     const payload=await publicGet('/api/pdv-public/documents/'+kind);if(generation!==token)return;
     if(payload.status==='refreshing'){checked.textContent='Quellenprüfung läuft …';if(attempts++<4)retryTimer=setTimeout(()=>load(initial),4000);return}
     attempts=0;docs=Array.isArray(payload.documents)?payload.documents:[];
     checked.textContent=(payload.checkedAt?'Google Docs geprüft: '+stamp(payload.checkedAt):'Google Docs')+(payload.unavailable?' · '+payload.unavailable+' nicht öffentlich abrufbar':'');
     if(version)version.textContent=kind==='laws'?'Gesetze · Google Docs':'Kleiderordnung · Google Docs';
     const pickerValue=selected;picker.replaceChildren();for(const doc of docs){const opt=el('option',doc.title);opt.value=doc.key;picker.append(opt)}picker.hidden=kind!=='laws'||!docs.length;
     if(!docs.length){empty(kind==='laws'?(payload.configured?'Keine Gesetzesquelle ist derzeit öffentlich abrufbar.':'Im Verwaltungs-Tool sind noch keine Google-Docs-Gesetze hinterlegt.'):'Die Kleiderordnung konnte nicht anonym aus Google Docs geladen werden. Das Original ist weiterhin erreichbar.');return}
     const exists=docs.some(x=>x.key===pickerValue);selected=exists?pickerValue:docs[0].key;renderDoc(initial||!!rendered&&rendered.key===selected);
    }catch(err){if(generation!==token)return;checked.textContent='Quellenprüfung derzeit nicht erreichbar';if(!rendered)empty('Die Dokumente konnten nicht geladen werden. Bitte erneut versuchen.')}
    finally{if(generation===token){loading=false;refresh.disabled=false}}
   }
   void load(true);pollTimer=setInterval(()=>{if(!document.hidden)void load(false)},90000);
  }
  function switchView(next,initial=false){
   if(!initial&&mode===next)return;mode=next;generation++;clearInterval(pollTimer);clearTimeout(retryTimer);cleanup();cleanup=()=>{};
   for(const [button,on] of [[read,next==='read'],[laws,next==='laws'],[dress,next==='dress'],[log,next==='history']])button.setAttribute('aria-pressed',String(on));
   content.classList.toggle('pdv-public-history',next==='history');
   if(!initial)modeUrl(next,null);if(version)version.textContent=next==='read'||next==='history'?pdvVersionText:'Google Docs';
   if(next==='read'){cleanup=continuousReader(content,d.text);if(!initial)window.scrollTo({top:0,behavior:'auto'})}
   else if(next==='history'){showHistory(content,d.history||{});window.scrollTo({top:0,behavior:'auto'})}
   else{showExternal(next,generation);if(!initial)window.scrollTo({top:0,behavior:'auto'})}
  }
  const requested=new URL(location.href).searchParams.get('ansicht');
  switchView(Object.keys(modeNames).find(k=>modeNames[k]===requested)||'read',true);
 }catch(err){host.replaceChildren(el('p',err.message,'pdv-public-empty'),btn('Erneut versuchen',()=>publicOpen(host),'pdv-public-reset'))}
}
window.IDVRulebook={open,publicOpen,sections,diffLines,publicDocument,publicBlocks,publicMatches,publicParagraphs,publicExternalDocument};
})();
