<?php
declare(strict_types=1);
namespace IDV;
require_once __DIR__.'/../php/DutyTimes.php';
function fail(int $code,string $message): never {throw new \RuntimeException($message,$code);}
function check(bool $ok,string $label): void {if(!$ok)throw new \RuntimeException($label);}
function rights(array $u): array {return ['dienstzeiten'=>$u['stufe']??($u['rolle']==='Leitungsdienst'?2:1)];}
foreach(['Administrator','Leitungsdienst','Polizeirat'] as $r)check(dutyAllowed(['rolle'=>$r]),'role '.$r);
foreach(['Leitungsdienst','Polizeirat'] as $r){check(!dutyAllowed(['rolle'=>$r,'stufe'=>0]),'revoked '.$r);check(dutyAllowed(['rolle'=>$r,'stufe'=>2]),'full '.$r);check(!dutyConfigAllowed(['rolle'=>$r,'stufe'=>2]),'API protected '.$r);}
check(dutyConfigAllowed(['rolle'=>'Administrator']),'admin API');
check(!dutyAllowed(['rolle'=>'Ausbilder']),'blocked');
check(dutyValidKey('idvk_'.str_repeat('a',40)),'key');
check(!dutyValidKey("idvk_".str_repeat('a',40)."\r\n"),'header injection');
check(dutyDate('2024-02-29')&&!dutyDate('2026-02-29'),'dates');
check(dutyQuery('live',['from'=>'bad'])===[],'live has no parameters');
$q=dutyQuery('days',['from'=>'2020-01-01','to'=>'2020-04-01','citizenid'=>'ABC123','page'=>2]);
check($q['citizenid']==='ABC123'&&$q['page']===2&&$q['per_page']===50,'days filter');
check(dutyQuery('summary',['from'=>'2020-01-01','to'=>'2020-01-01'])['per_page']===200,'summary page size');
try{dutyQuery('sessions',['from'=>'2020-01-01','to'=>'2020-04-02']);throw new \LogicException('too long accepted');}catch(\RuntimeException $e){check($e->getCode()===400,'range rejected');}
echo "Duty times logic OK\n";
