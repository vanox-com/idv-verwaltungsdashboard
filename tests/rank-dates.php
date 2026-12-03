<?php
declare(strict_types=1);
namespace IDV;
require_once __DIR__.'/../php/RankDates.php';
function checkRank(bool $ok,string $label): void {if(!$ok)throw new \RuntimeException($label);}
$today='2026-12-02';
$p=['personalnummer'=>42,'dienstgrad'=>'Polizeikommissaranwärter','eintrittsdatum'=>'2026-10-01','letzte_befoerderung'=>'2026-10-20','naechste_befoerderung'=>'2026-11-03'];
$old=['id'=>1,'rank'=>'Polizeiobermeister','previous'=>'Polizeimeister','date'=>'2026-10-20','time'=>'2026-10-20 12:00:00','source'=>'befoerderung'];
$new=['id'=>2,'rank'=>$p['dienstgrad'],'previous'=>$old['rank'],'date'=>'2026-11-25','time'=>'2026-11-25 12:00:00','source'=>'rangfreigabe'];
$r=rankDateResolve($p,[$old,$new],$today);checkRank($r['datum']==='2026-11-25'&&$r['frist_veraltet']&&!$r['pruefen'],'PKA rank change');
checkRank(rankDateDue($p+['rangbeginn'=>$r['datum'],'befoerderungsfrist_veraltet'=>true],7)==='2026-12-02','stale due');
$r=rankDateResolve($p,[$old],$today);checkRank($r['pruefen']&&$r['datum']===null,'unmatched history');
$direct=['dienstgrad'=>'Polizeimeister','eintrittsdatum'=>'2026-11-01'];
$r=rankDateResolve($direct,[],$today);checkRank($r['datum']==='2026-11-01'&&$r['quelle']==='eintritt','direct entrant');
checkRank(rankDateDue($direct+['rangbeginn'=>$r['datum']],14)==='2026-11-15','direct overdue');
$backdated=$new;$backdated['date']=$old['date'];$backdated['source']='rangkorrektur';checkRank(rankDateResolve($p,[$old,$backdated],$today)['pruefen'],'ambiguous inherited date');
$fixed=$new;$fixed['id']=3;$fixed['previous']=$p['dienstgrad'];$fixed['date']='2026-11-24';$fixed['time']='2026-12-01 09:00:00';$fixed['source']='rangkorrektur';
$r=rankDateResolve($p,[$old,$new,$fixed],$today);checkRank($r['datum']==='2026-11-24'&&!$r['pruefen'],'approved correction');
checkRank(rankDateDue(['rangbeginn'=>'2026-11-10','rangbeginn_pruefen'=>true,'naechste_befoerderung'=>'2026-11-20'],14)===null,'uncertain blocks');
checkRank(rankDateValid('2026-02-30')===null,'invalid date');
checkRank(rankDateTimestamp('2026-11-25 23:30:00')==='2026-11-26','Berlin date');
checkRank(rankDateDue(['rangbeginn'=>'2026-11-10','naechste_befoerderung'=>'2026-11-12'],14)==='2026-11-24','changed rule overrides cached due');
checkRank(rankDateDue(['rangbeginn'=>'2026-11-10','naechste_befoerderung'=>'2026-11-12'],0)===null,'rank without time rule');
checkRank(rankDateDue(['naechste_befoerderung'=>'2026-11-12'],14)===null,'cached due without rank start is insufficient');
echo "Rank date regression OK\n";
