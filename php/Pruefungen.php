<?php
declare(strict_types=1);
namespace IDV;

const PRUEFUNG_ARTEN=['pm'=>'Polizeimeister – Theorieprüfung','pk'=>'Kommissarprüfung','dgl'=>'DGL – Theorieprüfung','praxis'=>'Polizeimeister – Praxisprüfung'];
function pruefungJson($v): string {return json_encode($v,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);}
function pruefungRead($v): array {return json_decode((string)$v,true,64,JSON_THROW_ON_ERROR);}
function pruefungSchema(): bool {
    $r=sql("SELECT COUNT(*) n FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('ausbildung_pruefung_vorlagen','ausbildung_pruefungen')");
    return (int)$r[0]['n']===2;
}
function pruefungInstall(array $u): never {
    if(($u['rolle']??'')!=='Administrator')fail(403,'Nur Administratoren');
    if((body()['bestaetigung']??null)!=='BACKUP_ERSTELLT_PRUEFUNGEN')fail(400,'Backup bestätigen');
    if(pruefungSchema())respond(200,['ok'=>true]);
    require_once __DIR__.'/DatabaseBackup.php';
    $dbName=(string)db()->query('SELECT DATABASE()')->fetchColumn();$safe=false;
    foreach(backupList() as $entry){
        if(($entry['type']??'')!=='idv'||($entry['database']??'')!==$dbName||!($entry['encrypted']??false))continue;
        $created=strtotime((string)($entry['created']??''));
        if($created===false||time()-$created>86400||$created>time()+300)continue;
        $path=backupFile((string)$entry['id']);
        if(is_file($path)&&hash_equals((string)($entry['sha256']??''),hash_file('sha256',$path))){$safe=true;break;}
    }
    if(!$safe)fail(428,'Zuerst eine aktuelle verschlüsselte Datenbanksicherung unter Administration → Backup-Übersicht erstellen und herunterladen.');
    $file=dirname(__DIR__).'/scripts/mysql/2026-11-25-pruefungszentrum.sql';
    if(!is_readable($file))fail(503,'SQL-Migration fehlt auf dem Hoster');
    $lock=sql("SELECT GET_LOCK('idv_pruefung_schema_v1',10) AS ok");
    if((int)($lock[0]['ok']??0)!==1)fail(503,'Einrichtung läuft bereits');
    try{
        $content=preg_replace('/^--[^\\r\\n]*$/m','',file_get_contents($file));
        foreach(explode(';',$content) as $statement){
            $statement=trim($statement);if($statement==='')continue;
            if(!preg_match('/^CREATE TABLE IF NOT EXISTS ausbildung_pruefung(?:en|_vorlagen)\\s*\\(/D',$statement))throw new \RuntimeException('Unzulässige Prüfungsmigration');
            db()->exec($statement);
        }
    }finally{sql("SELECT RELEASE_LOCK('idv_pruefung_schema_v1')");}
    if(!pruefungSchema())fail(503,'Migration nicht vollständig');
    respond(200,['ok'=>true]);
}
function pruefungText($s,int $max,bool $required=true): string {
    if(!is_string($s)||strlen($s)>$max||($required&&trim($s)===''))fail(400,'Ungültiger Prüfungstext');
    return trim($s);
}
function pruefungNum($v,float $min,float $max): float {
    if(!is_int($v)&&!is_float($v))fail(400,'Numerischer Wert erforderlich');
    if(!is_finite((float)$v)||$v<$min||$v>$max||round((float)$v,2)!=(float)$v)fail(400,'Wert außerhalb der zulässigen Grenzen');
    return (float)$v;
}
function pruefungBild($value,int &$budget): ?string {
    if($value===null||$value==='')return null;
    if(!is_string($value)||strlen($value)>610000||!preg_match('#^data:(image/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$#D',$value,$m))fail(400,'Ungültige Bilddatei');
    $bytes=base64_decode($m[2],true);$info=$bytes===false?false:@getimagesizefromstring($bytes);
    if(!$info||$info['mime']!==$m[1]||$info[0]>6000||$info[1]>6000||strlen($bytes)>450000)fail(400,'Bildformat oder Größe nicht zulässig');
    $budget-=strlen($bytes);if($budget<0)fail(400,'Gesamtbildgröße überschreitet 1 MB');
    return 'data:'.$m[1].';base64,'.base64_encode($bytes);
}
function pruefungVorlage(array $b): array {
    $art=$b['art']??'';if(!is_string($art)||!isset(PRUEFUNG_ARTEN[$art]))fail(400,'Unbekannte Prüfungsart');
    $titel=pruefungText($b['titel']??PRUEFUNG_ARTEN[$art],200);
    $minuten=(int)pruefungNum($b['minuten']??null,$art==='praxis'?0:1,$art==='praxis'?0:480);
    if($minuten!=($b['minuten']??null))fail(400,'Bearbeitungszeit muss eine ganze Minute sein');
    $grenze=pruefungNum($b['grenze']??null,1,100);
    if(($b['bestaetigt']??false)!==true)fail(400,'Vorlage und Bewertungsregeln zuerst fachlich prüfen und bestätigen');
    $fragen=$b['fragen']??null;
    if(!is_array($fragen)||!array_is_list($fragen)||!count($fragen)||count($fragen)>200)fail(400,'1 bis 200 Fragen erforderlich');
    $out=[];$sum=0;$bildBudget=1000000;
    foreach($fragen as $index=>$f){
        $prefix='Frage '.($index+1).': ';
        if(!is_array($f))fail(400,$prefix.'Ungültige Frage');
        $typ=$f['typ']??'';if(!in_array($typ,['single','multiple','text','praxis'],true)||($art==='praxis')!==($typ==='praxis'))fail(400,'Unzulässiger Fragetyp');
        $punkte=pruefungNum($f['punkte']??null,0,1000);$sum+=$punkte;
        $q=['typ'=>$typ,'titel'=>pruefungText($f['titel']??null,12000),'punkte'=>$punkte,'muster'=>pruefungText($f['muster']??'',16000,false),'optionen'=>[],'richtig'=>[]];
        $q['kontext']=pruefungText($f['kontext']??'',16000,false);
        $q['feedback']=pruefungText($f['feedback']??'',16000,false);
        $q['bilder']=[];$q['optionBilder']=[];
        $images=$f['bilder']??[];
        if(!is_array($images)||!array_is_list($images)||count($images)>10)fail(400,'Ungültige Fragenbilder');
        foreach($images as $img){$valid=pruefungBild($img,$bildBudget);if($valid!==null)$q['bilder'][]=$valid;}
        if(in_array($typ,['single','multiple'],true)){
            $opt=$f['optionen']??null;$correct=$f['richtig']??null;
            if(!is_array($opt)||!array_is_list($opt)||count($opt)<2||count($opt)>50||!is_array($correct)||!array_is_list($correct)||($punkte>0&&!count($correct))||($typ==='single'&&count($correct)>1))fail(400,$prefix.'Antwortmöglichkeiten oder Lösung fehlen');
            foreach($opt as $o)$q['optionen'][]=pruefungText($o,3000);
            $ob=$f['optionBilder']??[];
            if(!is_array($ob)||!array_is_list($ob)||($ob&&count($ob)!==count($opt)))fail(400,$prefix.'Antwortbilder passen nicht zu Optionen');
            foreach($opt as $i=>$o)$q['optionBilder'][]=pruefungBild($ob[$i]??null,$bildBudget);
            foreach($correct as $i){if(!is_int($i)||!isset($opt[$i])||in_array($i,$q['richtig'],true))fail(400,$prefix.'Ungültiger Lösungsschlüssel');$q['richtig'][]=$i;}
            sort($q['richtig']);
        }elseif($punkte>0&&$q['muster']==='')fail(400,$prefix.'Musterlösung bzw. Bewertungsmaßstab fehlt');
        $out[]=$q;
    }
    if($sum<=0||$sum>99999)fail(400,'Gesamtpunktzahl muss größer als 0 und höchstens 99999 sein');
    return [$art,$titel,$minuten,$grenze,$out];
}
function pruefungAntworten(array $fragen,$answers): array {
    if(!is_array($answers)||!array_is_list($answers)||count($answers)!==count($fragen))fail(400,'Antwortliste passt nicht zur Prüfung');
    $out=[];
    foreach($fragen as $i=>$q){
        $a=$answers[$i];
        if($q['typ']==='text'){$out[]=pruefungText($a,16000,false);continue;}
        if(!is_array($a)||!array_is_list($a)||($q['typ']==='single'&&count($a)>1))fail(400,'Ungültige Auswahl');
        $seen=[];foreach($a as $v){if(!is_int($v)||!isset($q['optionen'][$v])||in_array($v,$seen,true))fail(400,'Ungültige Auswahl');$seen[]=$v;}sort($seen);$out[]=$seen;
    }
    return $out;
}
function pruefungAuto(array $q,$a): ?float {
    if(!in_array($q['typ'],['single','multiple'],true))return null;
    $a=is_array($a)?$a:[];sort($a);$r=$q['richtig'];sort($r);
    return $a===$r?(float)$q['punkte']:0.0;
}
function pruefungHistorie(array $p,string $aktion,?int $user=null,string $notiz=''): array {
    $h=pruefungRead($p['protokoll']);$h[]=['am'=>gmdate('c'),'aktion'=>$aktion,'user'=>$user,'notiz'=>$notiz];return $h;
}
function pruefungFinalizeExpired(): void {
    sql("UPDATE ausbildung_pruefungen SET status='abgegeben',abgabe_am=ende_am,revision=revision+1 WHERE status='laufend' AND ende_am<=UTC_TIMESTAMP(6)");
}
function pruefungRow(int $id,bool $lock=false): array {
    $r=sql("SELECT p.*,v.art,v.titel,v.minuten,v.grenze,v.fragen FROM ausbildung_pruefungen p JOIN ausbildung_pruefung_vorlagen v ON v.id=p.vorlage_id WHERE p.id=?".($lock?' FOR UPDATE':''),[$id]);
    if(!$r)fail(404,'Prüfung nicht gefunden');return $r[0];
}
// Only the import permission is non-delegable. Template editing uses existing leadership rights.
function pruefungImportAdmin(array $u): bool {
    return ($u['rolle']??'')==='Administrator';
}
function pruefungVerwaltung(array $u): bool {
    return ausbildungVerwaltungsleitung($u);
}
function pruefungBerichtigungStatus(string $status): bool {
    return in_array($status,['abgegeben','erstkorrigiert','zweitkorrigiert','freigegeben'],true);
}
function pruefungBewertung(array $q,$scores): array {
    if(!is_array($scores)||!array_is_list($scores)||count($scores)!==count($q))fail(400,'Alle Fragen bewerten');
    $result=[];$total=0;
    foreach($q as $i=>$f){
        $s=$scores[$i];if(!is_array($s))fail(400,'Bewertung fehlt');
        $points=pruefungNum($s['punkte']??null,0,(float)$f['punkte']);
        $total+=$points;$result[]=['punkte'=>$points,'notiz'=>pruefungText($s['notiz']??'',4000,false)];
    }
    return [$result,round($total,2)];
}
function pruefungPraxisErsteller(array $p): int {
    $history=is_array($p['protokoll']??null)?$p['protokoll']:pruefungRead($p['protokoll']??'[]');
    $first=$history[0]??[];
    return in_array($first['aktion']??'',['Praxisprüfung angelegt','erstellt'],true)?(int)($first['user']??0):0;
}
// Archive is independent of release: theory transfers continue using status=freigegeben.
function pruefungArchivInfo(array $p,?int $now=null): array {
    $status=$p['status'];$now=$now??time();
    $out=['archiviert'=>$status==='annulliert','archivAb'=>null,'archiviertAm'=>null];
    if($status!=='freigegeben')return $out;
    $history=is_array($p['protokoll']??null)?$p['protokoll']:pruefungRead($p['protokoll']??'[]');
    foreach(array_reverse($history) as $entry){
        $action=$entry['aktion']??'';
        if(!in_array($action,['archivieren','freigabe','abschliessen'],true))continue;
        $stamp=is_string($entry['am']??null)?strtotime($entry['am']):false;
        if($action==='archivieren'){
            $out['archiviert']=true;$out['archiviertAm']=$stamp===false?null:gmdate('c',$stamp);return $out;
        }
        if($stamp!==false&&$stamp<=$now){
            $deadline=$stamp+86400;$out['archivAb']=gmdate('c',$deadline);
            $out['archiviert']=$now>=$deadline;
            if($out['archiviert'])$out['archiviertAm']=$out['archivAb'];
            return $out;
        }
        break;
    }
    // Legacy records without a trustworthy release timestamp remain archived.
    $out['archiviert']=true;return $out;
}
// Store only inactive markers in the existing system options table. Questions remain immutable.
function pruefungVorlageAktiv(int $id): bool {
    return !sql('SELECT 1 FROM system_optionen WHERE schluessel=?',['exam_template_inactive_'.$id]);
}
function pruefungVorlageStatusDarf(array $u): bool {
    return ($u['rolle']??'')==='Administrator';
}
function pruefungVorlageLoeschenDarf(array $u,int $verwendungen): bool {
    return ($u['rolle']??'')==='Administrator'&&$verwendungen===0;
}
function pruefungLoeschenDarf(array $u,array $p,?int $now=null): bool {
    return ($u['rolle']??'')==='Administrator'
        &&($p['status']??'')==='annulliert'
        &&($p['art']??'')!=='praxis'
        &&empty($p['start_am'])&&empty($p['abgabe_am']);
}
function pruefungPraxisUebergeben(array $p): bool {
    $history=is_array($p['protokoll']??null)?$p['protokoll']:pruefungRead($p['protokoll']??'[]');
    foreach($history as $entry)if(($entry['aktion']??'')==='praxis_uebergeben')return true;
    return false;
}
function pruefungSichtbar(array $p,int $uid,bool $leitung): bool {
    if($leitung)return true;
    if(pruefungArchivInfo($p)['archiviert'])return false;
    // Before the first transfer, the creator may also read the exam. After
    // a transfer, visibility follows the current examiner, not the original actor.
    if(($p['art']??'')==='praxis'&&pruefungPraxisUebergeben($p))return $uid>0&&$uid===(int)$p['erst'];
    if($p['status']==='freigegeben')return $uid>0&&($uid===(int)$p['erst']||$uid===(int)$p['zweit']||$uid===pruefungPraxisErsteller($p));
    if(($p['art']??'')==='praxis')return $uid>0&&($uid===(int)$p['erst']||$uid===pruefungPraxisErsteller($p));
    return ((int)$p['erst']===$uid&&in_array($p['status'],['bereit','laufend','abgegeben'],true))
        ||((int)$p['zweit']===$uid&&$p['status']==='erstkorrigiert');
}
// Keep actual reviewers in the audit trail, independently of the planned assignment.
function pruefungErstBearbeiter(array $p): int {
    $history=is_array($p['protokoll']??null)?$p['protokoll']:pruefungRead($p['protokoll']??'[]');
    foreach(array_reverse($history) as $entry){
        if(($entry['aktion']??'')==='korrektur'&&isset($entry['bewertung'])&&($entry['stufe']??'erst')==='erst'&&(int)($entry['user']??0)>0)return (int)$entry['user'];
    }
    return (int)$p['erst'];
}
/** Handoff is explicit and must never resolve to the actual first reviewer. */
function pruefungZweitZielGueltig($target,int $firstActor,int $assignedFirst): bool {
    return is_int($target)&&$target>0&&$target!==$firstActor&&$target!==$assignedFirst;
}
function pruefungRueckgabeZuteilung(array $p,int $returner): array {
    return ['erst'=>pruefungErstBearbeiter($p),'zweit'=>$returner];
}
/** Return to the current first reviewer when already reopened, otherwise to the actual first reviewer. */
function pruefungLeitungRueckgabeZiel(array $p,?callable $eligible=null): int {
    if($eligible===null)return ($p['status']??'')==='abgegeben'?(int)$p['erst']:pruefungErstBearbeiter($p);
    return pruefungRueckgabePlan($p,0,$eligible,true)['erst']??0;
}
function pruefungLeitungAenderungen(array $vorher,array $nachher): array {
    $out=[];
    foreach($nachher as $i=>$value){
        $old=$vorher[$i]??[];
        $before=['punkte'=>isset($old['punkte'])?(float)$old['punkte']:null,'notiz'=>(string)($old['notiz']??'')];
        $after=['punkte'=>(float)$value['punkte'],'notiz'=>(string)($value['notiz']??'')];
        if($before!==$after)$out[]=['frage'=>$i+1,'vorher'=>$before,'nachher'=>$after];
    }
    return $out;
}
function pruefungKorrekturRechte(array $p,int $uid,bool $leitung): array {
    $status=$p['status'];$erst=$status==='abgegeben'&&($leitung||$uid===(int)$p['erst']);
    $zweit=$status==='erstkorrigiert'&&($leitung||$uid===(int)$p['zweit'])&&$uid!==pruefungErstBearbeiter($p);
    return ['erst'=>$erst,'zweit'=>$zweit,'eigeneErstkorrektur'=>$status==='erstkorrigiert'&&$uid===pruefungErstBearbeiter($p)];
}
function pruefungAccess(array $p,array $u): void {
    if(!pruefungSichtbar($p,(int)$u['id'],pruefungVerwaltung($u)))fail(403,'Kein Zugriff auf diese Prüfung.');
}
function pruefungReviewer(int $id): bool {
    if($id<1)return false;
    $r=sql("SELECT id,rolle,dienstnummer,gesperrt,muss_passwort_aendern FROM users WHERE id=? AND gesperrt=0 AND muss_passwort_aendern=0",[$id]);
    if(!$r||!hasPanelLoginRole($r[0]['rolle']))return false;
    if($r[0]['rolle']==='Ausbilder'&&!sql('SELECT 1 FROM ausbildung_ausbilder WHERE user_id=? AND aktiv=1',[$id]))return false;
    return (int)(rights($r[0])['ausbildung']??0)>=1;
}
/** A temporary password reset or lock alone does not count as a revoked reviewer. */
function pruefungReviewerEntzogen(int $id): bool {
    if($id<1)return true;
    $row=sql('SELECT id,rolle,dienstnummer,gesperrt,muss_passwort_aendern FROM users WHERE id=?',[$id])[0]??null;
    if(!$row||!hasPanelLoginRole($row['rolle']))return true;
    if($row['rolle']==='Ausbilder'&&!sql('SELECT 1 FROM ausbildung_ausbilder WHERE user_id=? AND aktiv=1',[$id]))return true;
    if(function_exists(__NAMESPACE__.'\\ausbildungsZugangArchiviert')&&ausbildungsZugangArchiviert((string)$row['dienstnummer']))return true;
    return (int)(rights($row)['ausbildung']??0)<1;
}
/** Only interrupted second reviews with a revoked first reviewer are automatically returned.
 * Preserve every answer, score, comment and the historic first actor. Do not select a new second reviewer.
 */
function pruefungOrphanPlan(array $p,callable $revoked,callable $eligible): ?array {
    if(($p['status']??'')!=='erstkorrigiert'||!in_array($p['art']??'',['pm','pk','dgl'],true))return null;
    $first=(int)$p['erst'];$actual=pruefungErstBearbeiter($p);$second=(int)$p['zweit'];
    if($second<1||$second===$actual||$second===$first||!$eligible($second)||!$revoked($first)||!$revoked($actual))return null;
    return ['erst'=>$second,'zweit'=>0,'status'=>'abgegeben'];
}
function pruefungRecoverOrphans(int $uid,bool $leitung,?int $id=null): void {
    if($uid<1)return;
    $where=" WHERE p.status='erstkorrigiert' AND v.art IN ('pm','pk','dgl') AND p.zweit>0";
    $params=[];
    if(!$leitung){$where.=' AND p.zweit=?';$params[]=$uid;}
    if($id!==null){$where.=' AND p.id=?';$params[]=$id;}
    $rows=sql('SELECT p.id,p.erst,p.zweit,p.status,p.revision,p.protokoll,v.art FROM ausbildung_pruefungen p JOIN ausbildung_pruefung_vorlagen v ON v.id=p.vorlage_id'.$where,$params);
    $revoked=[];$eligible=[];
    $isRevoked=static function(int $id)use(&$revoked): bool {return $revoked[$id]??=pruefungReviewerEntzogen($id);};
    $isEligible=static function(int $id)use(&$eligible): bool {return $eligible[$id]??=pruefungReviewer($id);};
    foreach($rows as $p){
        $next=pruefungOrphanPlan($p,$isRevoked,$isEligible);
        if(!$next)continue;
        $h=pruefungHistorie($p,'pruefer_automatisch',null,'Erstprüferzugang entzogen. Der bisherige Zweitprüfer übernimmt die Erstkorrektur. Neuer Zweitprüfer bei Übergabe auszuwählen.');
        $i=count($h)-1;$h[$i]['zurueck']=true;
        $h[$i]['prueferVorher']=['erst'=>(int)$p['erst'],'zweit'=>(int)$p['zweit'],'status'=>$p['status']];
        $h[$i]['prueferNachher']=$next;
        // Revision guard: never overwrite a concurrently edited or already recovered attempt.
        sql("UPDATE ausbildung_pruefungen SET erst=?,zweit=0,status='abgegeben',revision=revision+1,protokoll=? WHERE id=? AND revision=? AND status='erstkorrigiert' AND erst=? AND zweit=?",
            [$next['erst'],pruefungJson($h),(int)$p['id'],(int)$p['revision'],(int)$p['erst'],(int)$p['zweit']]);
    }
}
/** A returned first-stage attempt may have no second assigned yet. */
function pruefungZuteilungPlan(array $p,$first,$second,callable $eligible): array {
    $oldFirst=(int)$p['erst'];$oldSecond=(int)$p['zweit'];$status=$p['status'];
    if(!is_int($first)||$first<1||!$eligible($first))return ['error'=>'Bitte einen aktiven Erstprüfer auswählen.'];
    $second=$second??0;
    if(!is_int($second)||$second<0||($second>0&&($first===$second||!$eligible($second))))return ['error'=>'Bitte einen anderen aktiven Zweitprüfer auswählen oder bei der Erstkorrektur noch offen lassen.'];
    $firstChanged=$first!==$oldFirst;$secondChanged=$second!==$oldSecond;
    if(!$firstChanged&&!$secondChanged)return ['error'=>'Keine Änderung der Prüferzuteilung.'];
    $next=$status;
    if(in_array($status,['erstkorrigiert','zweitkorrigiert','freigegeben'],true)){
        if($firstChanged)$next='abgegeben';
        else{
            if($second===0)return ['error'=>'Für die Zweitkorrektur muss ein Zweitprüfer zugeteilt sein. Alternativ die Erstkorrektur erneut öffnen.'];
            if(!pruefungZweitZielGueltig($second,pruefungErstBearbeiter($p),$first))return ['error'=>'Der tatsächliche Erstprüfer darf nicht Zweitprüfer sein.'];
            if($secondChanged)$next='erstkorrigiert';
        }
    }
    return ['erst'=>$first,'zweit'=>$second,'status'=>$next];
}
/** Select an eligible return destination, never an unavailable account. */
function pruefungRueckgabePlan(array $p,int $returner,callable $eligible,bool $leitung=false): ?array {
    $assigned=(int)$p['erst'];$actual=pruefungErstBearbeiter($p);$second=(int)$p['zweit'];
    $candidates=($p['status']==='abgegeben'?[$assigned,$actual,$second]:[$actual,$assigned,$second]);
    if(!$leitung)$candidates[]=$returner;
    $target=0;foreach(array_unique($candidates) as $candidate)if($candidate>0&&$eligible($candidate)){$target=$candidate;break;}
    if(!$target)return null;
    $nextSecond=$leitung?$second:$returner;
    if($nextSecond===$target||$nextSecond<1||!$eligible($nextSecond))$nextSecond=0;
    return ['erst'=>$target,'zweit'=>$nextSecond];
}

// Creation is a reviewer capability, independent of leadership/template/archive privileges.
function pruefungAnlegenDarf(array $u): bool {
    $uid=(int)($u['id']??0);
    return $uid>0&&pruefungReviewer($uid);
}
function pruefungZuteilungErlaubt(int $uid,int $first,bool $leitung): bool {
    return $uid>0&&$first>0&&($leitung||$first===$uid);
}
function pruefungLinkErneuernDarf(array $p,int $uid,bool $leitung): bool {
    return $uid>0&&($p['status']??'')==='bereit'&&($p['art']??'')!=='praxis'
        &&pruefungZuteilungErlaubt($uid,(int)($p['erst']??0),$leitung);
}
function pruefungPublicFragen(array $fragen): array {
    return array_map(fn($q)=>array_intersect_key($q,array_flip(['typ','titel','punkte','optionen','kontext','bilder','optionBilder'])),$fragen);
}
/** Internal reviewer-only question projection. Never use for guest responses. */
function pruefungHilfeFragen(array $fragen): array {
    return array_map(fn($q)=>array_intersect_key($q,array_flip(['typ','titel','punkte','optionen','kontext','bilder','optionBilder','muster','richtig','feedback'])),$fragen);
}
function pruefungFokusMerge(array $f,array $events,int $questionCount): array {
    $f['events']=$f['events']??[];$f['wechsel']=(int)($f['wechsel']??0);
    $seen=[];foreach($f['events'] as $entry)if(isset($entry['id']))$seen[$entry['id']]=true;
    foreach($events as $entry){
        if(!is_array($entry))continue;
        $kind=$entry['ereignis']??'';$id=$entry['id']??null;
        if(!in_array($kind,['verlassen','zurueck','reload','vollbild_aus','paste','paste_versuch','copy','cut','frage_geoeffnet'],true))continue;
        if($id!==null&&(!is_string($id)||!preg_match('/^[a-zA-Z0-9_-]{8,80}$/D',$id)))continue;
        if($id!==null&&isset($seen[$id]))continue;
        if(count($f['events'])>=1000){$f['limit']=true;break;}
        if($kind==='verlassen'&&($f['offen']??false))continue;
        if($kind==='zurueck'&&!($f['offen']??false))continue;
        if($kind==='verlassen'){$f['wechsel']++;$f['offen']=true;}
        if($kind==='zurueck')$f['offen']=false;
        $item=['am'=>gmdate('c'),'ereignis'=>$kind];
        if($id!==null){$item['id']=$id;$seen[$id]=true;}
        $q=$entry['frage']??null;if(is_int($q)&&$q>=1&&$q<=$questionCount)$item['frage']=$q;
        if($kind==='frage_geoeffnet'&&!isset($item['frage']))continue;
        if(isset($item['frage']))$f['aktuelleFrage']=$item['frage'];
        $f['events'][]=$item;
    }
    return $f;
}
function pruefungKommissarMindestzeit(array $a): array {
    require_once __DIR__.'/Ausbildung.php';
    $source=ausbildungPersonalQuelleLesen($a);
    return ausbildungMindestzeit((string)$a['laufbahn'],$source?ausbildungLaufbahnBeginn($source):null);
}
function pruefungPruefeKommissarMindestzeit(array $a): void {
    $m=pruefungKommissarMindestzeit($a);
    if(!$m['erfuellt'])fail(409,$m['resttage']===null?'Mindestzeit: Laufbahnbeginn im Personalstamm prüfen.':'Sieben Tage Mindestzeit noch nicht erfüllt. Prüfungszulassung frühestens am '.$m['ab'].'.');
}
function pruefungGuest(string $method,string $uri): bool {
    if(!str_starts_with($uri,'/api/pruefung-gast/'))return false;
    if($method!=='POST'||!in_array($uri,['/api/pruefung-gast/status','/api/pruefung-gast/start','/api/pruefung-gast/speichern','/api/pruefung-gast/abgeben','/api/pruefung-gast/fokus'],true))fail(404,'Nicht gefunden');
    if(!pruefungSchema())fail(503,'Prüfungszentrum nicht eingerichtet');
    $b=body();$token=$b['token']??'';
    if(!is_string($token)||!preg_match('/^[a-f0-9]{64}$/D',$token))fail(404,'Prüfungslink ungültig');
    pruefungFinalizeExpired();$pdo=db();$pdo->beginTransaction();
    try{
        $r=sql("SELECT p.*,v.art,v.titel,v.minuten,v.grenze,v.fragen FROM ausbildung_pruefungen p JOIN ausbildung_pruefung_vorlagen v ON v.id=p.vorlage_id WHERE p.token_hash=? FOR UPDATE",[hash('sha256',$token)]);
        if(!$r||$r[0]['art']==='praxis'||$r[0]['status']==='annulliert')fail(404,'Prüfungslink ungültig');
        $p=$r[0];$id=(int)$p['id'];$action=basename($uri);
        if($p['status']==='bereit'&&strtotime($p['token_ablauf'].' UTC')<=time())fail(410,'Prüfungslink abgelaufen');
        if($action==='start'){
            if($p['status']==='bereit'){
                if($p['art']==='pk'){
                    require_once __DIR__.'/Ausbildung.php';
                    $candidate=ausbildungAnwaerter((int)$p['anwaerter_id']);
                    if(!in_array($candidate['laufbahn'],['PKA','KKA'],true))fail(409,'Laufbahn hat sich geändert.');
                    pruefungPruefeKommissarMindestzeit($candidate);
                }
                if(($b['einverstanden']??false)!==true)fail(400,'Prüfungshinweise bestätigen');
                sql("UPDATE ausbildung_pruefungen SET status='laufend',start_am=UTC_TIMESTAMP(6),ende_am=TIMESTAMPADD(MINUTE,?,UTC_TIMESTAMP(6)),revision=revision+1 WHERE id=?",[(int)$p['minuten'],$id]);
            }elseif($p['status']!=='laufend')fail(409,'Prüfung wurde bereits abgegeben');
        }elseif(in_array($action,['speichern','abgeben','fokus'],true)){
            if($p['status']!=='laufend'||strtotime($p['ende_am'].' UTC')<=time())fail(409,'Bearbeitungszeit beendet');
            $events=$b['ereignisse']??[];
            if(!is_array($events)||!array_is_list($events)||count($events)>100)fail(400,'Ungültige Ereignisliste');
            if($action==='fokus'&&isset($b['ereignis']))$events[]=['ereignis'=>$b['ereignis']];
            if($events){
                $f=pruefungFokusMerge(pruefungRead($p['fokus']),$events,count(pruefungRead($p['fragen'])));
                sql('UPDATE ausbildung_pruefungen SET fokus=? WHERE id=?',[pruefungJson($f),$id]);
            }
            if($action==='fokus'){$pdo->commit();respond(200,['ok'=>true]);}
            if(($b['revision']??null)!==(int)$p['revision'])fail(409,'Antwortstand wurde geändert. Bitte neu laden.');
            $answers=pruefungAntworten(pruefungRead($p['fragen']),$b['antworten']??null);
            if($action==='abgeben')sql("UPDATE ausbildung_pruefungen SET antworten=?,status='abgegeben',abgabe_am=UTC_TIMESTAMP(6),revision=revision+1 WHERE id=? AND status='laufend' AND ende_am>UTC_TIMESTAMP(6)",[pruefungJson($answers),$id]);
            else sql("UPDATE ausbildung_pruefungen SET antworten=?,revision=revision+1 WHERE id=? AND status='laufend' AND ende_am>UTC_TIMESTAMP(6)",[pruefungJson($answers),$id]);
        }
        $p=pruefungRow($id);$pdo->commit();
        $out=['titel'=>$p['titel'],'status'=>$p['status'],'minuten'=>(int)$p['minuten'],'revision'=>(int)$p['revision'],'serverZeit'=>time(),'ende'=>$p['ende_am']?strtotime($p['ende_am'].' UTC'):null];
        if($p['status']==='laufend'){
            if($action!=='speichern')$out['fragen']=pruefungPublicFragen(pruefungRead($p['fragen']));
            $out['antworten']=pruefungRead($p['antworten']);
        }
        if($p['status']==='freigegeben'){$max=array_sum(array_column(pruefungRead($p['fragen']),'punkte'));$out['ergebnis']=(float)$p['ergebnis'];$out['max']=$max;$out['bestanden']=100*(float)$p['ergebnis']/$max>=(float)$p['grenze'];}
        respond(200,$out);
    }catch(\Throwable $e){if($pdo->inTransaction())$pdo->rollBack();throw $e;}
}
function pruefungListenZeilen(int $uid,bool $lead): array {
        $where=$lead?'':" WHERE ((v.art='praxis' AND p.status='abgegeben') OR p.status='freigegeben') AND (p.erst=? OR p.zweit=? OR (JSON_UNQUOTE(JSON_EXTRACT(p.protokoll,'$[0].aktion')) IN ('Praxisprüfung angelegt','erstellt') AND JSON_UNQUOTE(JSON_EXTRACT(p.protokoll,'$[0].user'))=?)) OR (v.art<>'praxis' AND ((p.erst=? AND p.status IN ('bereit','laufend','abgegeben')) OR (p.zweit=? AND p.status='erstkorrigiert')))";
        $rows=sql("SELECT p.id,p.revision,p.kandidat,p.laufbahn,p.erst,p.zweit,p.status,p.start_am,p.ende_am,p.abgabe_am,p.ergebnis,p.fokus,p.antworten,p.protokoll,v.titel,v.art,JSON_UNQUOTE(JSON_EXTRACT(v.fragen,'$.schema')) AS praxisSchema FROM ausbildung_pruefungen p JOIN ausbildung_pruefung_vorlagen v ON v.id=p.vorlage_id".$where." ORDER BY p.id DESC",$lead?[]:[$uid,$uid,(string)$uid,$uid,$uid]);
        $rows=array_values(array_filter($rows,fn($r)=>pruefungSichtbar($r,$uid,$lead)));
        foreach($rows as &$r){$r+=pruefungArchivInfo($r);unset($r['protokoll']);$f=pruefungRead($r['fokus']);$r['tabwechsel']=$f['wechsel']??0;$r['ereignisse']=count($f['events']??[]);$r['aktuelleFrage']=$f['aktuelleFrage']??null;$a=pruefungRead($r['antworten']);$r['fragenGesamt']=count($a);$r['bearbeitet']=count(array_filter($a,fn($x)=>is_array($x)?count($x)>0:trim((string)$x)!==''));unset($r['fokus'],$r['antworten']);}unset($r);
    return $rows;
}
function dispatchPruefung(array $u,string $method,string $uri): bool {
    if(!str_starts_with($uri,'/api/ausbildung/pruefungen'))return false;
    ausbildungRecht($u);$verwaltung=pruefungVerwaltung($u);$lead=$verwaltung;$importAdmin=pruefungImportAdmin($u);$uid=(int)$u['id'];
    $root='/api/ausbildung/pruefungen';
    if($uri===$root.'/ki-lernen'){require_once __DIR__.'/ExamLearning.php';examLearningEndpoint($u,$method);}
    if($uri===$root.'/ki-einstellungen'){
        require_once __DIR__.'/PruefungenKIConfig.php';
        examAiConfigEndpoint($u,$method);
    }
    if(($uri===$root.'/vorlagen'||str_starts_with($uri,$root.'/vorlagen/'))&&!$verwaltung)
        fail(403,'Prüfungsvorlagen sind nur für Administratoren, Leitungsdienst und Ausbildungsleitung zugänglich');
    if(str_starts_with($uri,$root.'/google/')&&!$importAdmin)
        fail(403,'Nur Administratoren dürfen Prüfungen importieren');
    if(str_starts_with($uri,$root.'/google/')){
        require_once __DIR__.'/PruefungenGoogle.php';
        if(dispatchPruefungGoogle($u,$method,$uri))return true;
        fail(404,'Google-Import-Endpunkt unbekannt');
    }
    if($method==='POST'&&$uri===$root.'/setup')pruefungInstall($u);
    if(!pruefungSchema()){
        if($method==='GET'&&$uri===$root)respond(200,['bereit'=>false,'leitung'=>$lead,'admin'=>$u['rolle']==='Administrator']);
        fail(503,'Prüfungsdatenbank noch nicht eingerichtet');
    }
    require_once __DIR__.'/AusbildungSetup.php';
    $trainingSchema=ausbildungSchemaStatus();
    if(!($trainingSchema['bereit']??false)||!($trainingSchema['personalbindungBereit']??false))
        fail(503,'Zuerst die Ausbildungsdatenbank und Personalbindung unter Ausbildung → Übersicht einrichten.');
    require_once __DIR__.'/PruefungenPraxis.php';
    if(dispatchPraxis($u,$method,$uri))return true;
    pruefungFinalizeExpired();
    if($method==='GET'&&$uri===$root.'/live'){pruefungRecoverOrphans($uid,$lead);respond(200,['pruefungen'=>pruefungListenZeilen($uid,$lead)]);}
    if($method==='GET'&&$uri===$root){
        pruefungRecoverOrphans($uid,$lead);
        $rows=pruefungListenZeilen($uid,$lead);
        $reviewers=[];foreach(sql("SELECT id,anzeigename,dienstnummer FROM users WHERE gesperrt=0 AND muss_passwort_aendern=0 ORDER BY anzeigename") as $r)if(pruefungReviewer((int)$r['id']))$reviewers[]=$r;
        $anlegen=pruefungAnlegenDarf($u);
        if($anlegen)ausbildungSynchronisierePersonal();
        $trainees=$anlegen?array_map(fn($a)=>array_intersect_key($a,array_flip(['id','name','laufbahn','personalnummer']))+['mindestzeit'=>pruefungKommissarMindestzeit($a)],ausbildungAktuelleAnwaerter()):[];
        respond(200,['bereit'=>true,'leitung'=>$lead,'verwaltung'=>$verwaltung,'loeschenAdmin'=>($u['rolle']==='Administrator'),'vorlagenBearbeiten'=>$verwaltung,'importAdmin'=>$importAdmin,'anlegen'=>$anlegen,'user'=>$uid,'arten'=>PRUEFUNG_ARTEN,'vorlagen'=>($verwaltung?sql('SELECT v.id,v.art,v.titel,v.minuten,v.grenze,v.erstellt_am,NOT EXISTS (SELECT 1 FROM system_optionen o WHERE o.schluessel=CONCAT(\'exam_template_inactive_\',v.id)) AS aktiv,(SELECT COUNT(*) FROM ausbildung_pruefungen p WHERE p.vorlage_id=v.id) AS verwendungen FROM ausbildung_pruefung_vorlagen v WHERE JSON_TYPE(v.fragen)=\'ARRAY\' ORDER BY v.id DESC'):[]),'pruefungsauswahl'=>($anlegen?sql('SELECT v.id,v.art,v.titel FROM ausbildung_pruefung_vorlagen v WHERE v.art<>\'praxis\' AND NOT EXISTS (SELECT 1 FROM system_optionen o WHERE o.schluessel=CONCAT(\'exam_template_inactive_\',v.id)) ORDER BY v.id DESC'):[]),'pruefungen'=>$rows,'pruefer'=>$reviewers,'anwaerter'=>$trainees]);
    }
    if($method==='POST'&&preg_match('#^/api/ausbildung/pruefungen/vorlagen/([1-9][0-9]*)/status$#D',$uri,$vMatch)){
        if(!pruefungVorlageStatusDarf($u))fail(403,'Nur Administratoren dürfen Vorlagen aktivieren oder deaktivieren.');
        $b=body();$aktiv=$b['aktiv']??null;
        if(!is_bool($aktiv))fail(400,'Aktivstatus muss eindeutig angegeben werden.');
        $vid=(int)$vMatch[1];$pdo=db();$pdo->beginTransaction();
        try{
            $row=sql("SELECT id FROM ausbildung_pruefung_vorlagen WHERE id=? AND JSON_TYPE(fragen)='ARRAY' FOR UPDATE",[$vid]);
            if(!$row){$pdo->rollBack();fail(404,'Verwaltbare Vorlage nicht gefunden.');}
            $key='exam_template_inactive_'.$vid;
            if($aktiv)sql('DELETE FROM system_optionen WHERE schluessel=?',[$key]);
            else sql("INSERT INTO system_optionen(schluessel,werte) VALUES(?,'[false]') ON DUPLICATE KEY UPDATE werte=VALUES(werte),aktualisiert=UTC_TIMESTAMP(6)",[$key]);
            $pdo->commit();
        }catch(\Throwable $e){if($pdo->inTransaction())$pdo->rollBack();throw $e;}
        error_log('IDV ausbildung_pruefung_vorlagen: Vorlage #'.$vid.($aktiv?' aktiviert':' deaktiviert').' durch Administrator #'.$uid);
        respond(200,['ok'=>true,'aktiv'=>$aktiv]);
    }
    if($method==='POST'&&preg_match('#^/api/ausbildung/pruefungen/vorlagen/([1-9][0-9]*)/loeschen$#D',$uri,$vMatch)){
        if(($u['rolle']??'')!=='Administrator')fail(403,'Nur Administratoren dürfen Vorlagen löschen.');
        $b=body();if(($b['bestaetigen']??false)!==true)fail(400,'Endgültiges Löschen ausdrücklich bestätigen.');
        $vid=(int)$vMatch[1];
        // An atomic conditional delete plus the existing foreign key protects concurrent exam creation.
        $stmt=db()->prepare("DELETE FROM ausbildung_pruefung_vorlagen WHERE id=? AND JSON_TYPE(fragen)='ARRAY' AND NOT EXISTS (SELECT 1 FROM ausbildung_pruefungen p WHERE p.vorlage_id=ausbildung_pruefung_vorlagen.id)");
        try{$stmt->execute([$vid]);}
        catch(\PDOException $e){if(($e->errorInfo[1]??null)==1451)fail(409,'Vorlage wird noch von Prüfungen verwendet.');throw $e;}
        if($stmt->rowCount()!==1){
            $rows=sql("SELECT JSON_TYPE(fragen) AS typ,(SELECT COUNT(*) FROM ausbildung_pruefungen p WHERE p.vorlage_id=v.id) AS verwendungen FROM ausbildung_pruefung_vorlagen v WHERE v.id=?",[$vid]);
            if(!$rows)fail(404,'Vorlage nicht gefunden.');
            if($rows[0]['typ']!=='ARRAY')fail(409,'Fest eingebauter Bewertungsbogen kann nicht gelöscht werden.');
            if(!pruefungVorlageLoeschenDarf($u,(int)$rows[0]['verwendungen']))fail(409,'Vorlage wird noch von '.(int)$rows[0]['verwendungen'].' Prüfung(en) verwendet. Bestehende Prüfungen bleiben geschützt.');
            fail(409,'Vorlage wurde zwischenzeitlich geändert. Bitte neu laden.');
        }
        error_log('IDV ausbildung_pruefung_vorlagen: Vorlage #'.$vid.' endgültig gelöscht durch Administrator #'.$uid);
        respond(200,['ok'=>true,'geloescht'=>true]);
    }
    if($method==='GET'&&preg_match('#^/api/ausbildung/pruefungen/vorlagen/([1-9][0-9]*)$#D',$uri,$vMatch)){
        if(!$verwaltung)fail(403,'Nur berechtigte Leitung und Administratoren dürfen Prüfungsvorlagen einsehen und bearbeiten');
        $rows=sql('SELECT id,art,titel,minuten,grenze,fragen FROM ausbildung_pruefung_vorlagen WHERE id=?',[(int)$vMatch[1]]);
        if(!$rows)fail(404,'Vorlage nicht gefunden');
        $v=$rows[0];if($v['art']==='praxis'&&!array_is_list(pruefungRead($v['fragen'])))fail(403,'Fester Praxisbogen');$v['fragen']=pruefungRead($v['fragen']);respond(200,['vorlage'=>$v]);
    }
    if($method==='POST'&&$uri===$root.'/vorlagen'){
        if(!$verwaltung)fail(403,'Nur berechtigte Leitung und Administratoren dürfen Prüfungsvorlagen einsehen und bearbeiten');
        $b=body();[$art,$titel,$minuten,$grenze,$fragen]=pruefungVorlage($b);
        if(isset($b['basis'])){
            $basis=sql('SELECT art FROM ausbildung_pruefung_vorlagen WHERE id=?',[(int)$b['basis']]);
            if(!$basis||$basis[0]['art']!==$art)fail(400,'Bearbeitete Version muss dieselbe Prüfungsart behalten');
        }
        sql('INSERT INTO ausbildung_pruefung_vorlagen(art,titel,minuten,grenze,fragen,erstellt_von) VALUES(?,?,?,?,?,?)',[$art,$titel,$minuten,$grenze,pruefungJson($fragen),$uid]);
        respond(201,['id'=>(int)db()->lastInsertId()]);
    }
    if($method==='POST'&&$uri===$root){
        if(!pruefungAnlegenDarf($u))fail(403,'Nur berechtigte Ausbilder und Ausbildungsleitung dürfen Prüfungen anlegen');
        $b=body();$vid=(int)($b['vorlage']??0);$aid=(int)($b['anwaerter']??0);$first=(int)($b['erst']??0);$second=(int)($b['zweit']??0);
        if($first===$second||!pruefungZuteilungErlaubt($uid,$first,$lead)||!pruefungReviewer($first)||!pruefungReviewer($second))fail(400,'Zwei verschiedene berechtigte Prüfer erforderlich');
        $pdo=db();$pdo->beginTransaction();
        try{
        $v=sql('SELECT * FROM ausbildung_pruefung_vorlagen WHERE id=? FOR UPDATE',[$vid]);
        if($v&&!pruefungVorlageAktiv($vid)){$pdo->rollBack();fail(409,'Diese Prüfungsvorlage ist inaktiv. Bitte eine aktive Vorlage auswählen.');}
        $a=sql('SELECT * FROM ausbildung_anwaerter WHERE id=?',[$aid]);
        $source=$a?ausbildungPersonalQuelleLesen($a[0]):null;
        if(!$v||!$source||ausbildungDirektPm($source))fail(400,'Vorlage oder aktueller prüfungspflichtiger Anwärter fehlt');
        $v=$v[0];$a=$a[0];$track=$a['laufbahn'];if($v['art']==='praxis')fail(400,'Praxisprüfungen ausschließlich über den festen PM-Praxisbogen anlegen');
        if(in_array($v['art'],['pm','praxis'],true)?$track!=='PMA':!in_array($track,['PKA','KKA'],true))fail(400,'Prüfung passt nicht zur Laufbahn');
        if($v['art']==='pk')pruefungPruefeKommissarMindestzeit($a);
        $token=bin2hex(random_bytes(32));$practice=$v['art']==='praxis';
        $answers=array_map(fn($q)=>$q['typ']==='text'?'':[],pruefungRead($v['fragen']));
        sql("INSERT INTO ausbildung_pruefungen(vorlage_id,anwaerter_id,kandidat,laufbahn,erst,zweit,status,token_hash,token_ablauf,antworten,bewertung,protokoll,fokus) VALUES(?,?,?,?,?,?,?,?,TIMESTAMPADD(HOUR,24,UTC_TIMESTAMP(6)),?,?,?,?)",
            [$vid,$aid,$a['name'],$track,$first,$second,$practice?'abgegeben':'bereit',hash('sha256',$token),pruefungJson($answers),'[]',pruefungJson([['am'=>gmdate('c'),'aktion'=>'erstellt','user'=>$uid]]),'{"wechsel":0,"events":[]}']);
        $newId=(int)$pdo->lastInsertId();$pdo->commit();
        }catch(\Throwable $e){if($pdo->inTransaction())$pdo->rollBack();throw $e;}
        respond(201,['id'=>$newId,'link'=>$practice?null:'/pruefung.html#'.$token]);
    }
    if(preg_match('#^/api/ausbildung/pruefungen/([1-9][0-9]*)/ki$#D',$uri,$aiMatch)){
        require_once __DIR__.'/PruefungenKI.php';
        pruefungKiEndpoint($u,$method,(int)$aiMatch[1]);
    }
    if(!preg_match('#^/api/ausbildung/pruefungen/([1-9][0-9]*)(?:/(korrektur|freigabe|annullieren|link|berichtigen|wiedereroeffnen|zweitpruefer|pruefer|archivieren|loeschen))?$#D',$uri,$m))fail(404,'Nicht gefunden');
    $id=(int)$m[1];$action=$m[2]??'';
    if($method==='GET'&&$action===''){
        pruefungRecoverOrphans($uid,$verwaltung,$id);
        $p=pruefungRow($id);pruefungAccess($p,$u);if(praxisMarker($p))fail(400,'Bitte den festen Praxisbogen öffnen');
        unset($p['token_hash']);$p+=pruefungArchivInfo($p);
        foreach(['fragen','antworten','bewertung','protokoll','fokus'] as $k)$p[$k]=pruefungRead($p[$k]);
        if(in_array($p['status'],['bereit','laufend'],true)){
            $p['hilfeFragen']=pruefungHilfeFragen($p['fragen']);
            unset($p['fragen'],$p['antworten'],$p['bewertung']);
        }else $p['automatisch']=array_map(fn($q,$i)=>pruefungAuto($q,$p['antworten'][$i]??null),$p['fragen'],array_keys($p['fragen']));
        require_once __DIR__.'/PruefungenKIConfig.php';
        respond(200,['pruefung'=>$p,'user'=>$uid,'leitung'=>$lead,'verwaltung'=>$verwaltung,'korrekturRechte'=>pruefungKorrekturRechte($p,$uid,$verwaltung),'linkErneuern'=>pruefungLinkErneuernDarf($p,$uid,$verwaltung),'erstBearbeiter'=>in_array($p['status'],['erstkorrigiert','zweitkorrigiert','freigegeben'],true)?pruefungErstBearbeiter($p):null,'erstVerfuegbar'=>pruefungReviewer((int)$p['erst']),'zweitVerfuegbar'=>pruefungReviewer((int)$p['zweit']),'rueckgabeZiel'=>pruefungKorrekturRechte($p,$uid,$verwaltung)['zweit']?(pruefungRueckgabePlan($p,$uid,__NAMESPACE__.'\pruefungReviewer')['erst']??0):null,'leitungRueckgabeZiel'=>$verwaltung&&pruefungBerichtigungStatus($p['status'])?pruefungLeitungRueckgabeZiel($p,__NAMESPACE__.'\pruefungReviewer'):null,'kiBereit'=>examAiStatus()['bereit']]);
    }
    if($method!=='POST'||$action==='')fail(405,'Nicht erlaubt');
    if($action==='loeschen'&&($u['rolle']??'')!=='Administrator')fail(403,'Nur Administratoren dürfen Prüfungen löschen.');
    $b=body();$pdo=db();$pdo->beginTransaction();
    try{
        $p=pruefungRow($id,true);pruefungAccess($p,$u);if(!in_array($action,['archivieren','loeschen'],true)&&praxisMarker($p))fail(400,'Bitte den festen Praxisbogen verwenden');
        if(($b['revision']??null)!==(int)$p['revision'])fail(409,'Prüfung wurde zwischenzeitlich geändert. Neu laden.');
        $status=$p['status'];$note=pruefungText($b['notiz']??'',4000,false);$link=null;$history=pruefungHistorie($p,$action,$uid,$note);
        if($action==='loeschen'){
            if(!pruefungLoeschenDarf($u,$p))fail(409,'Nur annullierte, nie begonnene Theorieprüfungen dürfen gelöscht werden. Abgelegte und abgeschlossene Prüfungen bleiben erhalten.');
            if(($b['bestaetigen']??false)!==true)fail(400,'Endgültiges Löschen ausdrücklich bestätigen.');
            sql('DELETE FROM ausbildung_pruefungen WHERE id=? AND revision=?',[$id,(int)$p['revision']]);
            $pdo->commit();
            error_log('IDV ausbildung_pruefungen: Prüfung #'.$id.' endgültig gelöscht durch Administrator #'.$uid);
            respond(200,['ok'=>true,'geloescht'=>true]);
        }elseif($action==='archivieren'){
            if($status!=='freigegeben'||pruefungArchivInfo($p)['archiviert'])fail(409,'Nur abgeschlossene, noch nicht archivierte Prüfungen können archiviert werden.');
            if(($b['bestaetigen']??false)!==true)fail(400,'Archivierung ausdrücklich bestätigen.');
            sql('UPDATE ausbildung_pruefungen SET revision=revision+1,protokoll=? WHERE id=?',[pruefungJson($history),$id]);
        }elseif($action==='link'){
            if($status!=='bereit'||$p['art']==='praxis')fail(409,'Link nur vor Prüfungsbeginn erneuerbar');
            if(!pruefungLinkErneuernDarf($p,$uid,$verwaltung))fail(403,'Nur der zugeteilte Erstprüfer oder die Leitung darf den Link erneuern');
            $token=bin2hex(random_bytes(32));sql('UPDATE ausbildung_pruefungen SET token_hash=?,token_ablauf=TIMESTAMPADD(HOUR,24,UTC_TIMESTAMP(6)),revision=revision+1,protokoll=? WHERE id=?',[hash('sha256',$token),pruefungJson($history),$id]);$link='/pruefung.html#'.$token;
        }elseif($action==='annullieren'){
            if(!$lead||$status==='annulliert'||$note==='')fail(403,'Nur die Leitung, mit Begründung');
            sql("UPDATE ausbildung_pruefungen SET status='annulliert',revision=revision+1,protokoll=? WHERE id=?",[pruefungJson($history),$id]);
        }elseif($action==='berichtigen'||$action==='wiedereroeffnen'){
            if(!$verwaltung)fail(403,'Nur Ausbildungsleitung und Leitungsdienst dürfen die Korrektursperre umgehen');
            if(!pruefungBerichtigungStatus($status))fail(409,'Nur abgegebene Prüfungen können korrigiert werden');
            if($note==='')fail(400,'Begründung für die Berichtigung ist erforderlich');
            $i=count($history)-1;
            $history[$i]['vorher']=['status'=>$status,'ergebnis'=>$p['ergebnis'],'bewertung'=>pruefungRead($p['bewertung'])];
            if($action==='wiedereroeffnen'){
                $assignment=pruefungRueckgabePlan($p,$uid,__NAMESPACE__.'\pruefungReviewer',true);
                if(!$assignment)fail(409,'Bitte zuerst einen aktiven Erstprüfer zuteilen.');
                $history[$i]['zurueck']=true;
                $history[$i]['nachher']=['status'=>'abgegeben','ergebnis'=>$p['ergebnis'],'bewertung'=>pruefungRead($p['bewertung'])];
                $history[$i]['prueferVorher']=['erst'=>(int)$p['erst'],'zweit'=>(int)$p['zweit'],'status'=>$status];
                $history[$i]['prueferNachher']=$assignment+['status'=>'abgegeben'];
                sql("UPDATE ausbildung_pruefungen SET erst=?,zweit=?,status='abgegeben',revision=revision+1,protokoll=? WHERE id=?",[$assignment['erst'],$assignment['zweit'],pruefungJson($history),$id]);
            }else{
                [$result,$total]=pruefungBewertung(pruefungRead($p['fragen']),$b['bewertung']??null);
                if(($b['zurueck']??false)===true){
                    $assignment=pruefungRueckgabePlan($p,$uid,__NAMESPACE__.'\pruefungReviewer',true);
                    if(!$assignment)fail(409,'Bitte zuerst einen aktiven Erstprüfer zuteilen.');
                    $target=$assignment['erst'];$second=$assignment['zweit'];
                    $history[$i]['zurueck']=true;
                    $history[$i]['aenderungen']=pruefungLeitungAenderungen($history[$i]['vorher']['bewertung'],$result);
                    $history[$i]['nachher']=['status'=>'abgegeben','ergebnis'=>$total,'bewertung'=>$result];
                    $history[$i]['prueferVorher']=['erst'=>(int)$p['erst'],'zweit'=>(int)$p['zweit'],'status'=>$status];
                    $history[$i]['prueferNachher']=['erst'=>$target,'zweit'=>$second,'status'=>'abgegeben'];
                    sql("UPDATE ausbildung_pruefungen SET erst=?,zweit=?,status='abgegeben',bewertung=?,ergebnis=?,revision=revision+1,protokoll=? WHERE id=?",[$target,$second,pruefungJson($result),$total,pruefungJson($history),$id]);
                }else{
                    $history[$i]['nachher']=['status'=>$status,'ergebnis'=>$total,'bewertung'=>$result];
                    sql('UPDATE ausbildung_pruefungen SET bewertung=?,ergebnis=?,revision=revision+1,protokoll=? WHERE id=?',[pruefungJson($result),$total,pruefungJson($history),$id]);
                }
            }
        }elseif($action==='pruefer'||$action==='zweitpruefer'){
            if(!$verwaltung||$status==='annulliert'||$p['art']==='praxis')fail(403,'Prüferwechsel nur durch die Leitung');
            $first=$action==='zweitpruefer'?(int)$p['erst']:($b['erst']??null);$second=$b['zweit']??0;
            if($note==='')fail(400,'Begründung für den Prüferwechsel erforderlich');
            $plan=pruefungZuteilungPlan($p,$first,$second,__NAMESPACE__.'\pruefungReviewer');
            if(isset($plan['error']))fail(400,$plan['error']);
            $first=$plan['erst'];$second=$plan['zweit'];$next=$plan['status'];
            $i=count($history)-1;$history[$i]['prueferVorher']=['erst'=>(int)$p['erst'],'zweit'=>(int)$p['zweit'],'status'=>$status];
            $history[$i]['prueferNachher']=['erst'=>$first,'zweit'=>$second,'status'=>$next];
            if($next==='abgegeben'&&$status!=='abgegeben')$history[$i]['zurueck']=true;
            sql('UPDATE ausbildung_pruefungen SET erst=?,zweit=?,status=?,revision=revision+1,protokoll=? WHERE id=?',[$first,$second,$next,pruefungJson($history),$id]);
        }elseif($action==='korrektur'){
            $rights=pruefungKorrekturRechte($p,$uid,$verwaltung);$first=$rights['erst'];$second=$rights['zweit'];
            if(!$first&&!$second)fail(403,$rights['eigeneErstkorrektur']?'Die Zweitkorrektur muss eine andere Person als die tatsächliche Erstkorrektur durchführen.':'Korrektur nicht für diesen Prüfer freigegeben');
            $history[count($history)-1]['stufe']=$first?'erst':'zweit';
            if($second&&($b['zurueck']??false)===true){
                if($note==='')fail(400,'Begründung erforderlich');
                $assignment=pruefungRueckgabePlan($p,$uid,__NAMESPACE__.'\pruefungReviewer');
                if(!$assignment)fail(409,'Kein aktiver Erstprüfer verfügbar. Bitte durch die Leitung neu zuteilen.');
                $i=count($history)-1;$history[$i]['zurueck']=true;
                $history[$i]['prueferVorher']=['erst'=>(int)$p['erst'],'zweit'=>(int)$p['zweit'],'status'=>$status];
                $history[$i]['prueferNachher']=$assignment+['status'=>'abgegeben'];
                sql("UPDATE ausbildung_pruefungen SET erst=?,zweit=?,status='abgegeben',revision=revision+1,protokoll=? WHERE id=?",[$assignment['erst'],$assignment['zweit'],pruefungJson($history),$id]);
            }else{
                // Confirm the persisted first review, not a second browser copy of its point values.
                $scores=$b['bewertung']??null;
                if($second&&($b['bestaetigen']??false)===true){
                    $scores=pruefungRead($p['bewertung']);$notes=$b['vermerke']??null;
                    if(!is_array($notes)||!array_is_list($notes)||count($notes)!==count($scores))fail(400,'Korrekturvermerke unvollständig');
                    foreach($scores as $i=>&$s)$s['notiz']=pruefungText($notes[$i],4000,false);unset($s);
                }
                [$result,$total]=pruefungBewertung(pruefungRead($p['fragen']),$scores);
                $history[count($history)-1]['bewertung']=$result;
                if($second){
                    $old=pruefungRead($p['bewertung']);
                    foreach($result as $i=>$s)if((float)$s['punkte']!==(float)$old[$i]['punkte'])fail(400,'Abweichende Zweitbewertung bitte mit Begründung zurückgeben');
                }
                if($first){
                    $target=$b['zweit']??null;
                    if(!pruefungZweitZielGueltig($target,$uid,(int)$p['erst'])||!pruefungReviewer($target))fail(400,'Bitte einen anderen berechtigten Zweitprüfer ausdrücklich auswählen.');
                    $i=count($history)-1;
                    $history[$i]['prueferVorher']=['erst'=>(int)$p['erst'],'zweit'=>(int)$p['zweit'],'status'=>$status];
                    $history[$i]['prueferNachher']=['erst'=>(int)$p['erst'],'zweit'=>$target,'status'=>'erstkorrigiert'];
                    sql("UPDATE ausbildung_pruefungen SET zweit=?,status='erstkorrigiert',bewertung=?,ergebnis=?,revision=revision+1,protokoll=? WHERE id=?",[$target,pruefungJson($result),$total,pruefungJson($history),$id]);
                }else{
                    sql("UPDATE ausbildung_pruefungen SET status='zweitkorrigiert',bewertung=?,ergebnis=?,revision=revision+1,protokoll=? WHERE id=?",[pruefungJson($result),$total,pruefungJson($history),$id]);
                }
            }
        }elseif($action==='freigabe'){
            if(!$lead||$status!=='zweitkorrigiert')fail(403,'Freigabe erst nach beiden Korrekturen durch Ausbildungsleitung');
            sql("UPDATE ausbildung_pruefungen SET status='freigegeben',revision=revision+1,protokoll=? WHERE id=?",[pruefungJson($history),$id]);
        }
        $saved=in_array($action,['korrektur','pruefer','zweitpruefer','berichtigen','wiedereroeffnen'],true)?sql('SELECT erst,zweit,status FROM ausbildung_pruefungen WHERE id=?',[$id])[0]:null;
        $pdo->commit();respond(200,['ok'=>true,'link'=>$link,'zuteilung'=>$saved]);
    }catch(\Throwable $e){if($pdo->inTransaction())$pdo->rollBack();throw $e;}
}
