import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/assets/form-text.js',import.meta.url),'utf8');
class N {
 constructor(tag,text=''){this.tagName=tag;this.textContent=text;this.childNodes=[];this.classList={add(){}};}
 append(...nodes){this.childNodes.push(...nodes)}
 replaceChildren(){this.childNodes=[]}
}
const document={createElement:t=>new N(t),createTextNode:t=>new N('#text',t)};
const window={};
new Function('document','window',source)(document,window);
const root=new N('div');
window.IDVFormText.render(root,'## Aufgaben\n- Erste Aufgabe\n- **Wichtig**\n  - Unterpunkt\n\nVoraussetzungen:\n– Erfahrung\n• Teamfähigkeit\n\n1. Bewerbung\n2. Gespräch\n\nText *kursiv* <script>alert(1)</script>\n---\nEnde');
const tags=root.childNodes.map(n=>n.tagName);
assert.deepEqual(tags,['h3','ul','h3','ul','ol','p','hr','p']);
assert.equal(root.childNodes[1].childNodes.length,2);
assert.equal(root.childNodes[1].childNodes[1].childNodes[0].tagName,'strong');
assert.equal(root.childNodes[1].childNodes[1].childNodes[1].tagName,'ul');
assert.equal(root.childNodes[3].childNodes.length,2);
assert.equal(root.childNodes[4].childNodes.length,2);
assert.ok(root.childNodes[5].childNodes.some(n=>n.tagName==='#text'&&n.textContent.includes('<script>')));
assert.ok(root.childNodes[5].childNodes.some(n=>n.tagName==='em'));
console.log('Shared formatted description: headings, nested lists, emphasis and safe text OK');
