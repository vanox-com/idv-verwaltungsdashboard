<?php
declare(strict_types=1);
namespace IDV;

/** Mutable termination records, preserving protected archive permissions and history. */
function terminationWriteAccess(array $u,array $case): void {
    if(!((bool)$case['aktuell'])&& (rights($u)['kuearchiv']??0)<2)
        fail(403,'Zum Bearbeiten archivierter Kündigungen ist „Kündigungsarchiv → Bearbeiten“ erforderlich');
}
function lockedTermination(array $u,int $id,string $rev): array {
    $r=sql('SELECT k.*,'.terminationCurrentExpr('k').' AS aktuell FROM kuendigungen k WHERE k.id=? FOR UPDATE',[$id]);
    if(!$r)fail(404,'Kündigung nicht gefunden');
    terminationWriteAccess($u,$r[0]);
    if((string)$r[0]['row_revision']!==$rev)versionConflict();
    return $r[0];
}
function terminationDoc(string $name,string $url,string $fallback='Dokument'): string {
    if(strlen($name)>250||strlen($url)>2048)fail(400,'Dokumentenname oder URL zu lang');
    if($url!==''){
        $p=parse_url($url);
        if(!is_array($p)||($p['scheme']??'')!=='https'||!str_contains((string)($p['host']??''),'.')||
           isset($p['user'])||isset($p['pass'])||preg_match('/\s/',$url))
           fail(400,'Bitte einen gültigen HTTPS-Link eingeben');
    }
    return $name!==''||$url!==''?json_encode(['t'=>$name?:$fallback,'u'=>$url],JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR):'';
}
// Compare the current employment identity, never just a reused DN.
function terminationSamePerson(array $p,array $record): bool {
    return (int)($p['personalnummer']??0)===(int)($record['personalnummer']??0)
        && trim((string)($p['vorname']??''))!=='' && trim((string)($p['nachname']??''))!==''
        && mb_strtolower(trim((string)$p['vorname']))===mb_strtolower(trim((string)($record['vorname']??'')))
        && mb_strtolower(trim((string)$p['nachname']))===mb_strtolower(trim((string)($record['nachname']??'')))
        && (string)($p['eintrittsdatum']??'')===(string)($record['eintritt']??'');
}
function terminationSnapshotMatches(array $p,array $k,array $snapshot): bool {
    $old=$snapshot['personal']??null;
    if(!is_array($old)||($snapshot['quelle']??'')!=='bei_erstellung'
        ||isset($snapshot['ruecknahme'])||($snapshot['modus']??'')==='historisch')return false;
    return terminationSamePerson($p,$k)
        && terminationSamePerson($p,['personalnummer'=>$old['personalnummer']??null,
            'vorname'=>$old['vorname']??null,'nachname'=>$old['nachname']??null,'eintritt'=>$old['eintrittsdatum']??null])
        && (string)($p['geburtsdatum']??'')===(string)($old['geburtsdatum']??'');
}
// Caller must hold the personal row lock inside the same transaction as the case.
function terminationFinalizePerson(array $u,array $p,int $id,bool $repair,bool $automatic=false): void {
    $nr=(int)$p['personalnummer'];
    if($p['status']!=='Gekündigt'){
        sql("UPDATE personal SET status='Gekündigt' WHERE personalnummer=?",[$nr]);
        sql('INSERT INTO personal_audit(personalnummer,user_id,aenderungen) VALUES(?,?,?)',
            [$nr,$u['id'],json_encode(['status'=>['alt'=>$p['status'],'neu'=>'Gekündigt'],
                ($repair?'kuendigung_statusabgleich':'kuendigung_vorgang')=>$id,
                'automatisch'=>$automatic],JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR)]);
    }
    archiveTerminatedLogin($nr,$u);
    auditAction($u,($automatic?'Personalstatus automatisch zu bestehender Kündigung abgeglichen':($repair?'Personalstatus zu bestehender Kündigung abgeglichen':'Personalstatus über Kündigungen geändert'))
        .': DN '.$nr.' '.$p['vorname'].' '.$p['nachname'].' · Vorgang #'.$id);
}

/** Legacy repair is deliberately conservative; new writes already update both
 * records atomically. Never infer a dismissal from a name or number alone. */
function terminationLegacyRepairable(array $p,array $k,array $snapshot): bool {
    if($p['administrativ_geloescht_am']!==null||
        !in_array($p['status'],['Aktiv','Abgemeldet','Inaktiv','Suspendiert'],true)||
        !terminationSnapshotMatches($p,$k,$snapshot)||!$k['erfasst_am'])return false;
    if((!empty($k['kuendigungsdatum'])&&$k['kuendigungsdatum']>(new \DateTimeImmutable('today',new \DateTimeZone('Europe/Berlin')))->format('Y-m-d'))||isset($snapshot['statusabgleich'])||
        !in_array($snapshot['personal']['status']??null,['Aktiv','Abgemeldet','Inaktiv','Suspendiert'],true))return false;
    // Cases created by the fixed API explicitly identify their mode and are
    // transactionally synchronized. A later intentional restoration must not
    // be overridden even if imported without a status audit.
    if(isset($snapshot['modus']))return false;
    $matches=termMatches($p);
    if(count($matches)!==1||(int)$matches[0]['id']!==(int)$k['id'])return false;
    return !sql("SELECT 1 FROM personal_audit WHERE personalnummer=? AND zeit>=?
        AND JSON_EXTRACT(aenderungen,'$.status') IS NOT NULL LIMIT 1",
        [(int)$p['personalnummer'],$k['erfasst_am']]);
}
function terminationRecordRepair(array $u,array $p,int $id,bool $automatic): void {
    terminationFinalizePerson($u,$p,$id,true,$automatic);
    sql("UPDATE kuendigungen SET personal_snapshot=JSON_SET(personal_snapshot,'$.statusabgleich',
        JSON_OBJECT('am',DATE_FORMAT(UTC_TIMESTAMP(6),'%Y-%m-%dT%H:%i:%sZ'),'von',?,'alt',?,'automatisch',?)) WHERE id=?",
        [(int)$u['id'],$p['status'],$automatic?1:0,$id]);
}
/** Invoked by the authenticated POST bootstrap, before returning dashboard
 * data. No GET side effects, no client-provided case IDs, no new cases. */
function terminationAutoReconcile(array $u,array $rights): int {
    if(($rights['pers']??0)<2||($rights['kue']??0)<2)return 0;
    $archive=($rights['kuearchiv']??0)>=2;
    $candidates=sql("SELECT k.id,k.personalnummer FROM kuendigungen k
        JOIN personal p ON p.personalnummer=k.personalnummer
        WHERE p.administrativ_geloescht_am IS NULL
          AND p.status IN ('Aktiv','Abgemeldet','Inaktiv','Suspendiert')
          AND JSON_UNQUOTE(JSON_EXTRACT(k.personal_snapshot,'$.quelle'))='bei_erstellung'
          AND JSON_EXTRACT(k.personal_snapshot,'$.modus') IS NULL
          AND JSON_EXTRACT(k.personal_snapshot,'$.ruecknahme') IS NULL
          AND JSON_EXTRACT(k.personal_snapshot,'$.statusabgleich') IS NULL
          AND JSON_UNQUOTE(JSON_EXTRACT(k.personal_snapshot,'$.personal.status')) IN ('Aktiv','Abgemeldet','Inaktiv','Suspendiert')
          AND k.erfasst_am IS NOT NULL
          AND LOWER(TRIM(p.vorname))=LOWER(TRIM(k.vorname))
          AND LOWER(TRIM(p.nachname))=LOWER(TRIM(k.nachname))
          AND p.eintrittsdatum <=> k.eintritt
          AND NOT EXISTS(SELECT 1 FROM personal_audit a WHERE a.personalnummer=p.personalnummer
            AND a.zeit>=k.erfasst_am AND JSON_EXTRACT(a.aenderungen,'$.status') IS NOT NULL)
          AND NOT EXISTS(SELECT 1 FROM personalnummer_neubelegungen a WHERE a.personalnummer=p.personalnummer
            AND a.zeit>k.erfasst_am)
          ".($archive?'':" AND ".terminationCurrentExpr('k'))."
        ORDER BY k.id DESC");
    $count=0;
    foreach($candidates as $candidate){
        $id=(int)$candidate['id'];$nr=(int)$candidate['personalnummer'];
        db()->beginTransaction();
        try{
            $p=sql('SELECT * FROM personal WHERE personalnummer=? FOR UPDATE',[$nr])[0]??null;
            $k=sql('SELECT k.*,'.terminationCurrentExpr('k').' AS aktuell FROM kuendigungen k WHERE k.id=? FOR UPDATE',[$id])[0]??null;
            $snapshot=$k?json_decode((string)($k['personal_snapshot']??'null'),true):null;
            if(!$p||!$k||(!$archive&&!(bool)$k['aktuell'])||!is_array($snapshot)||!terminationLegacyRepairable($p,$k,$snapshot)){
                db()->rollBack();continue;
            }
            // Do not automatically archive an administrator or the actor's
            // own login. The explicit/manual workflow remains available.
            $accounts=sql("SELECT id,rolle FROM users WHERE dienstnummer REGEXP '^[0-9]{1,8}$'
                AND CAST(dienstnummer AS UNSIGNED)=? FOR UPDATE",[$nr]);
            if(array_filter($accounts,fn($a)=>$a['rolle']==='Administrator'||(int)$a['id']===(int)$u['id'])){
                db()->rollBack();continue;
            }
            terminationRecordRepair($u,$p,$id,true);
            db()->commit();$count++;
        }catch(\Throwable $e){
            if(db()->inTransaction())db()->rollBack();
            // A single corrupt/contested legacy case may not block login.
            error_log('[IDV PHP] Automatischer Kündigungsabgleich fehlgeschlagen: Vorgang #'.$id.' · '.get_class($e));
        }
    }
    return $count;
}

function dispatchTerminationEditing(array $u,string $method,string $uri): bool {
    if($method==='POST'&&$uri==='/api/kuendigung'){
        needRight($u,'kue',2);$b=body();
        $mode=$b['modus']??null;
        $nr=filter_var($b['nr']??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);
        if(!$nr||!is_string($b['vorname']??null)||trim($b['vorname'])===''||
            !is_string($b['nachname']??null)||trim($b['nachname'])===''||
            !is_string($b['grund']??null)||trim($b['grund'])===''||strlen(trim($b['grund']))>1000)
            fail(400,'Personalnummer, Name und Kündigungsgrund sind erforderlich (Grund max. 1000 Zeichen).');
        if(!in_array($mode,['personal','historisch'],true))
            fail(409,'Bitte Seite neu laden und zwischen Personalakte kündigen und historischem Eintrag wählen.');
        if($mode==='personal')needRight($u,'pers',2);
        $fields=['personalnummer','vorname','nachname','rang','grund','handy','vertrag',
            'eintritt','urkunde','zeugnis','kuendigung','waffe','copnet','emd','ic',
            'discord','dienstgegenstaende','anzeige'];
        $values=[];
        foreach($fields as $key){
            $v=$key==='personalnummer'?$nr:($b[$key]??null);
            if(in_array($key,['waffe','copnet','emd','ic','discord','dienstgegenstaende'],true))$v=$v?:'Offen';
            if($key==='anzeige')$v=$v?:'Nein';
            if($key==='eintritt')$v=$v?:null;
            if($v!==null&&!is_string($v)&&!is_int($v))fail(400,'Ungültiger Kündigungseintrag');
            if(is_string($v)&&strlen($v)>10000)fail(400,'Eintrag zu lang');
            $values[$key]=$v;
        }
        $entry=$values['eintritt'];
        if($entry!==null&&(!is_string($entry)||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$entry)||
            !checkdate((int)substr($entry,5,2),(int)substr($entry,8,2),(int)substr($entry,0,4))))
            fail(400,'Ungültiges Eintrittsdatum');
        db()->beginTransaction();
        try {
            $rows=sql('SELECT * FROM personal WHERE personalnummer=? FOR UPDATE',[$nr]);
            $p=$rows[0]??null;$saved=null;
            if($mode==='personal'){
                if(!$p||$p['administrativ_geloescht_am']!==null)fail(404,'Personalakte nicht gefunden');
                if(!in_array($p['status'],['Aktiv','Abgemeldet','Inaktiv','Suspendiert','Gekündigt'],true))
                    fail(409,'Diese Personalakte kann nicht gekündigt werden.');
                if(!is_string($b['personal_revision']??null)||(string)$p['row_revision']!==$b['personal_revision'])
                    versionConflict();
                if(!terminationSamePerson($p,$values))fail(409,'Die ausgewählte Personalakte hat sich geändert. Bitte neu laden.');
                if(termMatches($p))
                    fail(409,'Für diese Personalakte besteht bereits eine Kündigung. Bitte den vorhandenen Vorgang öffnen; eindeutige offene Statusabweichungen werden beim Laden automatisch abgeglichen.');
                if($p['status']==='Gekündigt'&&dnTerminationConfirmed($p))
                    fail(409,'Für diese Personalakte besteht bereits ein Kündigungsnachweis im Papierkorb. Bitte den vorhandenen Vorgang wiederherstellen, statt einen zweiten anzulegen.');
                // Authoritative identity fields cannot be changed through the termination form.
                $values['vorname']=$p['vorname'];$values['nachname']=$p['nachname'];
                $values['rang']=$p['dienstgrad'];$values['eintritt']=$p['eintrittsdatum'];
                $snapshot=$p;unset($snapshot['row_revision']);
                $docs=sql('SELECT typ,titel,url,erstellt FROM generierte_dokumente WHERE personalnummer=?',[$nr]);
                $saved=json_encode(['quelle'=>'bei_erstellung','modus'=>'personal','gesichert_am'=>gmdate('Y-m-d\TH:i:s\Z'),
                    'personal'=>$snapshot,'generierte_dokumente'=>$docs],JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
            }else{
                // A manual historical entry must never silently affect or snapshot a current employee.
                if($p&&$p['administrativ_geloescht_am']===null&&
                    terminationSamePerson($p,array_replace($values,['eintritt'=>$entry??$p['eintrittsdatum']])))
                    fail(409,'Die Angaben gehören zur vorhandenen Personalakte. Bitte diese auswählen, statt einen historischen Eintrag anzulegen.');
                $saved=json_encode(['quelle'=>'manuelle_erfassung','modus'=>'historisch'],JSON_THROW_ON_ERROR);
            }
            sql('INSERT INTO kuendigungen('.implode(',',$fields).',personal_snapshot)
                VALUES('.implode(',',array_fill(0,count($fields)+1,'?')).')',[...array_values($values),$saved]);
            $id=(int)db()->lastInsertId();
            if($mode==='personal')terminationFinalizePerson($u,$p,$id,false);
            $record=sql('SELECT *,row_revision AS _revision FROM kuendigungen WHERE id=?',[$id])[0];
            unset($record['personal_snapshot'],$record['row_revision']);
            $record['_revision']=(string)$record['_revision'];
            auditAction($u,($mode==='personal'?'Kündigung angelegt: ':'Historischer Kündigungseintrag angelegt: ')
                .'DN '.$nr.' '.$values['vorname'].' '.$values['nachname'].' · Vorgang #'.$id,'add');
            db()->commit();
        }catch(\Throwable $e){if(db()->inTransaction())db()->rollBack();throw $e;}
        respond(200,$record);
    }
    if($method==='POST'&&preg_match('#^/api/kuendigungen/([1-9][0-9]*)/status-abgleichen$#D',$uri,$m)){
        needRight($u,'kue',2);needRight($u,'pers',2);
        $id=cleanId($m[1]);$revision=expectedRevision();$b=body();
        if(($b['bestaetigt']??null)!==true)fail(400,'Bitte den Statusabgleich ausdrücklich bestätigen.');
        db()->beginTransaction();
        try{
            $initial=sql('SELECT personalnummer FROM kuendigungen WHERE id=?',[$id]);
            if(!$initial)fail(404,'Kündigung nicht gefunden');
            $nr=(int)$initial[0]['personalnummer'];
            $rows=sql('SELECT * FROM personal WHERE personalnummer=? FOR UPDATE',[$nr]);
            $k=lockedTermination($u,$id,$revision);
            $p=$rows[0]??null;$snapshot=json_decode((string)($k['personal_snapshot']??'null'),true);
            if(!$p||$p['administrativ_geloescht_am']!==null||!in_array($p['status'],['Aktiv','Abgemeldet','Inaktiv','Suspendiert'],true)||
                !is_array($snapshot)||!terminationSnapshotMatches($p,$k,$snapshot))
                fail(409,'Kein eindeutiger aktueller Personalbezug. Es wurde nichts geändert.');
            if(!is_string($b['personal_revision']??null)||(string)$p['row_revision']!==$b['personal_revision'])
                versionConflict();
            $matches=termMatches($p);
            if(!$matches||(int)$matches[0]['id']!==$id)
                fail(409,'Nur der neueste, eindeutig zugehörige und nicht zurückgenommene Vorgang kann abgeglichen werden.');
            if(!$k['erfasst_am']||sql("SELECT 1 FROM personal_audit WHERE personalnummer=? AND zeit>?
                AND JSON_EXTRACT(aenderungen,'$.status') IS NOT NULL LIMIT 1",[$nr,$k['erfasst_am']]))
                fail(409,'Nach der Kündigung wurde der Personalstatus bereits geändert. Bitte Verlauf manuell prüfen.');
            terminationRecordRepair($u,$p,$id,false);
            db()->commit();
        }catch(\Throwable $e){if(db()->inTransaction())db()->rollBack();throw $e;}
        respond(200,['ok'=>true,'id'=>$id,'personalnummer'=>$nr,'status'=>'Gekündigt']);
    }
    if($method==='PATCH'&&preg_match('#^/api/kuendigung/([1-9][0-9]*)/dokumente$#D',$uri,$m)){
        needRight($u,'kue',2);$id=cleanId($m[1]);$revision=expectedRevision();$b=body();
        $docs=$b['dokumente']??null;$fields=['vertrag','urkunde','zeugnis','kuendigung'];
        if(!is_array($docs)||array_is_list($docs)||count($docs)!==4||
           array_diff(array_keys($docs),$fields))fail(400,'Ungültige Dokumentangaben');
        $values=[];
        foreach($fields as $f){
            $entry=$docs[$f]??null;
            if(!is_array($entry)||!is_string($entry['name']??null)||!is_string($entry['url']??null))
                fail(400,'Dokumentname und Link müssen Text sein');
            $values[]=terminationDoc(trim($entry['name']),trim($entry['url']),
                ['vertrag'=>'Arbeitsvertrag','urkunde'=>'Ernennungsurkunde',
                  'zeugnis'=>'Arbeitszeugnis','kuendigung'=>'Kündigung'][$f]);
        }
        db()->beginTransaction();
        try{
            lockedTermination($u,$id,$revision);
            $stmt=db()->prepare('UPDATE kuendigungen SET vertrag=?,urkunde=?,zeugnis=?,kuendigung=?
                  WHERE id=? AND row_revision=?');
            $stmt->execute([...$values,$id,$revision]);
            if($stmt->rowCount()!==1)versionConflict();
            $record=sql('SELECT id,vertrag,urkunde,zeugnis,kuendigung,row_revision AS _revision
                FROM kuendigungen WHERE id=?',[$id])[0];
            $record['_revision']=(string)$record['_revision'];
            auditAction($u,'Dokumente in Kündigungsvorgang '.$id.' bearbeitet');
            db()->commit();
        }catch(\Throwable $e){if(db()->inTransaction())db()->rollBack();throw $e;}
        respond(200,['ok'=>true,'dokumente'=>$record,'_revision'=>$record['_revision']]);
    }
    if($method==='PATCH'&&preg_match('#^/api/kuendigung/([1-9][0-9]*)/dokument$#D',$uri,$m)){
        needRight($u,'kue',2);$id=cleanId($m[1]);$rev=expectedRevision();$b=body();
        $field=$b['feld']??null;$name=trim((string)($b['name']??''));$url=trim((string)($b['url']??''));
        if(!in_array($field,['vertrag','urkunde','zeugnis','kuendigung'],true))
            fail(400,'Ungültiger Dokumenteintrag');
        $value=terminationDoc($name,$url);
        db()->beginTransaction();
        try{
            lockedTermination($u,$id,$rev);
            $stmt=db()->prepare('UPDATE kuendigungen SET '.$field.'=? WHERE id=? AND row_revision=?');
            $stmt->execute([$value,$id,$rev]);
            if($stmt->rowCount()!==1)versionConflict();
            auditAction($u,'Kündigungsdokument '.$field.' im Vorgang '.$id.' geändert');
            db()->commit();
        }catch(\Throwable $e){if(db()->inTransaction())db()->rollBack();throw $e;}
        respond(200,['ok'=>true]);
    }
    if($method==='PATCH'&&preg_match('#^/api/kuendigung/([1-9][0-9]*)$#D',$uri,$m)){
        needRight($u,'kue',2);$id=cleanId($m[1]);$rev=expectedRevision();$b=body();
        $options=['waffe'=>['Offen','Informiert'],'copnet'=>['Offen','Entfernt'],
            'emd'=>['Offen','Entfernt'],'ic'=>['Offen','Entfernt'],
            'discord'=>['Offen','Entfernt'],'dienstgegenstaende'=>['Offen','Entfernt'],
            'anzeige'=>['Nein','Ja']];
        if(count($b)!==1||!isset($options[array_key_first($b)]))fail(400,'Ungültiges Feld');
        $field=array_key_first($b);$status=$b[$field];
        if(!in_array($status,$options[$field],true))fail(400,'Ungültiger Status');
        db()->beginTransaction();
        try{
            lockedTermination($u,$id,$rev);
            $stmt=db()->prepare('UPDATE kuendigungen SET '.$field.'=? WHERE id=? AND row_revision=?');
            $stmt->execute([$status,$id,$rev]);
            if($stmt->rowCount()!==1)versionConflict();
            $new=(string)sql('SELECT row_revision FROM kuendigungen WHERE id=?',[$id])[0]['row_revision'];
            auditAction($u,'Kündigung '.$id.': '.$field.' → '.$status);
            db()->commit();
        }catch(\Throwable $e){if(db()->inTransaction())db()->rollBack();throw $e;}
        respond(200,['ok'=>true,'_revision'=>$new]);
    }
    if($method==='DELETE'&&preg_match('#^/api/kuendigung/([1-9][0-9]*)$#D',$uri,$m)){
        needRight($u,'kue',2);$id=cleanId($m[1]);$rev=expectedRevision();
        db()->beginTransaction();
        try{
            $record=lockedTermination($u,$id,$rev);
            unset($record['row_revision'],$record['aktuell']);
            foreach(['personal_snapshot'] as $field){
                if(is_string($record[$field]??null))$record[$field]=json_decode($record[$field],true);
            }
            $title=trim(($record['vorname']??'').' '.($record['nachname']??''))?:'Kündigung '.$id;
            sql("INSERT INTO idv_papierkorb(bereich,schluessel,titel,datensatz,geloescht_von)
                 VALUES('kuendigungen',?,?,?,?)",[
                (string)$id,$title,json_encode($record,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR),$u['id']
            ]);
            sql('DELETE FROM kuendigungen WHERE id=?',[$id]);
            auditAction($u,'Kündigung in Papierkorb verschoben: '.$id,'del');
            db()->commit();
        }catch(\Throwable $e){if(db()->inTransaction())db()->rollBack();throw $e;}
        respond(200,['ok'=>true,'im_papierkorb'=>true]);
    }
    return false;
}
