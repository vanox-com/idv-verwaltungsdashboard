<?php
declare(strict_types=1);
namespace IDV;
require __DIR__.'/../php/Pruefungen.php';
require __DIR__.'/../php/PruefungenPraxis.php';
function check($ok,string $m): void {if(!$ok)throw new \RuntimeException($m);}
class HttpResult extends \RuntimeException {
    public function __construct(public int $status,public array $data){parent::__construct((string)$status);}
}
function fail(int $status,string $msg): never {throw new HttpResult($status,['message'=>$msg]);}
function respond(int $status,array $data): never {throw new HttpResult($status,$data);}
function body(): array {return $GLOBALS['request'];}
function ausbildungVerwaltungsleitung(array $u): bool {return ($u['rolle']??'')==='Administrator';}
function hasPanelLoginRole($role): bool {return $role==='Ausbilder';}
function rights(array $u): array {return ['ausbildung'=>1];}
function ausbildungsZugangArchiviert(string $dn): bool {return $dn==='40';}
class FakeDb {
    public bool $active=false;
    public array $snapshot=[];
    public function beginTransaction(): void {$this->active=true;$this->snapshot=$GLOBALS['exam'];}
    public function inTransaction(): bool {return $this->active;}
    public function rollBack(): void {$GLOBALS['exam']=$this->snapshot;$this->active=false;}
    public function commit(): void {$this->active=false;}
}
$GLOBALS['pdo']=new FakeDb();
function db(): FakeDb {return $GLOBALS['pdo'];}
function sql(string $q,array $args=[]): array {
    $row=&$GLOBALS['exam'];
    if(str_contains($q,'SELECT p.*,v.art'))return [$row];
    if(str_contains($q,"v.art='pm'"))return [];
    if(str_contains($q,'FROM users WHERE id=?')){
        $id=(int)$args[0];
        if(!in_array($id,[10,20,30,40],true))return [];
        if($id===30&&str_contains($q,'gesperrt=0'))return [];
        return [['id'=>$id,'rolle'=>'Ausbilder','dienstnummer'=>(string)$id,'anzeigename'=>'Prüfer '.$id,'gesperrt'=>$id===30?1:0,'muss_passwort_aendern'=>0]];
    }
    if(str_contains($q,'FROM ausbildung_ausbilder'))return [['id'=>1]];
    if(str_starts_with($q,'UPDATE ausbildung_pruefungen SET erst=')){
        check(db()->inTransaction(),'Handoff must be transactional');
        check($args[4]===$row['id'],'Correct exam');
        $row['erst']=$args[0];$row['zweit']=0;$row['antworten']=$args[1];$row['ergebnis']=$args[2];$row['protokoll']=$args[3];$row['revision']++;
        return [];
    }
    if(str_starts_with($q,'UPDATE ausbildung_pruefungen SET antworten=')){
        check($args[4]===$args[2]&&$args[5]===$row['id'],'Correct save status and exam');
        $row['antworten']=$args[0];$row['ergebnis']=$args[1];$row['status']=$args[2];$row['protokoll']=$args[3];$row['revision']++;
        return [];
    }
    throw new \RuntimeException('Unexpected SQL: '.$q);
}
function request(int $uid,array $b=[],string $method='POST',bool $manager=false): HttpResult {
    $GLOBALS['request']=$b;
    try{dispatchPraxis(['id'=>$uid,'rolle'=>$manager?'Administrator':'Ausbilder'],$method,'/api/ausbildung/pruefungen/praxis/71');}
    catch(HttpResult $e){return $e;}
    throw new \RuntimeException('No response');
}
$created=[['aktion'=>'Praxisprüfung angelegt','user'=>10,'am'=>gmdate('c')]];
$initial=praxisNormalize(['notes'=>'Previously saved']);
$GLOBALS['exam']=['id'=>71,'erst'=>10,'zweit'=>0,'status'=>'abgegeben','art'=>'praxis','revision'=>8,'protokoll'=>pruefungJson($created),'fragen'=>pruefungJson(['schema'=>PRAXIS_SCHEMA]),'antworten'=>pruefungJson(['schema'=>PRAXIS_SCHEMA,'termin'=>'2026-12-19','formular'=>$initial,'theorie'=>null]),'anwaerter_id'=>1,'kandidat'=>'CI Candidate','ergebnis'=>null];
$exam=&$GLOBALS['exam'];
$start=$exam;
check(pruefungSichtbar($exam,10,false)&&!pruefungSichtbar($exam,20,false),'Original assignment');
$draft=$initial;$draft['notes']='Current unsaved notes';$draft['sections']['soft']['answers']['appearance']='Ja';
$b=['revision'=>8,'aktion'=>'uebergeben','pruefer'=>20,'formular'=>$draft,'begruendung'=>'Continue tomorrow'];
check(request(10,[],'GET')->data['uebergeben']===true,'Owner can transfer');
check(request(20,$b)->status===403,'Other examiner cannot take ownership');
check(request(10,array_replace($b,['pruefer'=>10]))->status===400,'Self transfer rejected');
check(request(10,array_replace($b,['pruefer'=>30]))->status===409,'Locked examiner rejected');
check(request(10,array_replace($b,['pruefer'=>40]))->status===409,'Revoked examiner rejected');
check(request(10,array_replace($b,['revision'=>7]))->status===409,'Stale draft rejected');
check($exam===$start,'All failed actions leave exam unchanged');
$r=request(10,$b);
check($r->status===200&&$r->data['erst']===20&&$r->data['revision']===9,'Transfer succeeds');
check($exam['id']===71&&$exam['erst']===20&&$exam['status']==='abgegeben','Same open exam, new examiner');
check(pruefungRead($exam['antworten'])['formular']==praxisNormalize($draft),'Current draft preserved');
$history=pruefungRead($exam['protokoll']);
check($history[0]===$created[0]&&$history[1]['aktion']==='praxis_uebergeben'&&$history[1]['user']===10&&$history[1]['prueferVorher']['erst']===10&&$history[1]['prueferNachher']['erst']===20&&$history[1]['notiz']==='Continue tomorrow','Original creator and handoff log preserved');
check(!pruefungSichtbar($exam,10,false)&&pruefungSichtbar($exam,20,false)&&pruefungSichtbar($exam,99,true),'New owner visibility and management access');
check(request(10,[],'GET')->status===403,'Former owner cannot reopen');
$r=request(20,[],'GET');
check($r->status===200&&$r->data['bearbeiten']&&$r->data['uebergeben']&&$r->data['pruefer']==='Prüfer 20','New owner can continue');
check(request(10,['revision'=>9,'aktion'=>'speichern','formular'=>$draft])->status===403,'Former owner cannot overwrite');
$draft['notes']='New examiner continued';
check(request(20,['revision'=>9,'aktion'=>'speichern','formular'=>$draft])->status===200,'New examiner can save');
check(pruefungRead($exam['antworten'])['formular']['notes']==='New examiner continued','New examiner updates same record');
$originalPayload=$exam['antworten'];
check(request(99,['revision'=>10,'aktion'=>'uebergeben','pruefer'=>10],'POST',true)->status===200,'Management may transfer back');
check($exam['erst']===10&&$exam['antworten']===$originalPayload&&$exam['revision']===11,'No draft sent: preserve contents');
$exam['status']='freigegeben';
check(request(99,['revision'=>11,'aktion'=>'uebergeben','pruefer'=>20],'POST',true)->status===403,'Released exam cannot be transferred');
echo "PASS: practical exam ownership transfer, draft, permissions, audit and concurrency.\n";
