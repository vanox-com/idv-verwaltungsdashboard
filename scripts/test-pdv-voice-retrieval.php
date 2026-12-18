<?php
declare(strict_types=1);
namespace IDV;
require_once __DIR__.'/../php/Pdv.php';
require_once __DIR__.'/../php/PdvVoice.php';
function check(bool $ok,string $label): void {if(!$ok)throw new \RuntimeException($label);}
$docs=[['title'=>'Fiktive PDV','text'=>"§ 1. Dienstinventar\nDienstlich ausgegebene Ausrüstung darf nicht an unbefugte Dritte überlassen werden.\n§ 2 Dienstzeiten\nDie Dienstzeit ist zu dokumentieren."],['title'=>'Fiktives Gesetz','text'=>"Art. 4. Waffen\nDie Weitergabe von Schusswaffen ist nur mit einer RP-Berechtigung möglich."]];
$hits=pdvEvidence('ich habe gestern gesehen wie ein kollege einem zivilisten seine dienstwaffe verkauft hat',$docs);
check(count($hits)>=3,'punctuated headings and one-line text');
check($hits[0]['section']==='§ 1'||$hits[0]['section']==='Art. 4','related vocabulary ranks weapon transfer');
check(count(pdvRelatedSources($hits))>=2,'show relevant original passages without claiming guilt');
check(pdvVerifiedQuote("Dienstlich ausgegebene\nAusrüstung darf nicht weitergegeben werden.","Dienstlich ausgegebene Ausrüstung darf nicht weitergegeben werden.")==="Dienstlich ausgegebene\nAusrüstung darf nicht weitergegeben werden.",'whitespace canonicalization preserves original');
check(pdvVerifiedQuote('Keine Weitergabe erlaubt.','Weitergabe ist erlaubt.')===null,'invented quotes rejected');
$text=str_repeat('Das ist ein Text für die Sprachausgabe. ',120);
$parts=pdvVoiceParts($text);check(count($parts)>1&&max(array_map('mb_strlen',$parts))<=700,'bounded speech parts');
$key=random_bytes(32);$now=time()+60;
check(pdvVoiceSign(1,'guenther','Original',$now,$key)!==pdvVoiceSign(2,'guenther','Original',$now,$key),'account binding');
check(pdvVoiceSign(1,'guenther','Original',$now,$key)!==pdvVoiceSign(1,'guenther','Geändert',$now,$key),'text binding');
check(pdvVoiceNormalize('§ 12, Nicht erlaubt!')===pdvVoiceNormalize('Paragraf 12 nicht erlaubt'),'safe formatting normalization');
check(pdvVoiceNormalize('Nicht erlaubt')!==pdvVoiceNormalize('Erlaubt'),'negation preserved');
check(pdvVoiceNormalize('§ 17 Abs. 2')===pdvVoiceNormalize('Paragraf siebzehn Absatz zwei'),'spoken reference numbers');
check(pdvVoiceNormalize('§ 17')!==pdvVoiceNormalize('§ 18'),'different reference rejected');
check(pdvVoiceNormalize('9,5')!==pdvVoiceNormalize('95'),'decimal preserved');
check(pdvVoiceNormalize('-5')!==pdvVoiceNormalize('5'),'minus preserved');
check(pdvVoiceNormalize('12 %')===pdvVoiceNormalize('zwölf Prozent'),'spoken percentages');
$wav=pdvVoiceWav(str_repeat("\0",100));check(substr($wav,0,4)==='RIFF'&&strlen($wav)===144&&substr($wav,36,4)==='data','WAV encoding');
$frame=pdvVoiceFrame('Hallo');check(ord($frame[0])===129&&ord($frame[1])===133,'masked client frame');$mask=substr($frame,2,4);check((substr($frame,6)^substr(str_repeat($mask,2),0,5))==='Hallo','frame payload');
echo "PASS: RP retrieval, original-source verification, signed speech, WAV and WebSocket framing.\n";
