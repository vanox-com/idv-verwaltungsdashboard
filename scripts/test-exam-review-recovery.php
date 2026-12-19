<?php
declare(strict_types=1);
namespace IDV;
require __DIR__.'/../php/Pruefungen.php';
function check($test,string $message): void {if(!$test)throw new \RuntimeException($message);}
$hist=[['aktion'=>'korrektur','stufe'=>'erst','user'=>10,'bewertung'=>[['punkte'=>4,'notiz'=>'Alt']]]];
$p=['id'=>71,'erst'=>10,'zweit'=>20,'status'=>'erstkorrigiert','art'=>'pm','revision'=>8,'protokoll'=>$hist];
$eligible=fn(int $id):bool=>in_array($id,[20,30,40],true);
$revoked=fn(int $id):bool=>$id===10;
$plan=pruefungOrphanPlan($p,$revoked,$eligible);
check($plan===['erst'=>20,'zweit'=>0,'status'=>'abgegeben'],'Former second becomes first, no self review.');
check(pruefungOrphanPlan($p,fn()=>false,$eligible)===null,'No automatic reaction to a temporary lock.');
check(pruefungOrphanPlan(array_replace($p,['status'=>'freigegeben']),$revoked,$eligible)===null,'Released exam protected.');
check(pruefungOrphanPlan(array_replace($p,['status'=>'zweitkorrigiert']),$revoked,$eligible)===null,'Completed second review protected.');
check(pruefungOrphanPlan(array_replace($p,['art'=>'praxis']),$revoked,$eligible)===null,'Practice untouched.');
check(pruefungOrphanPlan(array_replace($p,['zweit'=>10]),$revoked,$eligible)===null,'No self assignment.');
check(pruefungOrphanPlan($p,$revoked,fn()=>false)===null,'Unavailable successor not selected.');
check(pruefungOrphanPlan(array_replace($p,['erst'=>30]),$revoked,$eligible)===null,'Active assigned first not displaced.');
check(pruefungZuteilungPlan($p,20,0,$eligible)===$plan,'Change first with second open.');
check(pruefungZuteilungPlan($p,20,30,$eligible)===['erst'=>20,'zweit'=>30,'status'=>'abgegeben'],'Change both and reopen.');
check(isset(pruefungZuteilungPlan($p,20,20,$eligible)['error']),'No self review.');
check(isset(pruefungZuteilungPlan($p,10,30,$eligible)['error']),'Revoked first blocked.');
$active=array_replace($p,['erst'=>30,'protokoll'=>[['aktion'=>'korrektur','stufe'=>'erst','user'=>30,'bewertung'=>[]]]]);
check(pruefungZuteilungPlan($active,30,40,$eligible)===['erst'=>30,'zweit'=>40,'status'=>'erstkorrigiert'],'Only second replaced.');
check(isset(pruefungZuteilungPlan($active,30,0,$eligible)['error']),'Do not abandon second stage.');
check(pruefungRueckgabePlan($p,20,$eligible)===['erst'=>20,'zweit'=>0],'Fallback recovery on explicit return.');
check(pruefungRueckgabePlan($active,20,$eligible)===['erst'=>30,'zweit'=>20],'Normal return unchanged.');
check(pruefungRueckgabePlan($p,0,$eligible,true)===['erst'=>20,'zweit'=>0],'Leadership return avoids removed account.');
check(pruefungRueckgabePlan($p,20,fn()=>false)===null,'No arbitrary unavailable reviewer.');
$reopened=array_replace($p,$plan);
check(pruefungKorrekturRechte($reopened,20,false)['erst']===true,'Successor can perform first review.');
check(!pruefungKorrekturRechte($reopened,10,false)['erst'],'Former reviewer cannot correct.');
check(pruefungErstBearbeiter($reopened)===10,'Historic first actor remains auditable.');
check(!pruefungZweitZielGueltig(20,20,20),'Successor cannot select self.');
check(pruefungZweitZielGueltig(30,20,20),'Independent second reviewer allowed.');
// Integration: mocked SQL checks the automatic update changes only assignment, revision,
// status and audit and is scoped to the requesting reviewer for non-leadership.
$GLOBALS['queries']=[];$GLOBALS['fixture']=array_replace($p,['protokoll'=>pruefungJson($hist)]);
function hasPanelLoginRole($role):bool{return $role==='Ausbilder';}
function rights(array $u): array{return ['ausbildung'=>1];}
function sql(string $q,array $args=[]): array {
    $GLOBALS['queries'][]=[$q,$args];
    if(str_contains($q,'FROM ausbildung_pruefungen p JOIN'))return [$GLOBALS['fixture']];
    if(str_contains($q,'FROM users WHERE id=?'))return $args[0]===10?[]:[['id'=>$args[0],'rolle'=>'Ausbilder','dienstnummer'=>'AUS-20','gesperrt'=>0,'muss_passwort_aendern'=>0]];
    if(str_contains($q,'FROM ausbildung_ausbilder'))return [['id'=>1]];
    if(str_starts_with($q,'UPDATE ausbildung_pruefungen'))return [];
    throw new \RuntimeException('Unexpected SQL: '.$q);
}
pruefungRecoverOrphans(20,false);
$qs=$GLOBALS['queries'];
check(str_contains($qs[0][0],'AND p.zweit=?')&&$qs[0][1]===[20],'Non-lead scope.');
$updates=array_values(array_filter($qs,fn($x)=>str_starts_with($x[0],'UPDATE ausbildung_pruefungen')));
check(count($updates)===1,'Exactly one recovery update.');
[$query,$args]=$updates[0];
check(str_contains($query,'AND revision=?')&&!str_contains($query,'antworten=')&&!str_contains($query,'bewertung=')&&!str_contains($query,'ergebnis='),'Optimistic concurrency and immutable content.');
check($args[0]===20&&$args[2]===71&&$args[3]===8,'Correct reviewer and record.');
$history=pruefungRead($args[1]);
check($history[0]===$hist[0]&&$history[1]['aktion']==='pruefer_automatisch'&&$history[1]['prueferNachher']===$plan,'Original grading preserved in audit; recovery recorded.');
echo "PASS: orphan recovery, manual change, return, audit and four-eyes principle.\n";
