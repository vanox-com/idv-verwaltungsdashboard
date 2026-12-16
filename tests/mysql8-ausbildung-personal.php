<?php
declare(strict_types=1);
namespace IDV;
require_once dirname(__DIR__).'/php/AusbildungPersonal.php';
function eq($a,$b,string $label): void {
    if($a!==$b)throw new \RuntimeException($label.' expected '.var_export($b,true).' got '.var_export($a,true));
}
$cases=[
 ['Polizeimeisteranwärter','PMA'],
 ['Polizeimeisteranwaerter','PMA'],
 ['Polizei-Meister-Anwärterin','PMA'],
 ['PMA','PMA'],
 ['Polizeikommissaranwärter','PKA'],
 ['Polizei-Kommissar-Anwärter','PKA'],
 ['PKA','PKA'],
 ['Kriminalkommissaranwärter','KKA'],
 ['Kriminal-Kommissar-Anwärter','KKA'],
 ['KKA','KKA'],
 ['Polizeimeister',null],
 ['Polizeikommissar',null],
 ['Kriminalkommissar',null],
 ['Unbekannter Rang',null]
];
foreach($cases as [$input,$track])eq(ausbildungPersonalLaufbahn($input),$track,$input);
eq(ausbildungPersonalQuelle(13,0),'personal:13:0','initiale Dienstnummer');
eq(ausbildungPersonalQuelle(13,1),'personal:13:1','Neubelegung erzeugt frischen Identitätsschlüssel');
if(ausbildungPersonalQuelle(13,0)===ausbildungPersonalQuelle(13,1))
 throw new \RuntimeException('Dienstnummern-Neubelegung darf keine Ausbildungsakte übernehmen');
fwrite(STDOUT,"OK – ".count($cases)." Dienstgrade zugeordnet; freier und neu belegter Personalstamm getrennt\n");

$direct=['dienstgrad'=>'Polizeimeister','eintrittsdatum'=>'2026-12-01','letzte_befoerderung'=>null,'pm_rangwechsel'=>0];
eq(ausbildungDirektPm($direct),true,'direct PM');
eq(ausbildungPersonalModulLaufbahn($direct),'PMA','shares PM module catalogue');
eq(ausbildungDirektPm(array_replace($direct,['pm_rangwechsel'=>1])),false,'promoted PM excluded');
eq(ausbildungDirektPm(array_replace($direct,['letzte_befoerderung'=>'2026-12-05'])),false,'legacy promoted PM excluded');
eq(ausbildungDirektPm(array_replace($direct,['letzte_befoerderung'=>'2026-12-01'])),true,'entry date equals promotion date');
eq(ausbildungDirektPm(array_replace($direct,['dienstgrad'=>'Polizeikommissar'])),false,'other ranks excluded');
require_once dirname(__DIR__).'/php/AusbildungUnterricht.php';
eq(unterrichtTeilnehmerPasst('PM.1','PM'),true,'direct PM classroom');
eq(unterrichtTeilnehmerPasst('PK.1','PM'),false,'direct PM not PK classroom');

$people=[];
foreach([
 [1,'Polizeimeisteranwärter','Aktiv',0],
 [2,'Polizeimeister','Aktiv',0],
 [3,'Polizeikommissaranwärter','Abgemeldet',0],
 [4,'Kriminalkommissaranwärter','Aktiv',0],
 [5,'Polizeimeister','Aktiv',1],
 [6,'Polizeiobermeister','Aktiv',0],
 [7,'Polizeimeisteranwärter','Suspendiert',0],
 [8,'Polizeimeisteranwärter','Inaktiv',0]
] as [$nr,$rank,$status,$promoted]){
 $people[]=['personalnummer'=>$nr,'vorname'=>'Test','nachname'=>(string)$nr,'dienstgrad'=>$rank,'status'=>$status,'belegungen'=>0,'eintrittsdatum'=>'2026-12-01','letzte_befoerderung'=>null,'pm_rangwechsel'=>$promoted];
}
eq(array_column(unterrichtTeilnehmerAusPersonal($people,['PM.1']),'dn'),[1,2],'normal PM trainer sees PMA and direct PM');
eq(array_column(unterrichtTeilnehmerAusPersonal($people,['PK.1']),'dn'),[3,4],'normal PK trainer sees PKA and KKA');
eq(array_column(unterrichtTeilnehmerAusPersonal($people,['WB']),'dn'),[1,2,3,4,5,6],'WB trainer sees active and absent staff only');
eq(unterrichtTeilnehmerAusPersonal($people,[]),[],'no competencies no participants');
