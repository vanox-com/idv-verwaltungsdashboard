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
