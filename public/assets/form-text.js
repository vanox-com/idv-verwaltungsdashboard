/* Shared, safe Markdown subset for public forms. No raw HTML rendering. */
(()=>{'use strict';
const node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
function inline(parent,raw){
 const parts=String(raw).split(/(\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_|~~[^~\n]+~~)/g);
 for(const part of parts){let tag='',trim=0;if(/^\*\*.+\*\*$|^__.+__$/.test(part)){tag='strong';trim=2}else if(/^~~.+~~$/.test(part)){tag='s';trim=2}else if(/^\*.+\*$|^_.+_$/.test(part)){tag='em';trim=1}
 if(tag)parent.append(node(tag,part.slice(trim,-trim)));else if(part)parent.append(document.createTextNode(part));}
}
function render(target,raw){
 target.replaceChildren();target.classList.add('form-rich-text');
 let para=[],stack=[];
 function flush(){if(para.length){const p=node('p');inline(p,para.join('\n'));target.append(p);para=[]}}
 for(const line of String(raw??'').replace(/\r\n?/g,'\n').split('\n')){
  const v=line.trim();if(!v){flush();stack=[];continue;}
  const heading=v.match(/^#{1,6}\s+(.+)$/)||v.match(/^\*\*([^*]+)\*\*$/);
  if(heading||(/^[^:]{1,65}:$/.test(v)&&!/^https?:/.test(v))){flush();stack=[];const n=node('h3');inline(n,heading?heading[1]:v);target.append(n);continue}
  if(/^(?:-{3,}|\*{3,}|_{3,})$/.test(v)){flush();stack=[];target.append(node('hr'));continue}
  const bullet=line.match(/^(\s*)[-*•–—▪◦‣]\s+(.+)$/),ordered=line.match(/^(\s*)\d+[.)]\s+(.+)$/);
  if(bullet||ordered){flush();const m=bullet||ordered,indent=m[1].replace(/\t/g,'    ').length,tag=bullet?'ul':'ol';
   while(stack.length&&stack[stack.length-1].indent>indent)stack.pop();
   let last=stack[stack.length-1];
   if(last&&last.indent===indent&&last.tag!==tag){stack.pop();last=stack[stack.length-1]}
   if(!last||last.indent!==indent||last.tag!==tag){const list=node(tag);(last?.li||target).append(list);last={indent,tag,list,li:null};stack.push(last)}
   const li=node('li');inline(li,m[2]);last.list.append(li);last.li=li;continue;
  }
  stack=[];para.push(line);
 }flush();return target;
}
// Convert rich clipboard structure to plain Markdown; ignore scripts, images,
// styles, attributes and links. Unformatted text remains plain text.
function fromHTML(html){
 const doc=new DOMParser().parseFromString(html,'text/html');
 function visit(n,depth=0){if(n.nodeType===3)return n.nodeValue||'';if(n.nodeType!==1)return '';
  const tag=n.tagName.toLowerCase();if(['script','style','iframe','object','svg','img','noscript','template','head'].includes(tag))return '';
  const children=()=>Array.from(n.childNodes).map(x=>visit(x,depth)).join('');
  if(tag==='br')return '\n';
  if(tag==='ul'||tag==='ol'){let i=0;return '\n'+Array.from(n.children).filter(x=>x.tagName==='LI').map(li=>{
   const main=Array.from(li.childNodes).filter(x=>!['UL','OL'].includes(x.tagName)).map(x=>visit(x,depth)).join('').trim().replace(/\s*\n\s*/g,' ');
   const nested=Array.from(li.children).filter(x=>['UL','OL'].includes(x.tagName)).map(x=>visit(x,depth+1)).join('');
   return '  '.repeat(depth)+(tag==='ol'?(++i)+'. ':'- ')+main+nested;
  }).join('\n')+'\n'}
  const text=children();if(!text.trim())return text;
  if(/^h[1-6]$/.test(tag))return '\n\n'+ '#'.repeat(Math.min(3,Number(tag[1])))+' '+text.trim().replace(/\n/g,' ')+'\n\n';
  const marker=tag==='strong'||tag==='b'?'**':tag==='em'||tag==='i'?'*':tag==='s'||tag==='del'?'~~':'';
  if(marker)return (text.match(/^\s*/)?.[0]||'')+marker+text.trim()+marker+(text.match(/\s*$/)?.[0]||'');
  if(tag==='hr')return '\n---\n';
  if(['p','div','section','article','blockquote','tr'].includes(tag))return '\n'+text.trim()+'\n';
  return text;
 }
 return Array.from(doc.body.childNodes).map(x=>visit(x)).join('').replace(/\n{3,}/g,'\n\n').trim();
}
function create(parent,label,value=''){
 const wrap=node('section');wrap.className='form-description-editor';const heading=node('h4',label);wrap.append(heading);parent.append(wrap);
 const tools=node('div');tools.className='form-editor-toolbar';tools.setAttribute('role','toolbar');tools.setAttribute('aria-label','Textformatierung');
 const area=node('textarea');area.value=value;area.rows=10;area.placeholder='Text hier einfügen oder schreiben …\n\n## Aufgaben\n- Erster Punkt\n- Zweiter Punkt';area.setAttribute('aria-label',label);
 const preview=node('div');preview.className='form-editor-preview';const count=node('small');count.className='form-editor-count';const hint=node('p','Texte aus ChatGPT, Discord oder Word einfügen. Aufzählungen, Überschriften und Hervorhebungen werden in der Vorschau formatiert.');hint.className='form-editor-hint';
 const previewTitle=node('h4','Live-Vorschau · öffentliche Darstellung');
 function update(){const bytes=new TextEncoder().encode(area.value.trim()).length;count.textContent=bytes+' / 8000 UTF-8-Bytes';count.classList.toggle('over-limit',bytes>8000);render(preview,area.value);if(!area.value.trim())preview.append(node('p','Dein formatierter Text erscheint hier.'))}
 function replace(text,start,end){area.setRangeText(text,start,end,'end');area.focus();update()}
 function mark(a,b){const start=area.selectionStart,end=area.selectionEnd,text=area.value.slice(start,end)||'Text';replace(a+text+b,start,end);area.setSelectionRange(start+a.length,start+a.length+text.length)}
 function lines(prefix){const start=(area.selectionStart===0?0:area.value.lastIndexOf('\n',area.selectionStart-1)+1);let end=area.value.indexOf('\n',area.selectionEnd);if(end<0)end=area.value.length;
  const raw=area.value.slice(start,end);replace((raw||'Text').split('\n').map((line,i)=>typeof prefix==='function'?prefix(line,i):prefix+line).join('\n'),start,end)}
 const actions=[['B','Fett',()=>mark('**','**')],['I','Kursiv',()=>mark('*','*')],['H','Überschrift',()=>lines('## ')],['• Liste','Aufzählung',()=>lines((l)=>'- '+l.replace(/^\s*[-*•–—]\s+/,''))],['1. Liste','Nummerierte Liste',()=>lines((l,i)=>(i+1)+'. '+l.replace(/^\s*\d+[.)]\s+/,''))],['—','Trennlinie',()=>replace('\n\n---\n\n',area.selectionStart,area.selectionEnd)]];
 for(const [text,tip,action] of actions){const btn=node('button',text);btn.type='button';btn.title=tip;btn.setAttribute('aria-label',tip);btn.onmousedown=e=>e.preventDefault();btn.onclick=action;tools.append(btn)}
 area.addEventListener('input',update);
 area.addEventListener('paste',e=>{const data=e.clipboardData;if(!data)return;const plain=data.getData('text/plain'),html=data.getData('text/html');if(!html)return;
  // Preserve explicit Markdown in plain-text copies. Otherwise recover rich lists and emphasis.
  if(/(?:^|\n)\s*#{1,6}\s|\*\*[^*\n]+\*\*/.test(plain))return;
  try{const converted=fromHTML(html);if(converted&&(/<(?:ul|ol|li|h[1-6]|strong|b|em|i)\b/i.test(html)||!plain)&&(!/(?:^|\n)\s*[-*•–—]\s/.test(plain)||/<(?:ul|ol|li)\b/i.test(html))){e.preventDefault();replace(converted,area.selectionStart,area.selectionEnd)}}catch{}
 });
 wrap.append(tools,area,count,hint,previewTitle,preview);update();return area;
}
window.IDVFormText={render,fromHTML,create};
})();