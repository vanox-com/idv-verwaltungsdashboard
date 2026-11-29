<?php
declare(strict_types=1);
namespace IDV;

function surveyAllowed(array $u): bool {return in_array($u['rolle']??'',['Leitungsdienst','Administrator'],true);}
function surveySchema(): bool {
    $r=sql("SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('idv_umfragen','idv_umfrage_antworten')");
    return (int)($r[0]['n']??0)===2;
}
function surveyInstall(array $u): never {
    if($u['rolle']!=='Administrator')fail(403,'Nur Administratoren dürfen die Erweiterung einrichten.');
    if((body()['bestaetigung']??null)!=='BACKUP_UMFRAGEN')fail(400,'Aktuelles Backup bestätigen.');
    $lock=sql("SELECT GET_LOCK('idv_umfragen_schema',10) AS ok");
    if((int)($lock[0]['ok']??0)!==1)fail(503,'Einrichtung läuft bereits.');
    try{
        db()->exec("CREATE TABLE IF NOT EXISTS idv_umfragen (
          id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          token CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
          titel VARCHAR(200) NOT NULL, beschreibung TEXT NOT NULL, fragen JSON NOT NULL,
          offen TINYINT(1) NOT NULL DEFAULT 1, erstellt_von INT NOT NULL,
          erstellt_am DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        db()->exec("CREATE TABLE IF NOT EXISTS idv_umfrage_antworten (
          id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          umfrage_id BIGINT UNSIGNED NOT NULL, teilnehmer_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
          antworten JSON NOT NULL, erstellt_am DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
          UNIQUE KEY umfrage_teilnahme (umfrage_id,teilnehmer_hash),
          FOREIGN KEY (umfrage_id) REFERENCES idv_umfragen(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    }finally{sql("SELECT RELEASE_LOCK('idv_umfragen_schema')");}
    if(!surveySchema())fail(503,'Einrichtung unvollständig.');
    auditAction($u,'Umfragen-Datenbank eingerichtet','add');respond(200,['ok'=>true]);
}
function surveyText($value,int $max,bool $required=true): string {
    if(!is_string($value)||strlen($value)>$max||($required&&trim($value)===''))fail(400,'Ungültiger oder zu langer Umfragetext.');
    return trim($value);
}
function surveyQuestions($input): array {
    if(!is_array($input)||!array_is_list($input)||count($input)<1||count($input)>40)fail(400,'1 bis 40 Fragen erforderlich.');
    $out=[];
    foreach($input as $q){
        if(!is_array($q)||!in_array($q['typ']??null,['single','multi','text'],true))fail(400,'Ungültiger Fragetyp.');
        $type=$q['typ'];$opts=[];
        if($type!=='text'){
            $raw=$q['optionen']??null;
            if(!is_array($raw)||!array_is_list($raw)||count($raw)<2||count($raw)>20)fail(400,'2 bis 20 Auswahlmöglichkeiten erforderlich.');
            foreach($raw as $opt)$opts[]=surveyText($opt,500);
            if(count(array_unique($opts))!==count($opts))fail(400,'Doppelte Auswahlmöglichkeiten.');
        }
        $out[]=['titel'=>surveyText($q['titel']??null,2000),'typ'=>$type,'pflicht'=>($q['pflicht']??true)===true,'optionen'=>$opts];
    }
    if(strlen(surveyJson($out))>65536)fail(400,'Umfrage insgesamt zu lang.');
    return $out;
}
// Store settings alongside questions in the existing JSON column.
 // Legacy question arrays remain anonymous and unchanged.
function surveyNameMode($mode): string {
    if(!in_array($mode,['required','optional','anonymous'],true))fail(400,'Ungültige Namensabfrage.');
    return $mode;
}
function surveyConfig(array $raw): array {
    if(array_is_list($raw))return ['fragen'=>$raw,'namensmodus'=>'anonymous','art'=>'umfrage'];
    return ['fragen'=>$raw['fragen'],'namensmodus'=>surveyNameMode($raw['namensmodus']??null),'art'=>surveyKind($raw['art']??'umfrage')];
}
function surveyArchivedAt(array $raw): ?string {
    $value=$raw['archiviert_am']??null;
    return is_string($value)&&$value!==''?$value:null;
}
function surveyArchiveTransition(array $raw,bool $open,bool $archive,string $now,int $actor): array {
    $archived=surveyArchivedAt($raw)!==null;
    if($archive===$archived)return $raw;
    if($archive&&$open)fail(409,'Bitte zuerst schließen, bevor der Vorgang archiviert wird.');
    if(array_is_list($raw))$raw=surveyConfig($raw);
    if($archive){$raw['archiviert_am']=$now;$raw['archiviert_von']=$actor;}
    else{unset($raw['archiviert_am'],$raw['archiviert_von']);}
    return $raw;
}
function surveyKind($kind): string {
    if(!in_array($kind,['umfrage','bewerbung'],true))fail(400,'Ungültige Formularart.');
    return $kind;
}
function surveyLink(string $kind,string $token): string {
    return ($kind==='bewerbung'?'/bewerbung.html#':'/umfrage.html#').$token;
}
function surveyApplicationStatus($status): string {
    if(!in_array($status,['neu','in_pruefung','gespraech','angenommen','abgelehnt'],true))fail(400,'Ungültiger Bewerbungsstatus.');
    return $status;
}
function surveyApplicationMeta(array $values,int $count): array {
    $meta=$values[$count+1]??[];
    return ['status'=>is_array($meta)?surveyApplicationStatus($meta['status']??'neu'):'neu',
        'notiz'=>is_array($meta)?(string)($meta['notiz']??''):'',
        'revision'=>is_array($meta)?(int)($meta['revision']??0):0];
}
function surveyParticipantName(string $mode,$name): string {
    if($mode==='anonymous')return '';
    $name=surveyText($name??'',160,$mode==='required');
    if($name!==''&&preg_match('/[\x00-\x1f\x7f]/u',$name))fail(400,'Ungültiger Name.');
    return $name;
}
function surveyAnswers(array $qs,$input): array {
    if(!is_array($input)||!array_is_list($input)||count($input)!==count($qs))fail(400,'Antworten unvollständig.');
    $out=[];
    foreach($qs as $i=>$q){
        $a=$input[$i];
        if($q['typ']==='text'){$out[]=surveyText($a,4000,$q['pflicht']);continue;}
        if(!is_array($a)||!array_is_list($a)||count($a)>count($q['optionen'])||($q['pflicht']&&!$a)||($q['typ']==='single'&&count($a)>1))fail(400,'Ungültige Auswahl bei Frage '.($i+1));
        foreach($a as $v)if(!is_int($v)||$v<0||$v>=count($q['optionen']))fail(400,'Ungültige Auswahl.');
        if(count(array_unique($a))!==count($a))fail(400,'Doppelte Auswahl.');
        sort($a);$out[]=$a;
    }
    if(strlen(surveyJson($out))>16384)fail(400,'Antworten insgesamt zu lang.');
    return $out;
}
function surveyJson($value): string {return json_encode($value,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);}
function surveyDecode(string $value): array {return json_decode($value,true,64,JSON_THROW_ON_ERROR);}
function surveySummary(array $qs,iterable $rows): array {
    $out=array_map(fn($q)=>['beantwortet'=>0,'anzahl'=>array_fill(0,count($q['optionen']),0),'texte'=>[]],$qs);
    foreach($rows as $row){
        foreach($qs as $i=>$q){
            $a=$row[$i]??null;
            if($q['typ']==='text'){
                if(is_string($a)&&trim($a)!==''){
                    $out[$i]['beantwortet']++;
                    if(count($out[$i]['texte'])<30)$out[$i]['texte'][]=$a;
                }
            }elseif(is_array($a)&&$a){
                $out[$i]['beantwortet']++;
                foreach($a as $v)if(is_int($v)&&isset($out[$i]['anzahl'][$v]))$out[$i]['anzahl'][$v]++;
            }
        }
    }
    return $out;
}
function surveyRows(int $id,int $maxId): \Generator {
    $last=0;
    do{
        $batch=sql('SELECT id,antworten FROM idv_umfrage_antworten WHERE umfrage_id=? AND id>? AND id<=? ORDER BY id LIMIT 100',[$id,$last,$maxId]);
        foreach($batch as $row){$last=(int)$row['id'];yield surveyDecode($row['antworten']);}
    }while(count($batch)===100);
}
function surveyGuest(string $method,string $uri): never {
    if($method!=='POST'||!in_array($uri,['/api/umfrage-gast/status','/api/umfrage-gast/abgeben'],true))fail(404,'Nicht gefunden.');
    if(!surveySchema())fail(503,'Umfragen noch nicht eingerichtet.');
    $b=body();$token=$b['token']??null;
    if(!is_string($token)||!preg_match('/^[a-f0-9]{64}$/D',$token))fail(404,'Ungültiger Umfragelink.');
    $browser=$b['teilnahme']??null;
    if(!is_string($browser)||!preg_match('/^[a-f0-9]{64}$/D',$browser))fail(400,'Teilnahme-ID fehlt.');
    $hash=hash('sha256',$token.':'.$browser);
    $submit=$uri==='/api/umfrage-gast/abgeben';
    if($submit)db()->beginTransaction();
    try{
        $rows=sql('SELECT id,titel,beschreibung,fragen,offen FROM idv_umfragen WHERE token=?'.($submit?' FOR UPDATE':''),[$token]);
        if(!$rows)fail(404,'Umfrage nicht gefunden.');
        $s=$rows[0];$raw=surveyDecode($s['fragen']);$config=surveyConfig($raw);$qs=$config['fragen'];$id=(int)$s['id'];$open=(bool)$s['offen']&&surveyArchivedAt($raw)===null;
        $done=(bool)sql('SELECT id FROM idv_umfrage_antworten WHERE umfrage_id=? AND teilnehmer_hash=?',[$id,$hash]);
        if($submit){
            if($done){db()->commit();respond(200,['ok'=>true,'abgegeben'=>true]);}
            if(!$open)fail(409,'Dieses Formular ist geschlossen.');
            $count=sql('SELECT COUNT(*) AS n FROM idv_umfrage_antworten WHERE umfrage_id=?',[$id]);
            if((int)$count[0]['n']>=10000)fail(409,'Teilnahmelimit erreicht.');
            $answers=surveyAnswers($qs,$b['antworten']??null);
            $name=surveyParticipantName($config['namensmodus'],$b['name']??null);
            if($config['namensmodus']!=='anonymous')$answers[]=$name;
            sql('INSERT INTO idv_umfrage_antworten(umfrage_id,teilnehmer_hash,antworten) VALUES(?,?,?)',[$id,$hash,surveyJson($answers)]);
            db()->commit();respond(201,['ok'=>true,'abgegeben'=>true]);
        }
        respond(200,['titel'=>$s['titel'],'beschreibung'=>$s['beschreibung'],'fragen'=>$qs,'namensmodus'=>$config['namensmodus'],'art'=>$config['art'],'offen'=>$open,'abgegeben'=>$done]);
    }catch(\Throwable $e){if(db()->inTransaction())db()->rollBack();throw $e;}
}
function surveyDispatch(array $u,string $method,string $uri): never {
    if($method==='POST'&&$uri==='/api/umfragen/setup')surveyInstall($u);
    if(!surveyAllowed($u))fail(403,'Umfragen und interne Stellenausschreibungen nur für Leitungsdienst und Administratoren.');
    if(!surveySchema()){
        if($method==='GET'&&$uri==='/api/umfragen')respond(200,['bereit'=>false,'admin'=>$u['rolle']==='Administrator']);
        fail(503,'Umfragen noch nicht eingerichtet.');
    }
    if($method==='GET'&&$uri==='/api/umfragen'){
        $kind=surveyKind($_GET['art']??'umfrage');
        $archive=$_GET['archiv']??'0';
        if(!in_array($archive,['0','1'],true))fail(400,'Ungültige Archivansicht.');
        $page=filter_var($_GET['seite']??1,FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>1000000]]);
        if(!$page)fail(400,'Ungültige Seite.');
        $offset=($page-1)*50;
        $archiveExpr="NULLIF(JSON_UNQUOTE(JSON_EXTRACT(s.fragen,'$.archiviert_am')),'null')";
        $filter=$archive==='1'?"$archiveExpr IS NOT NULL":"$archiveExpr IS NULL";
        $order=$archive==='1'?"archiviert_am DESC,s.id DESC":"s.id DESC";
        $rows=sql("SELECT s.id,s.token,s.titel,s.offen,s.erstellt_am,$archiveExpr AS archiviert_am, (SELECT COUNT(*) FROM idv_umfrage_antworten a WHERE a.umfrage_id=s.id) AS teilnahmen FROM idv_umfragen s WHERE COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.fragen,'$.art')),'umfrage')=? AND $filter ORDER BY $order LIMIT 51 OFFSET ".$offset,[$kind]);
        $stats=sql("SELECT COUNT(*) AS gesamt,COALESCE(SUM(CASE WHEN $archiveExpr IS NULL AND s.offen=1 THEN 1 ELSE 0 END),0) AS offen,COALESCE(SUM(CASE WHEN $archiveExpr IS NULL AND s.offen=0 THEN 1 ELSE 0 END),0) AS geschlossen,COALESCE(SUM(CASE WHEN $archiveExpr IS NOT NULL THEN 1 ELSE 0 END),0) AS archiv,COALESCE(SUM((SELECT COUNT(*) FROM idv_umfrage_antworten a WHERE a.umfrage_id=s.id)),0) AS teilnahmen FROM idv_umfragen s WHERE COALESCE(JSON_UNQUOTE(JSON_EXTRACT(s.fragen,'$.art')),'umfrage')=?",[$kind])[0];
        respond(200,['bereit'=>true,'umfragen'=>array_slice($rows,0,50),'mehr'=>count($rows)>50,'statistik'=>array_map('intval',$stats)]);
    }
    if($method==='POST'&&$uri==='/api/umfragen'){
        $b=body();$title=surveyText($b['titel']??null,200);$desc=surveyText($b['beschreibung']??'',8000,false);$qs=surveyQuestions($b['fragen']??null);
        $kind=surveyKind($b['art']??'umfrage');
        $mode=$kind==='bewerbung'?'required':surveyNameMode($b['namensmodus']??'required');
        $token=bin2hex(random_bytes(32));
        sql('INSERT INTO idv_umfragen(token,titel,beschreibung,fragen,erstellt_von) VALUES(?,?,?,?,?)',[$token,$title,$desc,surveyJson(['fragen'=>$qs,'namensmodus'=>$mode,'art'=>$kind]),$u['id']]);
        $id=(int)db()->lastInsertId();auditAction($u,($kind==='bewerbung'?'Stellenausschreibung':'Umfrage').' erstellt: '.$title,'add');
        respond(201,['id'=>$id,'link'=>surveyLink($kind,$token)]);
    }
    if(!preg_match('#^/api/umfragen/([1-9][0-9]*)(?:/(status|freitext|teilnahmen|bewerbungsstatus|beschreibung|archiv))?$#D',$uri,$m))fail(404,'Nicht gefunden.');
    $id=cleanId($m[1]);$action=$m[2]??'';
    $rows=sql('SELECT * FROM idv_umfragen WHERE id=?',[$id]);if(!$rows)fail(404,'Umfrage nicht gefunden.');
    $s=$rows[0];$raw=surveyDecode($s['fragen']);$config=surveyConfig($raw);$qs=$config['fragen'];$archived=surveyArchivedAt($raw);
    if($method==='GET'&&$action===''){
        $stats=sql('SELECT COUNT(*) AS n,COALESCE(MAX(id),0) AS max_id FROM idv_umfrage_antworten WHERE umfrage_id=?',[$id])[0];
        $applicationCounts=[];
        if($config['art']==='bewerbung'){
            $path='$['.(count($qs)+1).'].status';
            foreach(sql("SELECT COALESCE(JSON_UNQUOTE(JSON_EXTRACT(antworten,?)),'neu') AS status,COUNT(*) AS n FROM idv_umfrage_antworten WHERE umfrage_id=? GROUP BY status",[$path,$id]) as $r)$applicationCounts[$r['status']]=(int)$r['n'];
        }
        respond(200,['bewerbungsstatistik'=>$applicationCounts,'id'=>$id,'titel'=>$s['titel'],'beschreibung'=>$s['beschreibung'],'fragen'=>$qs,'namensmodus'=>$config['namensmodus'],'art'=>$config['art'],'offen'=>(bool)$s['offen']&&$archived===null,'archiviert_am'=>$archived,'link'=>surveyLink($config['art'],$s['token']),'teilnahmen'=>(int)$stats['n'],'ergebnisse'=>surveySummary($qs,surveyRows($id,(int)$stats['max_id']))]);
    }
    if($method==='GET'&&$action==='teilnahmen'){
        if($config['namensmodus']==='anonymous')fail(403,'Diese Umfrage ist anonym.');
        $page=filter_var($_GET['seite']??1,FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>334]]);
        if(!$page)fail(400,'Ungültige Seite.');
        $offset=($page-1)*30;
        $statusFilter=$_GET['status']??'';
        $where='umfrage_id=?';$args=[$id];
        if($statusFilter!==''){
            if($config['art']!=='bewerbung')fail(400,'Statusfilter nur für Bewerbungen.');
            $statusFilter=surveyApplicationStatus($statusFilter);
            $where.=" AND COALESCE(JSON_UNQUOTE(JSON_EXTRACT(antworten,?)),'neu')=?";
            $args[]='$['.(count($qs)+1).'].status';$args[]=$statusFilter;
        }
        $rows=sql('SELECT id,antworten,erstellt_am FROM idv_umfrage_antworten WHERE '.$where.' ORDER BY id DESC LIMIT 31 OFFSET '.$offset,$args);
        $out=[];
        foreach(array_slice($rows,0,30) as $row){
            $values=surveyDecode($row['antworten']);
            $entry=['name'=>(string)($values[count($qs)]??''),'antworten'=>array_slice($values,0,count($qs)),'erstellt_am'=>$row['erstellt_am']];
            if($config['art']==='bewerbung')$entry+=['id'=>(int)$row['id']]+surveyApplicationMeta($values,count($qs));
            $out[]=$entry;
        }
        respond(200,['teilnahmen'=>$out,'mehr'=>count($rows)>30]);
    }
    if($method==='POST'&&$action==='beschreibung'){
        $b=body();$desc=surveyText($b['beschreibung']??null,8000,false);
        $previous=$b['bisher']??null;
        if(!is_string($previous)||strlen($previous)>8000)fail(400,'Bisheriger Beschreibungstext fehlt.');
        db()->beginTransaction();
        try{
            $locked=sql('SELECT beschreibung FROM idv_umfragen WHERE id=? FOR UPDATE',[$id]);
            if(!$locked){db()->rollBack();fail(404,'Formular nicht gefunden.');}
            if($locked[0]['beschreibung']!==$previous){db()->rollBack();fail(409,'Beschreibung wurde inzwischen geändert. Bitte neu öffnen.');}
            sql('UPDATE idv_umfragen SET beschreibung=? WHERE id=?',[$desc,$id]);
            auditAction($u,'Beschreibung des Formulars #'.$id.' bearbeitet','edit');
            db()->commit();respond(200,['ok'=>true]);
        }catch(\Throwable $e){if(db()->inTransaction())db()->rollBack();throw $e;}
    }
    if($method==='POST'&&$action==='bewerbungsstatus'){
        if($config['art']!=='bewerbung')fail(400,'Keine Stellenausschreibung.');
        $b=body();$application=filter_var($b['id']??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);
        $revision=$b['revision']??null;
        if(!$application||!is_int($revision)||$revision<0)fail(400,'Ungültige Bewerbung oder Revision.');
        $status=surveyApplicationStatus($b['status']??null);$note=surveyText($b['notiz']??'',4000,false);
        db()->beginTransaction();
        try{
            $found=sql('SELECT antworten FROM idv_umfrage_antworten WHERE id=? AND umfrage_id=? FOR UPDATE',[$application,$id]);
            if(!$found){db()->rollBack();fail(404,'Bewerbung nicht gefunden.');}
            $values=surveyDecode($found[0]['antworten']);$count=count($qs);
            $meta=surveyApplicationMeta($values,$count);
            if($meta['revision']!==$revision){db()->rollBack();fail(409,'Bewerbung wurde inzwischen bearbeitet. Bitte aktualisieren.');}
            $values[$count+1]=['status'=>$status,'notiz'=>$note,'revision'=>$revision+1];
            sql('UPDATE idv_umfrage_antworten SET antworten=? WHERE id=? AND umfrage_id=?',[surveyJson($values),$application,$id]);
            auditAction($u,'Bewerbungsstatus #'.$application.' in Ausschreibung #'.$id.' geändert: '.$status);
            db()->commit();respond(200,['ok'=>true]);
        }catch(\Throwable $e){if(db()->inTransaction())db()->rollBack();throw $e;}
    }
    if($method==='GET'&&$action==='freitext'){
        $i=filter_var($_GET['frage']??null,FILTER_VALIDATE_INT);
        $page=filter_var($_GET['seite']??1,FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>334]]);
        if($i===false||$i===null||!isset($qs[$i])||$qs[$i]['typ']!=='text'||!$page)fail(400,'Ungültige Freitextfrage oder Seite.');
        $path='$['.$i.']';$offset=($page-1)*30;
        $rows=sql("SELECT JSON_UNQUOTE(JSON_EXTRACT(antworten,?)) AS text
            FROM idv_umfrage_antworten WHERE umfrage_id=? AND TRIM(JSON_UNQUOTE(JSON_EXTRACT(antworten,?)))<>''
            ORDER BY id LIMIT 31 OFFSET ".$offset,[$path,$id,$path]);
        respond(200,['texte'=>array_column(array_slice($rows,0,30),'text'),'mehr'=>count($rows)>30]);
    }
    if($method==='POST'&&in_array($action,['status','archiv'],true)){
        $b=body();$key=$action==='archiv'?'archiviert':'offen';
        if(!is_bool($b[$key]??null))fail(400,'Ungültiger Status.');
        $pdo=db();$pdo->beginTransaction();
        try{
            $locked=sql('SELECT fragen,offen FROM idv_umfragen WHERE id=? FOR UPDATE',[$id]);
            if(!$locked){$pdo->rollBack();fail(404,'Formular nicht gefunden.');}
            $raw=surveyDecode($locked[0]['fragen']);
            $label=surveyConfig($raw)['art']==='bewerbung'?'Stellenausschreibung':'Umfrage';
            if($action==='archiv'){
                $next=surveyArchiveTransition($raw,(bool)$locked[0]['offen'],$b[$key],gmdate('Y-m-d H:i:s'),(int)$u['id']);
                if($next!==$raw){
                    sql('UPDATE idv_umfragen SET fragen=?,offen=0 WHERE id=?',[surveyJson($next),$id]);
                    auditAction($u,$label.' #'.$id.($b[$key]?' archiviert':' aus Archiv wiederhergestellt'),'edit');
                }
            }else{
                if(surveyArchivedAt($raw)!==null){$pdo->rollBack();fail(409,'Bitte zuerst aus dem Archiv wiederherstellen.');}
                sql('UPDATE idv_umfragen SET offen=? WHERE id=?',[$b[$key]?1:0,$id]);
                auditAction($u,$label.' #'.$id.($b[$key]?' geöffnet':' geschlossen'),'edit');
            }
            $pdo->commit();respond(200,['ok'=>true]);
        }catch(\Throwable $e){if($pdo->inTransaction())$pdo->rollBack();throw $e;}
    }
    fail(405,'Nicht erlaubt.');
}
