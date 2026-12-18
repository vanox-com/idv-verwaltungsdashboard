<?php
declare(strict_types=1);
namespace IDV;
require_once __DIR__.'/../php/ExamLearning.php';

function check(bool $ok,string $label): void {if(!$ok)throw new \RuntimeException($label);}
$GLOBALS['learningDisabled']=false;
$GLOBALS['learningRows']=[
 ['answer'=>'Die Person ist vor der Vernehmung zu belehren.', 'points'=>'4.5'],
 ['answer'=>'Die Person ist vor der Vernehmung zu belehren.', 'points'=>'99'],
 ['answer'=>'Das Funkgerät gehört zur Ausrüstung.', 'points'=>'1'],
 ['answer'=>'Die Person ist vor der Vernehmung zu belehren.', 'points'=>null]
];
function sql(string $query,array $params=[]): array {
    if(str_contains($query,'WHERE schluessel=?'))return $GLOBALS['learningDisabled']?[['werte'=>'{"disabled":true}']]:[];
    if(str_contains($query,'JSON_EXTRACT(antworten')){
        check(str_contains($query,"status='freigegeben'"),'must use final records');
        check(str_contains($query,'vorlage_id=?')&&str_contains($query,'id<>?'),'same template, no self match');
        check(str_contains($query,'ausbildung_pruefungen'),'exam scope only');
        check($params===['$[1]','$[1].punkte',7,9],'question/template binding');
        return $GLOBALS['learningRows'];
    }
    throw new \RuntimeException('unexpected SQL');
}
$q=['typ'=>'text','titel'=>'Wann belehren?','muster'=>'Vor der Vernehmung.','punkte'=>5];
check(examLearningSimilarity('Hallo Welt!','hallo welt')===1.0,'normalization');
check(examLearningSimilarity('Eins Zwei','Drei Vier')===0.0,'nonmatching short answers');
check(examLearningFingerprint($q)!==examLearningFingerprint(array_replace($q,['muster'=>'Nach der Vernehmung.'])),'rubric version changes fingerprint');
check(examLearningTables('assessment')[0]==='assessment_pruefungen','assessment separate');
$p=['vorlage_id'=>7,'id'=>9];
$learning=examLearningContext('exam',$p,1,$q,'Die Person ist vor der Vernehmung zu belehren.');
check(count($learning)===1,'reject invalid and unrelated examples');
check($learning[0]===['aehnlichkeit'=>1.0,'finale_punkte'=>4.5],'only anonymous numeric signal');
$local=examLearningLocalContext('exam',$p,1,$q,'Die Person ist vor der Vernehmung zu belehren.');
check(count($local)===1&&$local[0]['wortgleich']===true,'exact final reference');
check(examLearningLocalContext('exam',$p,1,$q,'Die Person ist nicht vor der Vernehmung zu belehren.')===[],'negation never matched');
$GLOBALS['learningDisabled']=true;
check(examLearningContext('exam',$p,1,$q,'Die Person ist vor der Vernehmung zu belehren.')===[],'paused template');
echo "PASS: final-only matching, exact version, scope separation, privacy, bounds and pause.\n";
