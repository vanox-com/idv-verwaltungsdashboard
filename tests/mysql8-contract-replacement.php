<?php
declare(strict_types=1);
require dirname(__DIR__).'/php/Personnel.php';
require dirname(__DIR__).'/php/GoogleDocuments.php';
require dirname(__DIR__).'/php/Documents.php';
function verify(bool $ok,string $label): void {if(!$ok)throw new RuntimeException($label);}
$p=['personalnummer'=>56,'vorname'=>'Example','nachname'=>'Officer','geburtsdatum'=>'2000-01-01','eintrittsdatum'=>'2026-01-01','dienstgrad'=>'Polizeimeister','arbeitsvertrag'=>'Alt','arbeitsvertrag_url'=>'https://docs.google.com/document/d/old/edit'];
verify(IDV\documentContractType($p)==='nebenvertrag','DN56');
verify(IDV\documentContractType(array_replace($p,['personalnummer'=>50]))==='nebenvertrag','DN50');
verify(IDV\documentContractType(array_replace($p,['personalnummer'=>25]))==='hauptvertrag','DN25');
verify(IDV\documentContractType(array_replace($p,['personalnummer'=>25,'dienstgrad'=>'Polizeimeisteranwärter']))==='pmavertrag','PMA');
$stamp=IDV\documentContractStamp($p);
foreach(['personalnummer','vorname','nachname','geburtsdatum','eintrittsdatum','dienstgrad','arbeitsvertrag','arbeitsvertrag_url','administrativ_geloescht_am'] as $field)
    verify($stamp!==IDV\documentContractStamp(array_replace($p,[$field=>'changed'])),'Changed '.$field);
verify($stamp===IDV\documentContractStamp(array_replace($p,['handy'=>'changed'])),'Unrelated edit');
verify(IDV\permittedDocument(['pers'=>1],'arbeitsvertrag_alt',1),'Old contract archive readable');
verify(!IDV\permittedDocument(['pers'=>2],'arbeitsvertrag_alt',2),'No generation of old contract');
verify(!IDV\permittedDocument(['pers'=>0],'arbeitsvertrag_alt',1),'Archive permission');
echo "Contract replacement identity and permission checks OK\n";
