<?php
declare(strict_types=1);
namespace IDV;
require_once __DIR__.'/../php/Assessment.php';
function db(): \PDO {global $pdo;return $pdo;}
function sql(string $q,array $params=[]): array {$s=db()->prepare($q);$s->execute($params);return $s->columnCount()?$s->fetchAll():[];}
function check(bool $ok): void {if(!$ok)throw new \RuntimeException('Waitlist assertion failed');}
function body(): array {global $payload;return $payload;}
function fail(int $code,string $message): never {throw new \RuntimeException($message,$code);}
function respond(int $code,array $value): never {global $out;$out=$value;throw new \RuntimeException('ok',$code);}
function callQueue(array $request=[],int $status=200,string $role='Polizeirat'): array {
    global $payload,$out;$payload=$request;$out=[];
    try{dispatchAssessment(['id'=>7,'rolle'=>$role],$request?'POST':'GET','/api/assessment/warteliste');}
    catch(\RuntimeException $e){if($e->getCode()!==$status)throw $e;return $out;}
    throw new \RuntimeException('no response');
}
$pdo=new \PDO('mysql:host=127.0.0.1;dbname=waitlist_test;charset=utf8mb4','root',getenv('AC_TEST_PASSWORD'),[\PDO::ATTR_ERRMODE=>\PDO::ERRMODE_EXCEPTION,\PDO::ATTR_DEFAULT_FETCH_MODE=>\PDO::FETCH_ASSOC,\PDO::ATTR_EMULATE_PREPARES=>false]);
sql('CREATE TEMPORARY TABLE system_optionen (schluessel VARCHAR(191) PRIMARY KEY,werte JSON NOT NULL,aktualisiert DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6))');
$pdo->exec(file_get_contents(__DIR__.'/mysql/2026-11-25-assessment.sql'));
sql("INSERT INTO assessment_pruefung_vorlagen(art,titel,minuten,grenze,fragen,erstellt_von) VALUES('einstellung_leicht','Test',20,70,?,7)",['[{"punkte":5},{"punkte":5}]']);
foreach(['abgegeben','freigegeben','freigegeben','annulliert'] as $i=>$status){
    sql("INSERT INTO assessment_pruefungen(vorlage_id,kandidat,erst,zweit,status,token_hash,token_ablauf,start_am,antworten,bewertung,protokoll,fokus,ergebnis) VALUES(1,?,7,7,?,?,NOW(),'2026-12-17 23:30:00','[]','[]','[]','{}',?)",['Test '.$i,$status,hash('sha256',(string)$i),$i===1?7:6]);
}
callQueue([],403,'Ausbilder');
$r=callQueue();check(count($r['tests'])===3&&$r['tests'][0]['date']==='2026-12-18');
check(array_column($r['tests'],'result')===['nicht_bestanden','bestanden','offen']);
$a=['action'=>'add','revision'=>0,'rank'=>1,'date'=>'2026-12-18','name'=>'Jan','reviewer'=>'Lea','impression'=>'ruhig','test'=>'2','result'=>'bestanden'];
$r=callQueue($a);$id=$r['items'][0]['id'];callQueue($a,409);
$a['revision']=1;callQueue($a,422);$a['test']=null;$a['name']='Lisa';
$r=callQueue($a,200,'Leitungsdienst');check(array_column($r['items'],'name')===['Lisa','Jan']);
$r=callQueue(['action'=>'move','revision'=>2,'id'=>$id,'rank'=>1]);check($r['items'][0]['id']===$id);
$a['action']='edit';$a['id']=$id;$a['revision']=3;$a['name']='Jan B.';$a['date']='2026-02-31';callQueue($a,400);
$a['date']='2026-02-28';callQueue($a);check(callQueue()['items'][0]['name']==='Jan B.');
$r=callQueue(['action'=>'remove','revision'=>4,'id'=>$id],200,'Administrator');check(count($r['items'])===1&&count(callQueue()['tests'])===3);
$a['action']='add';unset($a['id'],$a['rank']);$a['revision']=5;$a['name']='Tom';
$r=callQueue($a);check(array_column($r['items'],'name')===['Lisa','Tom']);
$a['revision']=6;$a['name']='Nina';$a['rank']=null;
$r=callQueue($a);check(array_column($r['items'],'name')===['Lisa','Tom','Nina']);
$a['revision']=7;$a['name']='Lea';$a['rank']=2;
$r=callQueue($a);check(array_column($r['items'],'name')===['Lisa','Lea','Tom','Nina']);
$a['revision']=8;$a['id']=$r['items'][1]['id'];$a['rank']='';$a['action']='edit';
$r=callQueue($a);check(array_column($r['items'],'name')===['Lisa','Lea','Tom','Nina']);
$a['revision']=9;$a['rank']=5;callQueue($a,400);$a['rank']=0;callQueue($a,400);
$a['rank']=4;$r=callQueue($a);check(array_column($r['items'],'name')===['Lisa','Tom','Nina','Lea']);
echo "PASS: access, MySQL, date, grades, duplicate/conflict prevention, ordering and editing.\n";
