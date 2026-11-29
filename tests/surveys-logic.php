<?php
declare(strict_types=1);
namespace IDV;
require_once __DIR__.'/../php/Surveys.php';
function fail(int $code,string $message): never {throw new \RuntimeException($message,$code);}
function check(bool $ok,string $label): void {if(!$ok)throw new \RuntimeException($label);}
foreach(['Leitungsdienst','Administrator'] as $r)check(surveyAllowed(['rolle'=>$r]),'allowed '.$r);
foreach(['Polizeirat','Ausbilder','Ausbildungsleitung','Mitarbeiter',''] as $r)check(!surveyAllowed(['rolle'=>$r]),'blocked '.$r);
$qs=surveyQuestions([
 ['titel'=>'Einfach','typ'=>'single','optionen'=>['A','B'],'pflicht'=>true],
 ['titel'=>'Mehrfach','typ'=>'multi','optionen'=>['A','B','C'],'pflicht'=>false],
 ['titel'=>'Freitext','typ'=>'text','pflicht'=>false]
]);
$a=surveyAnswers($qs,[[1],[2,0],' Hallo ']);
check($a===[[1],[0,2],'Hallo'],'normalized answers');
foreach([[[0,1],[],''],[[],[],''],[[1],[3],''],[[1],[0,0],''],[[1],[],'x',[]]] as $bad){
 try{surveyAnswers($qs,$bad);throw new \LogicException('invalid answer accepted');}catch(\RuntimeException $e){check($e->getCode()===400,'bad answer rejected');}
}
$summary=surveySummary($qs,[$a,[[0],[],''],[[1],[1],'Zweite Antwort']]);
check($summary[0]['anzahl']===[1,2]&&$summary[1]['anzahl']===[1,1,1]&&$summary[1]['beantwortet']===2&&$summary[2]['texte']===['Hallo','Zweite Antwort'],'summary');
$many=surveySummary($qs,array_fill(0,50,$a));
check($many[2]['beantwortet']===50&&count($many[2]['texte'])===30,'bounded preview');
echo "Survey permissions, validation and aggregation OK\n";

check(surveyConfig($qs)['namensmodus']==='anonymous','legacy remains anonymous');
check(surveyConfig(['fragen'=>$qs,'namensmodus'=>'required'])['fragen']===$qs,'new config');
check(surveyParticipantName('required',' Dorian Black ')==='Dorian Black','named submission');
check(surveyParticipantName('optional','')==='','optional name');
check(surveyParticipantName('anonymous','Dorian Black')==='','anonymous ignores names');
try{surveyParticipantName('required',' ');throw new \LogicException('missing name accepted');}catch(\RuntimeException $e){check($e->getCode()===400,'name required');}
$named=[...$a,'Dorian Black'];
check(surveySummary($qs,[$named])===surveySummary($qs,[$a]),'name does not affect aggregation');

check(surveyConfig($qs)['art']==='umfrage','legacy kind');
check(surveyConfig(['fragen'=>$qs,'namensmodus'=>'required','art'=>'bewerbung'])['art']==='bewerbung','application kind');
check(surveyLink('bewerbung','abc')==='/bewerbung.html#abc','application link');
check(surveyLink('umfrage','abc')==='/umfrage.html#abc','survey link');
check(surveyApplicationMeta($named,count($qs))['status']==='neu','default application status');
$application=[...$named,['status'=>'gespraech','notiz'=>'intern','revision'=>2]];
check(surveyApplicationMeta($application,count($qs))['revision']===2,'stored revision');
check(surveySummary($qs,[$application])===surveySummary($qs,[$a]),'metadata excluded from results');
try{surveyApplicationStatus('invalid');throw new \LogicException('invalid status accepted');}catch(\RuntimeException $e){check($e->getCode()===400,'invalid status rejected');}

$when='2026-11-29 12:00:00';
foreach([$qs,['fragen'=>$qs,'namensmodus'=>'required','art'=>'bewerbung']] as $raw){
 $config=surveyConfig($raw);
 check(surveyArchivedAt($raw)===null,'unarchived legacy/new');
 try{surveyArchiveTransition($raw,true,true,$when,1);throw new \LogicException('open archive accepted');}catch(\RuntimeException $e){check($e->getCode()===409,'close first');}
 $arch=surveyArchiveTransition($raw,false,true,$when,1);
 check(surveyArchivedAt($arch)===$when&&$arch['archiviert_von']===1,'archive metadata');
 check(surveyConfig($arch)===$config,'config retained');
 check(surveyArchiveTransition($arch,false,true,'later',2)===$arch,'idempotent archive');
 $restored=surveyArchiveTransition($arch,false,false,$when,1);
 check(surveyArchivedAt($restored)===null&&surveyConfig($restored)===$config,'restored unchanged');
}
echo "Survey and application archive transitions OK\n";
