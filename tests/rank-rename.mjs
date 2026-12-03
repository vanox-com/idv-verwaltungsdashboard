import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const source=html.slice(html.indexOf('const RANK_BLAU='),html.indexOf('async function api(pfad'));
const {rangAbzeichen,rangMitAbzeichen}=new Function('esc',source+'return {rangAbzeichen,rangMitAbzeichen};')(String);
for(const rank of ['Polizeidirektor','Leitender Polizeidirektor']){
  const svg=rangAbzeichen(rank);
  assert.equal((svg.match(/<polygon /g)||[]).length,3);
  assert.equal((svg.match(/fill="#e8b23a"/g)||[]).length,3);
  assert.ok(!svg.includes('rotate('));
}
assert.ok(!rangMitAbzeichen('Leitender Polizeidirektor').includes('Leitender Polizeidirektor'));
assert.equal((rangAbzeichen('Polizeivizepräsident').match(/<polygon /g)||[]).length,2);
assert.equal((rangAbzeichen('Polizeipräsident').match(/<polygon /g)||[]).length,3);
console.log('Rank rename insignia regression OK');
