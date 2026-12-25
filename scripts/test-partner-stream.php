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

$first='Welche PDV-Regelungen gelten bei Missachtung einer Weisung?';
$next='und in bezug auf gesetze?';
$docs=[
 ['title'=>'PDV · Version 2','url'=>'/pdv.html','text'=>"§ 12 Ausnahmen\nAusnahmen gelten bei Gefahr im Verzug sowie bei Weisungen der Justiz oder des Leitungsdienstes.\n§14 Verhalten im Dienst\nDen Anordnungen von Vorgesetzten bzw. ranghöheren Beamten gemäß der polizeilichen Hierarchie sowie dem Dienstgruppenleiter ist Folge zu leisten, sofern diese nicht gegen geltendes Recht verstoßen."],
 ['title'=>'StGB','url'=>'stgb','text'=>"§ 30a\nSind mehrere Strafgesetze verletzt, gilt die schwerste Strafe."],
 ['title'=>'HGBOS','url'=>'hgbos','text'=>"§ 15 Handeln auf Anordnung\nEine Anordnung darf nicht befolgt werden, wenn dadurch eine Straftat begangen würde.\nBedenken gegen die Rechtmäßigkeit der Anordnung hat der Vollzugsbeamte dem\nAnordnenden gegenüber vorzubringen, soweit das nach den Umständen möglich ist."]
];
verifyPart(IDV\pdvPartnerSearchQuestion($next,[$first])===$first);
verifyPart(IDV\pdvPartnerSearchQuestion('Und was sagt die PDV?',[$first,$next])===$first);
verifyPart(IDV\pdvPartnerSearchQuestion($next,[])==='');
verifyPart(IDV\pdvOrderQuestion($first) && !IDV\pdvOrderQuestion('Weisung bei Bewährung missachtet'));
$pdv=IDV\pdvOrderEvidence(IDV\pdvPartnerDocuments($docs,$first));
verifyPart(array_column($pdv,'section')===['§ 14']);
$law=IDV\pdvOrderEvidence(IDV\pdvPartnerDocuments($docs,$next));
verifyPart(array_column($law,'section')===['§ 15','§ 15']);
$parts=IDV\pdvOrderConversation($law);
verifyPart(str_contains($parts[0]['text'],'Straftat') && str_contains($parts[1]['text'],'Zweifel'));
foreach($parts as $part)verifyPart(str_contains($docs[2]['text'],$part['related']['quote']));
verifyPart(count(IDV\pdvPartnerModelEvidence($law,[],$docs,$first))===2);
$docs[0]['text']=str_replace('nicht gegen','gegen',$docs[0]['text']);
verifyPart(IDV\pdvOrderEvidence([$docs[0]])===[]);
