<?php
declare(strict_types=1);
namespace IDV;
require_once __DIR__.'/../php/PdvAiConfig.php';
require_once __DIR__.'/../php/PruefungenKI.php';
require_once __DIR__.'/../php/PdvVoice.php';
function fail(int $status,string $msg): never {throw new \RuntimeException($msg,$status);}
function check(bool $ok,string $label): void {if(!$ok)throw new \RuntimeException($label);}
function rejects(callable $fn,int $code): void {try{$fn();}catch(\RuntimeException $e){check($e->getCode()===$code,'expected rejection');return;}throw new \RuntimeException('Expected blocked request');}
check(pdvAiConnection()['key']===''&&examAiConnection()['key']===''&&examAiKey()==='','old keys never used');
check(pdvAiStatus(['rolle'=>'Administrator'])['zeroCost']&&examAiStatus()['zeroCost'],'zero-cost status');
rejects(fn()=>pdvAiRequest(['provider'=>'OpenAI','key'=>'old','url'=>'https://api.openai.com'],[]),403);
rejects(fn()=>pdvVoiceEndpoint([],'POST'),410);
$offer=pdvVoiceOffer(['id'=>1],'guenther',['hint'=>'Test']);
check($offer['localOnly']&&$offer['parts']===[],'no external voice ticket');
$q=['punkte'=>5,'muster'=>'Nicht erlaubt.'];
check(pruefungKiVorschlag($q,'Nicht erlaubt.')['punkte']===5.0,'exact model answer');
rejects(fn()=>pruefungKiVorschlag($q,'Erlaubt.'),422);
rejects(fn()=>pruefungKiVorschlag($q,'Nicht erlaubt'),422);
check(pruefungKiVorschlag($q,'Andere Antwort','old',[['wortgleich'=>true,'finale_punkte'=>3]])['punkte']===3.0,'exact final reference');
rejects(fn()=>pruefungKiVorschlag($q,'Andere Antwort','old',[['wortgleich'=>true,'finale_punkte'=>3],['wortgleich'=>true,'finale_punkte'=>4]]),422);
rejects(fn()=>pruefungKiVorschlag($q,'Andere Antwort','old',[['aehnlichkeit'=>1,'finale_punkte'=>3]]),422);
echo "PASS: local-only connections, external API blocked, precise grading and no external voice ticket.\n";
