<?php
declare(strict_types=1);
namespace IDV;

require_once __DIR__.'/PruefungenKIConfig.php';

// Separate provider configuration: does not replace the exam Groq connection.
const PDV_OPENAI_OPTION='idv_pdv_openai_secret_v1';
const PDV_OPENAI_MODEL='gpt-6-luna';
function pdvAiValidKey(string $key): bool {return preg_match('/^sk-[A-Za-z0-9_-]{16,480}$/D',$key)===1;}
function pdvAiEncrypt(string $key,string $master): string {
    $iv=random_bytes(12);$tag='';
    $cipher=openssl_encrypt($key,'aes-256-gcm',$master,OPENSSL_RAW_DATA,$iv,$tag,PDV_OPENAI_OPTION,16);
    if($cipher===false)throw new \RuntimeException('Verschlüsselung fehlgeschlagen.');
    return base64_encode($iv.$tag.$cipher);
}
function pdvAiDecrypt(string $encoded,string $master): string {
    $raw=base64_decode($encoded,true);
    if($raw===false||strlen($raw)<29)throw new \RuntimeException('Ungültige Konfiguration.');
    $key=openssl_decrypt(substr($raw,28),'aes-256-gcm',$master,OPENSSL_RAW_DATA,substr($raw,0,12),substr($raw,12,16),PDV_OPENAI_OPTION);
    if(!is_string($key)||!pdvAiValidKey($key))throw new \RuntimeException('Ungültige Konfiguration.');
    return $key;
}
function pdvAiConnection(): array {
    $saved=pdvOption(PDV_OPENAI_OPTION);
    if($saved!==null){
        if(!is_string($saved['cipher']??null))throw new \RuntimeException('OpenAI-Verbindung ungültig.');
        return ['provider'=>'OpenAI','model'=>PDV_OPENAI_MODEL,'key'=>pdvAiDecrypt($saved['cipher'],examAiKeyFile(false)),'url'=>'https://api.openai.com/v1/chat/completions'];
    }
    return ['provider'=>'GroqCloud','model'=>'openai/gpt-oss-120b','key'=>examAiKey(),'url'=>'https://api.groq.com/openai/v1/chat/completions'];
}
function pdvAiStatus(array $u): array {
    $admin=($u['rolle']??'')==='Administrator';
    try{$c=pdvAiConnection();return ['provider'=>$c['provider'],'model'=>$c['model'],'ready'=>$c['key']!==''&&function_exists('curl_init'),'admin'=>$admin,'openai'=>$c['provider']==='OpenAI'];}
    catch(\Throwable $e){return ['provider'=>'Nicht verfügbar','model'=>'','ready'=>false,'admin'=>$admin,'openai'=>true];}
}
function pdvAiProviderError(string $provider,int $code,$raw): never {
    $r=is_string($raw)?json_decode($raw,true):null;$error=(string)($r['error']['code']??'');
    if($code===429){
        if($provider==='OpenAI'&&in_array($error,['insufficient_quota','billing_hard_limit_reached'],true))fail(429,'OpenAI-API-Guthaben oder Abrechnungslimit erreicht. Bitte API-Abrechnung prüfen.');
        fail(429,$provider.'-Nutzungslimit erreicht. Bitte später erneut versuchen.');
    }
    if(in_array($code,[401,403],true))fail(503,$provider.'-API-Schlüssel oder Projektberechtigung prüfen.');
    if($code===404)fail(503,'KI-Modell im API-Projekt nicht verfügbar.');
    fail(502,$provider.'-Anfrage fehlgeschlagen (HTTP '.$code.').');
}
function pdvAiRequest(array $connection,array $payload): array {
    if(!function_exists('curl_init')||$connection['key']==='')fail(503,'KI-Verbindung noch nicht eingerichtet.');
    $c=curl_init($connection['url']);
    curl_setopt_array($c,[CURLOPT_POST=>true,CURLOPT_RETURNTRANSFER=>true,CURLOPT_HTTPHEADER=>['Authorization: Bearer '.$connection['key'],'Content-Type: application/json'],CURLOPT_POSTFIELDS=>pdvJson($payload),CURLOPT_CONNECTTIMEOUT=>8,CURLOPT_TIMEOUT=>45,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2]);
    $raw=curl_exec($c);$code=(int)curl_getinfo($c,CURLINFO_HTTP_CODE);curl_close($c);
    return [$code,$raw];
}
function pdvAiConfigEndpoint(array $u,string $method): never {
    if($method==='GET')respond(200,pdvAiStatus($u));
    if($method!=='POST')fail(405,'Nicht erlaubt.');
    if(($u['rolle']??'')!=='Administrator')fail(403,'Nur Administratoren verwalten die KI-Verbindung.');
    if(!secureRequest())fail(403,'API-Schlüssel dürfen nur über HTTPS übertragen werden.');
    $b=body();$action=$b['action']??'';
    if($action==='remove'){
        sql('DELETE FROM system_optionen WHERE schluessel=?',[PDV_OPENAI_OPTION]);
        auditAction($u,'OpenAI-Verbindung des Streifenpartners entfernt');
        respond(200,pdvAiStatus($u));
    }
    if($action!=='save')fail(400,'Unbekannte Aktion.');
    $key=$b['apiKey']??null;if(!is_string($key)||!pdvAiValidKey(trim($key)))fail(400,'Gültigen OpenAI-API-Schlüssel eingeben (sk-…).');
    $key=trim($key);
    if(!function_exists('curl_init')||!function_exists('openssl_encrypt'))fail(503,'PHP-curl oder OpenSSL fehlt.');
    $lock='idv_pdv_openai_config';$got=sql('SELECT GET_LOCK(?,0) AS ok',[$lock]);if((int)($got[0]['ok']??0)!==1)fail(429,'Verbindungsprüfung läuft bereits.');
    try{
        // Explicit admin action; synthetic test only. No RP or personnel data.
        $c=['provider'=>'OpenAI','key'=>$key,'url'=>'https://api.openai.com/v1/chat/completions'];
        [$code,$raw]=pdvAiRequest($c,['model'=>PDV_OPENAI_MODEL,'reasoning_effort'=>'none','max_completion_tokens'=>64,'store'=>false,'messages'=>[['role'=>'user','content'=>'Antworte nur mit OK.']],'response_format'=>['type'=>'json_schema','json_schema'=>['name'=>'connection_test','strict'=>true,'schema'=>['type'=>'object','properties'=>['status'=>['type'=>'string']],'required'=>['status'],'additionalProperties'=>false]]]]);
        if($code!==200||!is_string($raw))pdvAiProviderError('OpenAI',$code,$raw);
        $test=json_decode($raw,true);$choice=$test['choices'][0]??[];$out=json_decode((string)($choice['message']['content']??''),true);
        if(($choice['finish_reason']??'')!=='stop'||!is_string($out['status']??null))fail(502,'OpenAI-Modelltest lieferte keine vollständige Antwort.');
        try{$cipher=pdvAiEncrypt($key,examAiKeyFile(true));}catch(\Throwable $e){fail(503,'Privater KI-Schlüsselspeicher nicht verfügbar.');}
        pdvSet(PDV_OPENAI_OPTION,['cipher'=>$cipher]);auditAction($u,'OpenAI-Verbindung für Streifenpartner eingerichtet');
    }finally{sql('SELECT RELEASE_LOCK(?)',[$lock]);}
    respond(200,pdvAiStatus($u));
}
