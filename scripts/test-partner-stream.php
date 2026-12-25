<?php
declare(strict_types=1);
require_once __DIR__.'/../php/Pdv.php';
$source=['Q1'=>['kind'=>'rule','document'=>'PDV','section'=>'§ 7','text'=>"Die Meldung ist\nverpflichtend."]];
$part=['id'=>'Q1','quote'=>'Die Meldung ist verpflichtend.','text'=>'Du musst das gemäß § 7 melden.'];
function verifyPart(bool $ok):void {if(!$ok)throw new RuntimeException('Invalid streaming result');}
verifyPart(IDV\pdvPartnerPart($part,$source)['related']['document']==='PDV');
foreach(['id'=>'Q2','quote'=>'Das ist nicht belegt.','text'=>'Das regelt § 70.'] as $k=>$v)
    verifyPart(IDV\pdvPartnerPart([$k=>$v]+$part,$source)===null);
$buffer='';$parts=[];
$expected=[$part,['text'=>'Änderung } innerhalb einer Zeichenkette']+$part];
foreach(str_split(IDV\pdvJson($expected),3) as $chunk){
    IDV\pdvReadParts($chunk,$buffer,static function($p)use(&$parts){$parts[]=$p;});
}
verifyPart($expected===$parts && $buffer===']');
echo "PASS: server stream and evidence checks\n";

$ban=['id'=>'Q2','document'=>'PDV','kind'=>'rule','section'=>'§ 9','text'=>'Die Weitergabe der Dienstwaffe ist verboten.'];
verifyPart(IDV\pdvPartnerPart(['id'=>'Q2','quote'=>$ban['text'],'text'=>'Die Weitergabe der Dienstwaffe ist erlaubt.'],['Q2'=>$ban])===null);
verifyPart(IDV\pdvPartnerPart(['id'=>'Q2','quote'=>$ban['text'],'text'=>'Dir drohen 500 Euro.'],['Q2'=>$ban])===null);
$related=[
    ['document'=>'PDV','section'=>'§ 1','quote'=>'Der Parkplatz ist abgesperrt.'],
    ['document'=>'PDV','section'=>'§ 9','quote'=>$ban['text']]
];
$reply=IDV\pdvPartnerReply('Dienstwaffe','leonie',$related,[],'Dienstwaffe',$used);
verifyPart(count($used['related'])===1 && $used['related'][0]['section']==='§ 9' && $used['related'][0]['quote']===$ban['text']);
IDV\pdvPartnerReply('Hallo','guenther',$related,[],'Hallo',$used);
verifyPart(!$used['related']&&!$used['training']);

$question='Welche Vorschriften betreffen eine unzulässige Durchsuchung?';
verifyPart(IDV\pdvSearchTarget($question)==='person');
verifyPart(IDV\pdvSearchTarget('Wann darf ich eine Person durchsuchen?')==='person');
verifyPart(IDV\pdvSearchTarget('Durchsuchung einer Wohnung')==='rooms');
verifyPart(IDV\pdvSearchTarget('Wann darf ich ein Fahrzeug durchsuchen?')==='vehicle');
$docs=[
 ['title'=>'StPO','text'=>"§ 20 Räume\nBei Personen, die einer Straftat,\nHehlerei oder Datenhehlerei verdächtig sind, ist eine Durchsuchung der Räume geregelt."],
 ['title'=>'HGBOS','text'=>"§ 17 Durchsuchungen\t10\n§ 17 Durchsuchungen\n(1.) Eine Person darf durchsucht werden, wenn\nNr. 4 sie unmittelbar zuvor vor der Exekutive geflohen ist,\nNr. 5 sie an einem behördlich eingerichteten Checkpoint kontrolliert wird,\n(2.) Ein Fahrzeug darf durchsucht werden, wenn\nNr. 1 die Voraussetzungen gegeben sind.\n(3.) Durchsuchungsbeschluss\nIn Fällen ohne Dringlichkeit, die nicht von den Nummern für Personen und Fahrzeuge abgedeckt sind, ist ein Durchsuchungsbefehl verpflichtend."]
];
$hits=IDV\pdvSearchClauses($docs,'person');
verifyPart(array_column($hits,'section')===['§ 17 Abs. 1','§ 17 Abs. 3']);
verifyPart(!str_contains($hits[0]['text'],'Fahrzeug'));
$parts=IDV\pdvSearchConversation('person',$question,$hits,'guenther');
verifyPart(count($parts)===2 && str_contains($parts[0]['text'],'Checkpoint') && str_contains($parts[1]['text'],'Durchsuchungsbefehl'));
verifyPart(IDV\pdvSearchClauses([$docs[0]],'person')===[]);
verifyPart(IDV\pdvSearchClauses($docs,'vehicle')[0]['section']==='§ 17 Abs. 2');
verifyPart(str_starts_with(IDV\pdvPartnerExcerpt($docs[0]['text'],'Durchsuchung'),'Bei Personen'));
