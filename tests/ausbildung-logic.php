<?php
declare(strict_types=1);
require dirname(__DIR__).'/php/Api.php';
require dirname(__DIR__).'/php/Ausbildung.php';
function checkAus(bool $ok,string $message): void {
    if(!$ok)throw new RuntimeException('Ausbildung regression failed: '.$message);
}
checkAus(IDV\ausbildungAlteAuLkSeite('https://sites.google.com/view/aulk2026/startseite'),'retired AuLK homepage');
checkAus(IDV\ausbildungAlteAuLkSeite('https://sites.google.com/view/aulk2026/unterlagen?x=1'),'retired AuLK subpage');
checkAus(!IDV\ausbildungAlteAuLkSeite('https://docs.google.com/presentation/d/example/edit'),'keep Google Slides');
checkAus(!IDV\ausbildungAlteAuLkSeite('https://sites.google.com/view/aulk2026-neu/startseite'),'keep unrelated sites');
checkAus(count(IDV\ausbildungAktuelleMateriallinks([['url'=>'https://sites.google.com/view/aulk2026/startseite'],['url'=>'https://drive.google.com/file/d/example/view'],['url'=>'']]))===2,'filter only retired AuLK links');
$role=['id'=>2,'rolle'=>'Ausbilder'];
$leiter=['id'=>3,'rolle'=>'Ausbildungsleitung'];
checkAus(IDV\hasPanelLoginRole('Ausbilder'),'trainer login enabled');
checkAus(IDV\hasPanelLoginRole('Ausbildungsleitung'),'lead login enabled');
checkAus(!IDV\hasPanelLoginRole('Mitarbeiter'),'normal staff still cannot sign in');
checkAus(IDV\rights($role)===['ausbildung'=>1,'dash'=>1,'design'=>1,'assessment'=>0,'umfragen'=>0,'bewerberportal'=>0,'dienstzeiten'=>0],'trainer must have isolated training and personal design rights');
checkAus(IDV\rights($leiter)===['ausbildung'=>2,'dash'=>1,'design'=>1,'assessment'=>0,'umfragen'=>0,'bewerberportal'=>0,'dienstzeiten'=>0],'lead must have isolated training management and personal design rights');
checkAus(IDV\ausbildungRechtsstufe('Leitungsdienst',0,null)===2,'Leitungsdienst always full training access');
checkAus(IDV\ausbildungRechtsstufe('Leitungsdienst',0,0)===2,'Leitungsdienst training access is fixed');
checkAus(IDV\ausbildungRechtsstufe('Polizeirat',2,null)===1,'no accidental leadership grant from old role defaults');
checkAus(IDV\ausbildungRechtsstufe('Polizeirat',0,2)===2,'explicit police account training leadership override');
checkAus(IDV\ausbildungRechtsstufe('Polizeirat',1,0)===0,'explicit training denial');
checkAus(IDV\ausbildungRechtsstufe('Polizeirat',0,1)===1,'explicit trainer access');
checkAus(IDV\ausbildungRechtsstufe('Ausbilder',0,null,true)===2,'deputy training profile retains access');
$modules=['PM.0','PM.1','PM.2','PM.3','PM.4','PM.5','PM.6'];
$votes=[['stimme'=>'Ja','gewicht'=>2.0],['stimme'=>'Ja','gewicht'=>0.5]];
$ready=IDV\ausbildungStatus('PMA',$modules,$modules,$votes,true);
$missingRsa=IDV\ausbildungStatus('PMA',$modules,$modules,$votes,false);
checkAus(!$missingRsa['bereit']&&$missingRsa['status']==='RSA ausstehend','PMA without RSA must not be admitted');
checkAus(IDV\ausbildungRsaErhalten('Erhalten')&&!IDV\ausbildungRsaErhalten('Offen'),'personal RSA text mapping');
checkAus($ready['bereit']===true&&$ready['stimmenSaldo']===2.5,'PMA exact threshold');
$notEnough=IDV\ausbildungStatus('PMA',$modules,$modules,[['stimme'=>'Ja','gewicht'=>2.0]],true);
checkAus($notEnough['status']==='Nicht bereit','PMA below threshold');
$negative=IDV\ausbildungStatus('PMA',$modules,$modules,[...$votes,['stimme'=>'Nein','gewicht'=>1.0]],true);
checkAus($negative['status']==='Nicht bereit'&&$negative['stimmenSaldo']===1.5,'negative votes count');
$incomplete=IDV\ausbildungStatus('PMA',$modules,array_slice($modules,0,6),$votes);
checkAus($incomplete['status']==='Module unvollständig','no admission without all seven modules');
$pk=['PK.1','PK.2','PK.3','PK.4'];
foreach(['PKA','KKA'] as $track){
 $practice=['dgl_am'=>'2026-11-25 10:00:00','assistenz_am'=>'2026-11-25 12:00:00'];
 $exam=$practice+['pruefung_am'=>'2026-11-25 14:00:00','punkte'=>80,'prozent'=>80];
 $pass=IDV\ausbildungStatus($track,$pk,$pk,[],false,$exam,'2026-11-19','2026-11-26');
 checkAus($pass['bereit']===true&&$pass['schwelle']===null,$track.' modules plus DGL exam and minimum time sufficient');
 checkAus(!IDV\ausbildungStatus($track,$pk,$pk,[],false)['bereit'],$track.' modules alone insufficient');
 checkAus(!IDV\ausbildungStatus($track,$pk,$pk,[],false,$practice)['bereit'],$track.' practice without exam insufficient');
 checkAus(!IDV\ausbildungStatus($track,$pk,array_slice($pk,0,3),[],false,$exam)['bereit'],$track.' exam without all modules insufficient');
 checkAus(!IDV\ausbildungDglStatus(['pruefung_am'=>'2026-11-25','punkte'=>80,'prozent'=>80])['pruefung'],$track.' exam cannot bypass practice');
 $miss=IDV\ausbildungStatus($track,$pk,['PK.1','PK.2','PK.3'],[]);
 checkAus(!$miss['bereit'],$track.' missing module blocks admission');
}
checkAus(IDV\ausbildungStufe('Ausbildungsleitung')===2.0,'lead weight');
checkAus(IDV\ausbildungStufe('Leitungsdienst')===1.5,'Leitungsdienst weight');
checkAus(IDV\ausbildungStufe('stv. Ausbildungsleitung')===2.0,'deputy lead weight');
checkAus(IDV\ausbildungStufe('Ausbilder gehobener Dienst')===1.0,'regular GD weight');
checkAus(IDV\ausbildungStufe('Ausbilder mittlerer Dienst')===1.0,'regular MD weight');
checkAus(IDV\ausbildungStufe('Ausbilder auf Probe')===0.5,'probation weight');
checkAus(IDV\ausbildungStufe('Ausbilder')===1.0,'normal trainer weight');
checkAus(IDV\ausbildungStimmgewicht(['funktion'=>'Ausbilder mittlerer Dienst','gewicht'=>0.5])===1.0,
  'old vote stored as 0.5 must count as 1 for normal trainer without changing record');
checkAus(IDV\ausbildungStimmgewicht(['funktion'=>'Ausbilder auf Probe','gewicht'=>1.0])===0.5,
  'role function always determines current weight');
checkAus(IDV\ausbildungStimmgewicht(['rolle'=>'Leitungsdienst','gewicht'=>2.0])===1.5,
  'Leitungsdienst account without own trainer profile');
$weighted=IDV\ausbildungStatus('PMA',$modules,$modules,[
  ['stimme'=>'Ja','gewicht'=>2.0],
  ['stimme'=>'Ja','gewicht'=>1.0],
  ['stimme'=>'Nein','gewicht'=>0.5]
]);
checkAus($weighted['stimmenSaldo']===2.5 && $weighted['jaPunkte']===3.0 &&
 $weighted['neinPunkte']===0.5 && $weighted['stimmenJa']===2 && $weighted['stimmenNein']===1,
 'PMA weight sum and counts displayed separately');
$base=['stimmenSaldo'=>1.0,'moduleGesamt'=>7,'moduleFertig'=>3,'rsa'=>false];
checkAus(IDV\ausbildungPmaHinweis('2026-11-22',$base,'2026-11-25')===null,'no reminder before day 4');
checkAus(IDV\ausbildungPmaHinweis('2026-11-21',$base,'2026-11-25')['stufe']==='hinweis','day 4');
checkAus(IDV\ausbildungPmaHinweis('2026-11-18',$base,'2026-11-25')['stufe']==='warnung','day 7');
checkAus(IDV\ausbildungPmaHinweis('2026-11-15',$base,'2026-11-25')['stufe']==='dringend','day 10');
$almost=array_replace($base,['moduleFertig'=>7,'rsa'=>true]);
checkAus(IDV\ausbildungPmaHinweis('2026-11-25',$almost,'2026-11-25')['stufe']==='stimmen','immediate after modules and RSA');
checkAus(IDV\ausbildungPmaHinweis('2026-11-15',array_replace($base,['stimmenSaldo'=>2.5]),'2026-11-25')===null,'no reminder once vote threshold reached');
echo "Ausbildung: isolated roles, PMA votes, PKA/KKA module rules OK\n";

// Recruiting trainers is based on rank, not the personnel group.
foreach(['Polizeiobermeister','Polizeihauptmeister','Polizeihauptmeister AZ','Polizeihauptmeister mit Amtszulage','Polizeikommissaranwärter','Kriminalkommissaranwärter','Polizeikommissar','Kriminalkommissar','Polizeioberkommissar','Kriminaloberkommissar','Polizeioberkommissar der Leitung','Polizeihauptkommissar','Kriminalhauptkommissar','Polizeihauptkommissar A12','Erster Polizeihauptkommissar','Polizeiratanwärter','Polizeirat','Polizeioberrat','Polizeidirektor','Leitender Polizeidirektor','Polizeivizepräsident','Polizeipräsident'] as $rang)checkAus(IDV\ausbildungTrainerRangErlaubt($rang),'eligible trainer '.$rang);
foreach(['Polizeimeisteranwärter','Polizeimeister',''] as $rang)checkAus(!IDV\ausbildungTrainerRangErlaubt($rang),'ineligible trainer '.$rang);
checkAus(IDV\ausbildungTrainerRangErlaubt(' POLIZEIOBERMEISTER '),'normalized trainer rank');

$catalog=[['name'=>'Polizeiobermeister','sortierung'=>3],['name'=>'Kriminalobermeister','sortierung'=>4],['name'=>'Polizeimeister','sortierung'=>2],['name'=>'Polizeikommissaranwärter','sortierung'=>7]];
checkAus(IDV\ausbildungTrainerRangErlaubt('Kriminalobermeister',$catalog),'custom eligible rank from current catalogue');
checkAus(IDV\ausbildungTrainerRangErlaubt('Polizeikommissaranwärter',$catalog),'PKA eligible above POM');
checkAus(IDV\ausbildungTrainerRangErlaubt('Kriminalkommissaranwärter',$catalog),'KKA eligible above POM');
checkAus(!IDV\ausbildungTrainerRangErlaubt('Unbekannt',$catalog),'unknown rank denied');

foreach(['PKA','KKA'] as $track){
 $dgl=['dgl_am'=>'2026-11-25','assistenz_am'=>'2026-11-25','pruefung_am'=>'2026-11-25','punkte'=>80,'prozent'=>80];
 $six=IDV\ausbildungStatus($track,$pk,$pk,[],false,$dgl,'2026-11-20','2026-11-26');
 checkAus(!$six['bereit']&&$six['mindestzeit']['resttage']===1,'six days blocked '.$track);
 $seven=IDV\ausbildungStatus($track,$pk,$pk,[],false,$dgl,'2026-11-19','2026-11-26');
 checkAus($seven['bereit']&&$seven['mindestzeit']['resttage']===0,'seven days eligible '.$track);
 checkAus(!IDV\ausbildungMindestzeit($track,null,'2026-11-26')['erfuellt'],'missing start blocked');
 checkAus(!IDV\ausbildungMindestzeit($track,'2026-11-27','2026-11-26')['erfuellt'],'future start blocked');
}
checkAus(IDV\ausbildungMindestzeit('PMA',null,'2026-11-26')['erfuellt'],'PMA unchanged');
checkAus(IDV\ausbildungLaufbahnBeginn(['eintrittsdatum'=>'2026-10-01','letzte_befoerderung'=>'2026-11-20'])==='2026-11-20','promotion rather than entry');
checkAus(IDV\ausbildungLaufbahnBeginn(['eintrittsdatum'=>'2026-11-20'])==='2026-11-20','direct entrant');
foreach(['PKA','KKA'] as $track){
    $record=['eintrittsdatum'=>'2026-10-01','letzte_befoerderung'=>'2026-11-27',
        'rangbeginn'=>null,'rangbeginn_pruefen'=>true];
    $begin=IDV\ausbildungLaufbahnBeginn($record);
    checkAus($begin==='2026-11-27','stored promotion date despite historical warning '.$track);
    checkAus(IDV\ausbildungMindestzeit($track,$begin,'2026-12-03')['resttage']===1,'six days from promotion '.$track);
    $m=IDV\ausbildungMindestzeit($track,$begin,'2026-12-04');
    checkAus($m['erfuellt']&&$m['ab']==='2026-12-04','seven days from promotion '.$track);
    $record['rangbeginn']='2026-12-02';
    checkAus(IDV\ausbildungLaufbahnBeginn($record)===$begin,'historical date cannot override promotion '.$track);
}
checkAus(IDV\ausbildungLaufbahnBeginn(['letzte_befoerderung'=>'2026-02-30','eintrittsdatum'=>'2026-01-01'])===null,'invalid promotion must not release early');


$pmModules=IDV\ausbildungDirektPmStatus(IDV\ausbildungStatus('PMA',$modules,$modules,[],false));
checkAus($pmModules['moduleAbgeschlossen']&&!$pmModules['bereit']&&!$pmModules['rsaPflicht']&&$pmModules['status']==='PM-Module abgeschlossen','direct PM modules only');
$pmOpen=IDV\ausbildungDirektPmStatus(IDV\ausbildungStatus('PMA',$modules,[],[],false));
checkAus(!$pmOpen['moduleAbgeschlossen']&&!$pmOpen['bereit'],'direct PM missing modules');

// Rank is read from the personnel record; a promotion never changes training rights.
$trainer=['rang'=>'Polizeiobermeister','personal_rang'=>'Polizeihauptmeister','funktion'=>'Ausbilder auf Probe','gewicht'=>0.5,'kompetenzen'=>'["PM.1"]'];
$live=IDV\ausbildungTrainerAktuellerRang($trainer);
checkAus($live['rang']==='Polizeihauptmeister'&&$live['rang_synchronisiert']===true,'current personnel rank overrides snapshot');
checkAus($live['funktion']===$trainer['funktion']&&$live['gewicht']===$trainer['gewicht']&&$live['kompetenzen']===$trainer['kompetenzen'],'promotion leaves training role and permissions unchanged');
$live=IDV\ausbildungTrainerAktuellerRang(array_replace($trainer,['personal_rang'=>null]));
checkAus($live['rang']==='Polizeiobermeister'&&$live['rang_synchronisiert']===false,'unlinked trainer keeps labelled snapshot');
checkAus(str_contains(IDV\ausbildungTrainerRangJoin(),'h.zeit>=u.erstellt'),'reused DN guarded');

// Shared module permissions for bootstrap, participant selection and room creation.
$active=['PM.0','PM.1','PK.1','WB'];
checkAus(IDV\ausbildungUnterrichtsCodes(true,null,$active)===$active,'lead all active modules');
checkAus(IDV\ausbildungUnterrichtsCodes(false,null,$active)===[],'missing profile does not grant modules');
checkAus(IDV\ausbildungUnterrichtsCodes(false,['kompetenzen'=>'[]'],$active)===[],'empty competencies do not grant modules');
checkAus(IDV\ausbildungUnterrichtsCodes(false,['kompetenzen'=>'{"PM.1":true}'],$active)===[],'malformed competencies fail closed');
checkAus(IDV\ausbildungUnterrichtsCodes(false,['kompetenzen'=>'["PM.1","PM.1","PK.2"]'],$active)===['PM.1'],'only assigned active modules, no duplicates');
checkAus(IDV\ausbildungUnterrichtsCodes(false,['kompetenzen'=>'["PK.1","WB"]'],$active)===['PK.1','WB'],'regular trainer PK and WB permissions');

require_once dirname(__DIR__).'/php/AusbildungStatistik.php';
$lesson=static fn($id,$code,$s,$name='Muster')=>['aktion'=>"Unterrichtssitzung $id beendet; Dauer $s s ($code); Teilnehmer: DN 4 · $name; Thema: Verkehr; Einladungsplatz belegt"];
$durations=IDV\ausbildungStatistikDauer([
    $lesson(1,'PM.1',600),$lesson(2,'PM.1',1200),$lesson(3,'PK.1',3600),
    $lesson(3,'PK.1',3600),$lesson(4,'PM.1',5,'Testperson'),
    ['aktion'=>'Unterrichtssitzung 5 beendet; Kein Beitritt erfasst']
],['PM.1'=>'Funk','PK.1'=>'Leitung']);
checkAus($durations['anzahl']===3 && $durations['schnitt']===1800 && $durations['ohneDauer']===1,'weighted mean, missing measurements and duplicates');
checkAus($durations['module'][1]['schnitt']===900 && $durations['module'][1]['min']===600 && $durations['module'][1]['max']===1200,'module duration');
checkAus(IDV\ausbildungStatistikDauer([],[])['schnitt']===null,'no fictitious zero average');
