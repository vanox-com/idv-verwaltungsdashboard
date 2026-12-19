<?php
declare(strict_types=1);
namespace IDV;
require_once __DIR__.'/../php/Pdv.php';
function verify(bool $condition,string $message): void {if(!$condition)throw new \RuntimeException($message);}
$registry=['sources'=>[
 ['title'=>'Öffentliches Gesetz','url'=>'https://docs.google.com/document/d/abc123/edit','text'=>'nicht für die Veröffentlichung'],
 ['title'=>'Doppelt','url'=>'https://docs.google.com/document/d/abc123/edit?tab=t.0','text'=>'privat'],
 ['title'=>'Privater Import','url'=>'','text'=>'vertraulich'],
 ['title'=>'Fremdserver','url'=>'https://example.com/document/d/abc123','text'=>'vertraulich'],
 ['title'=>'Zweite Quelle','url'=>'https://docs.google.com/document/d/xyz987/edit','text'=>'nicht veröffentlichen'],
 ['title'=>'Kleiderordnung','url'=>PDV_DRESS_URL,'text'=>'separate Ansicht'],
]];
$items=pdvPublicCandidates('laws',$registry);
verify(count($items)===2,'Only unique Google Docs URLs in the law collection');
verify(!array_key_exists('text',$items[0]),'Stored private imports cannot leak');
$payload=pdvPublicDocPayload($items,['texts'=>[0=>'§1 Google export']],time());
verify(count($payload['documents'])===1&&$payload['unavailable']===1,'Only checked exports exposed');
verify($payload['documents'][0]['text']==='§1 Google export','Original export preserved');
verify(!str_contains(pdvJson($payload),'vertraulich')&&!str_contains(pdvJson($payload),'nicht für die Veröffentlichung'),'No private cached text');
verify(count(pdvPublicCandidates('dress',[]))===1,'Fixed clothing source');
verify(pdvPublicDocPayload($items,['texts'=>[]],time())['documents']===[],'Failed sources never fall back to private stored content');
echo "PASS: public source allowlist, duplicate handling, no private text fallback, fixed clothing source.\n";
