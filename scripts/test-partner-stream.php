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
