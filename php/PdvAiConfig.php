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
// Strict zero-cost mode: external metered providers are unreachable, even with old credentials.
function pdvAiConnection(): array {
    return ['provider'=>'Lokal','model'=>'Regelwerk & Wissensspeicher','key'=>'','url'=>''];
}
function pdvAiStatus(array $u): array {
    return ['provider'=>'Lokal','model'=>'Ollama auf dem eigenen PC','ready'=>false,'admin'=>($u['rolle']??'')==='Administrator','openai'=>false,'zeroCost'=>true,'localModel'=>true];
}
function pdvAiProviderError(string $provider,int $code,$raw): never {fail(403,'Externe KI-Anbieter sind im Null-Kosten-Modus gesperrt.');}
function pdvAiRequest(array $connection,array $payload): array {
    fail(403,'Externe KI-Aufrufe sind im Null-Kosten-Modus gesperrt.');
}
function pdvAiConfigEndpoint(array $u,string $method): never {
    if($method==='GET')respond(200,pdvAiStatus($u));
    if($method!=='POST')fail(405,'Nicht erlaubt.');
    if(($u['rolle']??'')!=='Administrator')fail(403,'Nur Administratoren verwalten die KI-Verbindung.');
    $b=body();
    if(($b['action']??'')==='remove'){
        sql('DELETE FROM system_optionen WHERE schluessel IN (?,?,?)',[PDV_OPENAI_OPTION,EXAM_AI_OPTION,EXAM_AI_LEGACY_OPTION]);
        auditAction($u,'Externe KI-Schlüssel entfernt – Null-Kosten-Modus');
        respond(200,pdvAiStatus($u));
    }
    fail(403,'Kostenpflichtige oder externe KI-Verbindungen sind deaktiviert.');
}
