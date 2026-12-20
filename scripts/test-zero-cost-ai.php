<?php
declare(strict_types=1);
namespace IDV;
// Isolate the encrypted key fixture from any installed panel configuration.
$tmp=sys_get_temp_dir().'/idv-groq-'.bin2hex(random_bytes(6));
mkdir($tmp.'/php',0700,true);mkdir($tmp.'/private',0700);
foreach(['PdvAiConfig','PruefungenKIConfig','PruefungenKI'] as $name)copy(__DIR__.'/../php/'.$name.'.php',$tmp.'/php/'.$name.'.php');
register_shutdown_function(static function()use($tmp){foreach(['php','private'] as $d){foreach(glob($tmp.'/'.$d.'/*') as $file)unlink($file);rmdir($tmp.'/'.$d);}rmdir($tmp);});
require_once $tmp.'/php/PdvAiConfig.php';
require_once $tmp.'/php/PruefungenKI.php';
require_once __DIR__.'/../php/PdvVoice.php';
function fail(int $status,string $msg): never {throw new \RuntimeException($msg,$status);}
function check(bool $ok,string $label): void {if(!$ok)throw new \RuntimeException($label);}
function rejects(callable $fn,int $code): void {try{$fn();}catch(\RuntimeException $e){check($e->getCode()===$code,'expected rejection');return;}throw new \RuntimeException('Expected blocked request');}
function sql($query,$params=[]){
    global $stored;
    if(str_starts_with($query,'SELECT werte'))return $stored?[['werte'=>$stored]]:[];
    if(str_starts_with($query,'INSERT INTO system_optionen')){$stored=$params[1];return [];}
    if(str_starts_with($query,'DELETE FROM system_optionen')){if(in_array(EXAM_AI_OPTION,$params,true))$stored=null;return [];}
    throw new \RuntimeException('Unexpected SQL');
}
function pruefungImportAdmin($u){return $u['rolle']==='Administrator';}
function secureRequest(){return true;}
function body(){return $GLOBALS['request'];}
function auditAction(...$args){}
function respond($code,$data): never {$GLOBALS['response']=$data;throw new \RuntimeException('response',$code);}
function pruefungJson($v){return json_encode($v,JSON_THROW_ON_ERROR);}
function curl_init($url){check($url==='https://api.groq.com/openai/v1/chat/completions','Groq only');$GLOBALS['calls']++;return true;}
function curl_setopt_array($c,$opts){$GLOBALS['payload']=json_decode($opts[CURLOPT_POSTFIELDS],true);return true;}
function curl_exec($c){return json_encode(['choices'=>[['finish_reason'=>'stop','message'=>['content'=>json_encode(['punkte'=>2.5,'begruendung'=>'Teilpunkte'])]]]]);}
function curl_getinfo($c,$k){return $GLOBALS['http'];}
function curl_close($c){}
$admin=['rolle'=>'Administrator'];$calls=0;$http=200;$stored=null;
check(!examAiStatus()['bereit']&&!examAiStatus()['gespeichert'],'no key');
$master=random_bytes(32);file_put_contents($tmp.'/private/exam-groq-v1.key',bin2hex($master));
$key='gsk_'.bin2hex(random_bytes(16));$stored=json_encode(['cipher'=>examAiEncrypt($key,$master)]);
check(examAiStatus()['gespeichert']&&examAiKey()===''&&!examAiStatus()['bereit'],'legacy key inactive until confirmed');
$request=['aktion'=>'speichern','apiKey'=>''];
rejects(fn()=>examAiConfigEndpoint($admin,'POST'),400);
$request['freeConfirmed']=true;
rejects(fn()=>examAiConfigEndpoint(['rolle'=>'Polizeirat'],'POST'),403);
check($calls===0,'no unapproved calls');
rejects(fn()=>examAiConfigEndpoint($admin,'POST'),200);
check($calls===1&&examAiConnection()['key']===$key&&!str_contains(json_encode($response),$key)&&!str_contains($stored,$key),'private reuse');
check($response['bereit']&&$payload['model']==='openai/gpt-oss-120b','tested');
$question=['punkte'=>5,'titel'=>'Wann?','muster'=>'Vor der Befragung','kandidat'=>'DO_NOT_SEND'];
$grade=pruefungKiVorschlag($question,'Bevor befragt wird',$key,[['aehnlichkeit'=>0.85,'finale_punkte'=>3]]);
check($grade['punkte']===2.5&&!str_contains(json_encode($payload),'DO_NOT_SEND')&&str_contains(json_encode($payload),'bewertungsreferenzen'),'partial points, privacy, context');
$http=429;rejects(fn()=>pruefungKiVorschlag($question,'Text',$key),429);
check($calls===3,'no paid fallback');
$request=['action'=>'remove'];rejects(fn()=>pdvAiConfigEndpoint($admin,'POST'),200);
check(examAiKey()===$key&&pdvAiConnection()['key']===''&&pdvAiStatus($admin)['zeroCost'],'partner isolated');
rejects(fn()=>pdvAiRequest([],[]),403);
rejects(fn()=>pdvVoiceEndpoint([],'POST'),410);
$request=['aktion'=>'entfernen'];rejects(fn()=>examAiConfigEndpoint($admin,'POST'),200);
check(examAiKey()==='','removed');
echo "PASS: Groq opt-in, legacy encrypted key, limits, partial credits, isolation.\n";
