<?php
declare(strict_types=1);
// Only called by the disposable integration fixture, never a deployment migration.
require dirname(__DIR__).'/php/Api.php';
if(getenv('MYSQL_DATABASE')!=='idv_ci')throw new RuntimeException('Refusing to seed non-CI database');
$p=IDV\sql("SELECT * FROM personal WHERE personalnummer=42 AND vorname='Legacy' AND nachname='Fixture' AND status='Aktiv'")[0]??null;
if(!$p)throw new RuntimeException('Missing synthetic fixture');
unset($p['row_revision']);
$s=json_encode(['quelle'=>'bei_erstellung','personal'=>$p,'generierte_dokumente'=>[]],JSON_THROW_ON_ERROR);
IDV\sql("INSERT INTO kuendigungen(personalnummer,vorname,nachname,rang,grund,eintritt,waffe,personal_snapshot)
VALUES(42,'Legacy','Fixture','PMA','CI legacy record','2026-09-12','Informiert',?)",[$s]);
IDV\sql("INSERT INTO users(dienstnummer,anzeigename,rolle,passwort_hash,muss_passwort_aendern)
VALUES('42','CI Legacy Login','Leitungsdienst',?,0)",[password_hash('ci-synthetic-legacy-login',PASSWORD_BCRYPT,['cost'=>4])]);

 // Negative controls: the automatic repair must leave each of these active.
 foreach([43,44,45,46,47] as $nr){
    $p=IDV\sql("SELECT * FROM personal WHERE personalnummer=? AND vorname='Protected' AND nachname='Fixture' AND status='Aktiv'",[$nr])[0]??null;
    if(!$p)throw new RuntimeException('Missing protected synthetic fixture '.$nr);
    unset($p['row_revision']);
    $snapshot=['quelle'=>'bei_erstellung','personal'=>$p,'generierte_dokumente'=>[]];
    if($nr===43)$snapshot['modus']='historisch';
    if($nr===44)$snapshot['ruecknahme']=['am'=>gmdate('c')];
    if($nr===46)$snapshot['personal']['geburtsdatum']='2001-01-01'; // same name/DN, different identity
    foreach(range(1,$nr===47?2:1) as $ignored){
        IDV\sql("INSERT INTO kuendigungen(personalnummer,vorname,nachname,rang,grund,eintritt,personal_snapshot)
            VALUES(?,'Protected','Fixture','PMA','CI protected record','2026-09-12',?)",
            [$nr,json_encode($snapshot,JSON_THROW_ON_ERROR)]);
    }
    if($nr===45){
        $actor=IDV\sql("SELECT id FROM users WHERE dienstnummer='00'")[0]['id'];
        IDV\sql("INSERT INTO personal_audit(personalnummer,user_id,aenderungen) VALUES(?,?,?)",
            [$nr,$actor,json_encode(['status'=>['alt'=>'Gekündigt','neu'=>'Aktiv']],JSON_THROW_ON_ERROR)]);
    }
 }

 // An explicitly changed personnel status must reuse an existing matching case.
 $p=IDV\sql("SELECT * FROM personal WHERE personalnummer=40 AND vorname='Existing' AND nachname='Fixture' AND status='Aktiv'")[0]??null;
 if(!$p)throw new RuntimeException('Missing direct-status fixture');
 unset($p['row_revision']);
 IDV\sql("INSERT INTO kuendigungen(personalnummer,vorname,nachname,rang,grund,eintritt,waffe,personal_snapshot)
     VALUES(40,'Existing','Fixture','PMA','CI existing case','2026-09-12','Informiert',?)",
     [json_encode(['quelle'=>'bei_erstellung','personal'=>$p,'generierte_dokumente'=>[]],JSON_THROW_ON_ERROR)]);
