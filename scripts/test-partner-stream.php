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
