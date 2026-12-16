import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
for(const [file,exportName] of [['pruefungen-korrektur.js','IDVReview'],['assessment-korrektur.js','IDVAssessmentReview']]){
 const window={};vm.runInNewContext(readFileSync('public/assets/'+file,'utf8'),{window});const {nextOpenIndex,scoreSummary}=window[exportName];
 const q=[{punkte:2},{punkte:5},{punkte:1},{punkte:3}];
 assert.equal(nextOpenIndex(q,[1,'',0,3],50,0),1);
 assert.equal(nextOpenIndex(q,['',5,0,3],50,2),0);
 assert.equal(nextOpenIndex(q,[1,6,0,3],50,0),1);
 assert.equal(nextOpenIndex(q,[1,5,0.001,3],50,1),2);
 assert.equal(nextOpenIndex(q,[1,'',0,3],50,1),1);
 assert.equal(nextOpenIndex(q,[1,5,0,3],50,1),-1);
 assert.equal(nextOpenIndex([],[],50,0),-1);
 assert.equal(scoreSummary(q,[1,5,0,3],50).open,0);
 console.log(file+': next open, wrapping, invalid values and completed scores OK');
}
