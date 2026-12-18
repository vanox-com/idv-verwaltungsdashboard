<?php
declare(strict_types=1);
namespace IDV;
require_once __DIR__.'/Pruefungen.php';
require_once __DIR__.'/PruefungenKI.php';

function assessmentKiEndpoint(array $u,string $method,int $id): never {
    if($method!=='POST')fail(405,'Nicht erlaubt');
    require_once __DIR__.'/PruefungenKIConfig.php';
    try{$connection=examAiConnection();$key=$connection['key'];}catch(\Throwable $e){fail(503,'KI-Verbindung nicht lesbar. Administrator muss die Verbindung im Prüfungszentrum neu einrichten.');}
    if($key===''||!function_exists('curl_init'))fail(503,'KI noch nicht eingerichtet. Administrator: Assessment Center → KI-Einstellungen.');
    $p=assessmentRow($id);assessmentAccess($p,$u);
    if(!assessmentKorrekturRechte($p,(int)$u['id'],assessmentVerwaltung($u))['erst'])fail(403,'KI-Vorschläge nur während der offenen Korrektur.');
    $b=body();if(($b['revision']??null)!==(int)$p['revision'])fail(409,'Prüfung wurde geändert. Neu laden.');
    $i=$b['frage']??null;$q=pruefungRead($p['fragen']);$answers=pruefungRead($p['antworten']);
    if(!is_int($i)||!isset($q[$i])||$q[$i]['typ']!=='text'||!is_string($answers[$i]??null))fail(400,'Nur Freitextfragen werden per KI vorbewertet.');
    if(!empty($q[$i]['bilder']))fail(422,'Bildfrage bitte manuell bewerten; die KI erhält keine Bilder.');
    // Serialize calls for this reviewer to prevent accidental parallel billing.
    $lock='idv_exam_ai_'.(int)$u['id'];
    $got=sql('SELECT GET_LOCK(?,0) AS ok',[$lock]);if((int)($got[0]['ok']??0)!==1)fail(429,'Ein KI-Vorschlag läuft bereits.');
    require_once __DIR__.'/ExamLearning.php';
    $learning=[];try{$learning=examLearningContext('assessment',$p,$i,$q[$i],$answers[$i]);}catch(\Throwable $e){error_log('IDV assessment learning unavailable');}
    try{$result=pruefungKiVorschlag($q[$i],$answers[$i],$key,$learning,$connection);}finally{sql('SELECT RELEASE_LOCK(?)',[$lock]);}
    $current=assessmentRow($id);if((int)$current['revision']!==(int)$p['revision']||!assessmentKorrekturOffen($current['status']))fail(409,'Prüfung wurde während der KI-Bewertung geändert.');
    try{examLearningRecord('assessment',$p,$i,$q[$i],$answers[$i],$result,$connection,count($learning));}catch(\Throwable $e){error_log('IDV assessment learning metrics unavailable');}
    respond(200,['frage'=>$i,'vorschlag'=>$result+['lernbeispiele'=>count($learning),'modell'=>$connection['model']]]);
}
