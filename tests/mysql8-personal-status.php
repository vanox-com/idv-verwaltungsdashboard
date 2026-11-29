<?php
declare(strict_types=1);
require dirname(__DIR__).'/php/Personnel.php';
require dirname(__DIR__).'/php/Bootstrap.php';

foreach(['Aktiv','Abgemeldet','Inaktiv','Suspendiert','Gekündigt','freihalten'] as $status){
  if(!IDV\personnelStatusAllowed($status))
      throw new RuntimeException('Legitimate personnel status rejected: '.$status);
}
foreach(['Hauptberuf','Nebenberuf','',null,'Aktiv ','frei'] as $bad){
  if(IDV\personnelStatusAllowed($bad))
      throw new RuntimeException('Employment or malformed label accepted as personnel status');
}
if(IDV\personnelStatusAllowed('Gekündigt',true))
    throw new RuntimeException('New personnel cannot be immediately terminated');
if(!IDV\personnelStatusAllowed('Aktiv',true))
    throw new RuntimeException('Active personnel creation blocked');

$plan=['tage'=>['10.11.2026','17.11.2026'],'personen'=>[]];
$mark=['personalnummer'=>48,'vorname'=>'Mark','nachname'=>'Clark',
       'status'=>'Aktiv','eintrittsdatum'=>'2026-11-10'];
$rows=IDV\routineRoster($plan,[$mark]);
if(count($rows)!==1||(int)$rows[0]['nr']!==48||
   $rows[0]['vorname']!=='Mark'||$rows[0]['nachname']!=='Clark'||
   $rows[0]['anwesend']!==[null,null]||$rows[0]['_aktuell']!==true)
    throw new RuntimeException('Active Mark Clark missing from MySQL/PHP routine roster');
$invalid=$mark;
$invalid['status']='Hauptberuf';
if(IDV\routineRoster($plan,[$invalid])!==[])
    throw new RuntimeException('Invalid status was incorrectly interpreted as active');
echo "PHP personnel status whitelist and auto routine participant DN48 OK\n";

$former=['status'=>'Gekündigt','administrativ_geloescht_am'=>null];
$reserved=['status'=>'freihalten','administrativ_geloescht_am'=>null];
$deleted=['status'=>'Aktiv','administrativ_geloescht_am'=>'2026-11-29 12:00:00'];
$cases=[
 [null,[],false,null],
 [$former,[],true,null],
 [$former,[],false,'kuendigung'],
 [$former,['Polizeirat'],true,null],
 [$former,['Administrator'],true,'login'],
 [$reserved,[],false,null],
 [$reserved,['Polizeirat'],false,'login'],
 [$deleted,[],false,null],
 [null,['Polizeirat'],false,'login'],
 [['status'=>'unklar','administrativ_geloescht_am'=>null],[],false,'status']
];
foreach(['Aktiv','Abgemeldet','Inaktiv','Suspendiert'] as $status)
 $cases[]=[['status'=>$status,'administrativ_geloescht_am'=>null],[],true,'aktiv'];
foreach($cases as [$person,$roles,$confirmed,$expected])
 if(IDV\dnReuseBlock($person,$roles,$confirmed)!==$expected)
    throw new RuntimeException('Unexpected free DN decision: '.json_encode([$person,$roles,$confirmed,$expected]));
echo "Shared free DN decision cases OK\n";

$person=['personalnummer'=>56,'vorname'=>'Test','nachname'=>'Alt','eintrittsdatum'=>'2026-11-01','geburtsdatum'=>'2000-01-01','status'=>'Gekündigt'];
$record=['personalnummer'=>56,'vorname'=>'Test','nachname'=>'Alt','eintritt'=>'2026-11-01','erfasst_am'=>'2026-11-28 15:00:00.000000','personal_snapshot'=>['personal'=>$person]];
$cases=[
 [$record,null,true],
 [$record,'2026-11-27 00:00:00.000000',true],
 [$record,'2026-11-29 00:00:00.000000',false],
 [array_replace($record,['personalnummer'=>57]),null,false],
 [array_replace($record,['nachname'=>'Andere']),null,false],
 [array_replace($record,['eintritt'=>'2026-10-01']),null,false],
 [array_replace($record,['personal_snapshot'=>['ruecknahme'=>['am'=>'2026-11-29']]]),null,false],
 [array_replace($record,['personal_snapshot'=>json_encode($record['personal_snapshot'])]),null,true],
 [array_replace($record,['personal_snapshot'=>'invalid']),null,false],
 [array_replace($record,['erfasst_am'=>'']),null,false],
 [array_replace($record,['personal_snapshot'=>['personal'=>array_replace($person,['geburtsdatum'=>'2001-01-01'])]]),null,false]
];
foreach($cases as [$case,$last,$expected])
 if(IDV\dnTrashTerminationMatches($person,$case,$last)!==$expected)
    throw new RuntimeException('Unexpected archived termination identity decision: '.json_encode([$case,$last,$expected]));
echo "Trash termination matching and reused DN protection OK\n";
