<?php
declare(strict_types=1);
namespace IDV;
require_once __DIR__.'/../php/Surveys.php';
function fail(int $code,string $message): never {throw new \RuntimeException($message,$code);}
function check(bool $ok,string $label): void {if(!$ok)throw new \RuntimeException($label);}
foreach(['Polizeirat','Leitungsdienst','Administrator'] as $r)check(surveyAllowed(['rolle'=>$r]),'allowed '.$r);
foreach(['Ausbilder','Ausbildungsleitung','Mitarbeiter',''] as $r)check(!surveyAllowed(['rolle'=>$r]),'blocked '.$r);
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
