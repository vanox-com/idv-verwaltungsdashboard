<?php
declare(strict_types=1);
namespace IDV;

const DUTY_BASE='https://v2.ucp.identityvalley.de/api/v1/arbeitszeit';
const DUTY_SCOPES=['summary'=>'arbeitszeit:read','days'=>'arbeitszeit:read','sessions'=>'arbeitszeit:sessions','live'=>'arbeitszeit:live'];
function dutyAllowed(array $u): bool {
    if(($u['rolle']??'')==='Administrator')return true;
    return in_array($u['rolle']??'',['Leitungsdienst','Polizeirat'],true)&&(int)(rights($u)['dienstzeiten']??0)>=1;
}
function dutyConfigAllowed(array $u): bool {return ($u['rolle']??'')==='Administrator';}
function dutyValidKey(string $key): bool {return preg_match('/^idvk_[A-Za-z0-9_-]{20,200}$/D',$key)===1;}
function dutyPrivate(): string {
    $base=dirname(__DIR__).'/private';
    if(!is_dir($base)&&!@mkdir($base,0700,true)&&!is_dir($base))throw new \RuntimeException('Privater Speicher fehlt.');
    $real=realpath($base);$doc=(string)($_SERVER['DOCUMENT_ROOT']??'');
    if($real===false||is_link($base))throw new \RuntimeException('Unsicherer Speicher.');
    foreach([realpath(dirname(__DIR__).'/public'),$doc!==''?realpath($doc):false] as $web)
        if($web!==false&&($real===$web||str_starts_with($real,$web.DIRECTORY_SEPARATOR)))throw new \RuntimeException('Privater Speicher im Webverzeichnis.');
    $dir=$real.'/dienstzeiten';
    if(!is_dir($dir)&&!@mkdir($dir,0700)&&!is_dir($dir))throw new \RuntimeException('Privater Speicher fehlt.');
    if(is_link($dir)||realpath($dir)!==$dir)throw new \RuntimeException('Unsicherer Speicher.');
    @chmod($dir,0700);return $dir;
}
function dutyKey(): string {
    $env=trim((string)getenv('IDV_API_KEY'));
    if($env!==''){if(!dutyValidKey($env))throw new \RuntimeException('Ungültige Serverkonfiguration.');return $env;}
    $path=dutyPrivate().'/api.key';
    if(is_link($path))throw new \RuntimeException('Unsicherer Schlüsselpfad.');
    if(!is_file($path))return '';
    $key=trim((string)@file_get_contents($path));
    if(!dutyValidKey($key))throw new \RuntimeException('Ungültige Serverkonfiguration.');
    return $key;
}
function dutyWrite(string $path,string $value): void {
    $dir=dirname($path);$temp=tempnam($dir,'.tmp-');
    if($temp===false)throw new \RuntimeException('Privater Speicher nicht beschreibbar.');
    try{
        if(!chmod($temp,0600)||file_put_contents($temp,$value,LOCK_EX)!==strlen($value)||!rename($temp,$path))
            throw new \RuntimeException('Speichern fehlgeschlagen.');
    }finally{if(is_file($temp))@unlink($temp);}
}
function dutyDate(string $day): bool {
    if(!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$day))return false;
    [$y,$m,$d]=array_map('intval',explode('-',$day));return checkdate($m,$d,$y);
}
function dutyQuery(string $path,array $q): array {
    if(!isset(DUTY_SCOPES[$path]))fail(404,'Unbekannte Dienstzeitenansicht.');
    if($path==='live')return [];
    $today=new \DateTimeImmutable('today',new \DateTimeZone('Europe/Berlin'));
    $from=$q['from']??$today->modify('-6 days')->format('Y-m-d');$to=$q['to']??$today->format('Y-m-d');
    if(!is_string($from)||!is_string($to)||!dutyDate($from)||!dutyDate($to)||$from>$to||$to>$today->format('Y-m-d')||
        (new \DateTimeImmutable($from))->diff(new \DateTimeImmutable($to))->days>91)fail(400,'Zeitraum: maximal 92 Tage einschließlich, keine zukünftigen Tage.');
    $page=filter_var($q['page']??1,FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>10000]]);
    if(!$page)fail(400,'Ungültige Seite.');
    $out=['from'=>$from,'to'=>$to,'page'=>$page,'per_page'=>$path==='summary'?200:50];
    if($path==='summary'){$out['sort']='minuten';$out['order']='desc';}
    elseif(isset($q['citizenid'])&&$q['citizenid']!==''){
        if(!is_string($q['citizenid'])||!preg_match('/^[A-Za-z0-9_-]{1,100}$/D',$q['citizenid']))fail(400,'Ungültige Charakter-ID.');
        $out['citizenid']=$q['citizenid'];
    }
    return $out;
}
function dutyRequest(string $key,string $path,array $q=[],bool $fresh=false): array {
    if(!dutyValidKey($key)||($path!=='me'&&!isset(DUTY_SCOPES[$path])))throw new \LogicException('Unzulässige API-Anfrage.');
    if(!function_exists('curl_init'))fail(503,'PHP-curl fehlt auf dem Hoster.');
    $dir=dutyPrivate();$prefix=hash('sha256',$key);
    $cache=$dir.'/cache-'.hash('sha256',$prefix.'|'.$path.'|'.http_build_query($q)).'.json';
    $readCache=static function()use($cache,$fresh): ?array {
        if($fresh)return null;clearstatcache(true,$cache);
        if(!is_file($cache)||filemtime($cache)<time()-120)return null;
        $saved=json_decode((string)@file_get_contents($cache),true);
        return is_array($saved)&&isset($saved['data'])?$saved+['cache'=>true]:null;
    };
    // Cached reads never contend with a slow upstream request.
    if(($saved=$readCache())!==null)return $saved;
    $lock=@fopen($dir.'/requests.lock','c');
    if(!$lock)fail(503,'Dienstzeiten-Zwischenspeicher nicht verfügbar.');
    @chmod($dir.'/requests.lock',0600);
    $answer=null;$error=null;$status=502;
    try{
        $deadline=microtime(true)+2.5;
        while(!flock($lock,LOCK_EX|LOCK_NB)){
            if(($saved=$readCache())!==null)return $saved;
            if(microtime(true)>=$deadline){header('Retry-After: 2');fail(503,'Dienstzeiten werden gerade abgerufen. Bitte kurz erneut versuchen.');}
            usleep(100000);
        }
        if(($saved=$readCache())!==null)return $saved;
        $now=time();
        // No persistent historical mirror: expired cache entries are purged.
        foreach(glob($dir.'/cache-*.json')?:[] as $old)if(is_file($old)&&filemtime($old)<$now-300)@unlink($old);
        $cache=$dir.'/cache-'.hash('sha256',$prefix.'|'.$path.'|'.http_build_query($q)).'.json';
        if(!$fresh&&is_file($cache)&&filemtime($cache)>=$now-120){
            $saved=json_decode((string)file_get_contents($cache),true);
            if(is_array($saved)&&isset($saved['data']))return $saved+['cache'=>true];
        }
        $rateFile=$dir.'/rate-'.$prefix.'.json';$rate=is_file($rateFile)?json_decode((string)file_get_contents($rateFile),true):[];
        $rate=is_array($rate)?$rate:[];$times=array_values(array_filter($rate['times']??[],fn($t)=>is_int($t)&&$t>$now-60));
        if((int)($rate['until']??0)>$now||count($times)>=50){$error='API-Limit erreicht. Bitte in etwa einer Minute erneut versuchen.';$status=429;}
        else{
            $times[]=$now;dutyWrite($rateFile,json_encode(['times'=>$times,'until'=>0],JSON_THROW_ON_ERROR));
            $url=DUTY_BASE.'/'.$path.($q?'?'.http_build_query($q,'','&',PHP_QUERY_RFC3986):'');
            $ch=curl_init($url);$retry=60;$bytes='';
            curl_setopt_array($ch,[CURLOPT_HTTPHEADER=>['Authorization: Bearer '.$key,'Accept: application/json'],CURLOPT_HTTPGET=>true,
                CURLOPT_CONNECTTIMEOUT=>5,CURLOPT_TIMEOUT=>12,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,
                CURLOPT_HEADERFUNCTION=>function($ch,$line)use(&$retry){if(preg_match('/^Retry-After:\s*(\d+)/i',$line,$m))$retry=max(1,min(3600,(int)$m[1]));return strlen($line);},
                CURLOPT_WRITEFUNCTION=>function($ch,$chunk)use(&$bytes){if(strlen($bytes)+strlen($chunk)>4000000)return 0;$bytes.=$chunk;return strlen($chunk);}]);
            $ok=curl_exec($ch);$http=(int)curl_getinfo($ch,CURLINFO_HTTP_CODE);curl_close($ch);
            $json=json_decode($bytes,true);
            if($ok===false){$error='UCP-Schnittstelle nicht erreichbar. PHP-Verbindung und Serverfreigabe prüfen.';}
            elseif($http!==200){
                $code=$json['error']['code']??'';
                $error=match($code){'unauthorized','key_inactive'=>'API-Schlüssel ungültig, abgelaufen oder widerrufen.','missing_scope'=>'Dem API-Schlüssel fehlt eine Berechtigung.','ip_not_allowed'=>'Die Server-IP ist im UCP nicht freigegeben.','rate_limited'=>'API-Limit erreicht. Später erneut versuchen.',default=>'UCP meldet HTTP '.$http.'.'};
                $status=$http===429?429:($http===422?422:502);
                if($http===429)dutyWrite($rateFile,json_encode(['times'=>$times,'until'=>$now+$retry],JSON_THROW_ON_ERROR));
            }elseif(!is_array($json)||!is_array($json['data']??null)){$error='Unerwartetes API-Antwortformat.';}
            else{
                $answer=['data'=>$json['data'],'meta'=>is_array($json['meta']??null)?$json['meta']:[]];
                if($path==='me')$answer['data']=array_intersect_key($answer['data'],array_flip(['job','scopes','laeuft_ab']));
                dutyWrite($cache,json_encode($answer,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE));
            }
        }
    }finally{if(is_resource($lock)){flock($lock,LOCK_UN);fclose($lock);}}
    if($error!==null)fail($status,$error);
    return $answer+['cache'=>false];
}
function dutyMe(string $key,bool $fresh=false): array {
    $r=dutyRequest($key,'me',[],$fresh)['data'];
    if(($r['job']??null)!=='police')fail(422,'Der Schlüssel gehört nicht zur Fraktion police.');
    $scopes=array_values(array_intersect(array_values(DUTY_SCOPES),is_array($r['scopes']??null)?$r['scopes']:[]));
    return ['job'=>'police','scopes'=>array_values(array_unique($scopes)),'laeuft_ab'=>$r['laeuft_ab']??null];
}
function dutyDispatch(array $u,string $method,string $uri): never {
    if(!dutyAllowed($u))fail(403,'Kein Dienstzeiten-Recht.');
    $admin=dutyConfigAllowed($u);$path=substr($uri,strlen('/api/dienstzeiten/'));
    if($path==='config'){
        if($method==='GET'){
            try{$key=dutyKey();}catch(\Throwable $e){respond(200,['bereit'=>false,'admin'=>$admin,'hinweis'=>'Privater Schlüsselspeicher nicht verfügbar.']);}
            respond(200,['bereit'=>$key!==''&&function_exists('curl_init'),'admin'=>$admin,'env'=>trim((string)getenv('IDV_API_KEY'))!=='','hinweis'=>!function_exists('curl_init')?'PHP-curl fehlt.':null]);
        }
        if($method!=='POST'||!$admin)fail(403,'Nur Administratoren dürfen die Verbindung ändern.');
        if(!secureRequest())fail(403,'API-Schlüssel nur über HTTPS eingeben.');
        if(trim((string)getenv('IDV_API_KEY'))!=='')fail(409,'API-Schlüssel wird über die Serverumgebung verwaltet.');
        $b=body();$dir=dutyPrivate();$file=$dir.'/api.key';
        if(is_link($file))fail(503,'Unsicherer Schlüsselpfad.');
        if(($b['aktion']??'')==='entfernen'){
            if(is_file($file)&&!unlink($file))fail(503,'Schlüssel konnte nicht entfernt werden.');
            foreach(glob($dir.'/cache-*.json')?:[] as $old)@unlink($old);
            auditAction($u,'Dienstzeiten-API-Verbindung entfernt');respond(200,['bereit'=>false,'admin'=>true]);
        }
        $key=$b['apiKey']??null;
        if(($b['aktion']??'')!=='speichern'||!is_string($key)||!dutyValidKey(trim($key)))fail(400,'Gültigen idvk_-Schlüssel eingeben.');
        $key=trim($key);$me=dutyMe($key,true);
        if(array_diff(array_values(DUTY_SCOPES),$me['scopes']))fail(422,'Bitte alle drei Arbeitszeit-Berechtigungen im UCP aktivieren.');
        dutyWrite($file,$key);auditAction($u,'Dienstzeiten-API-Verbindung eingerichtet');
        respond(200,['bereit'=>true,'admin'=>true,'verbindung'=>$me]);
    }
    if($method!=='GET')fail(405,'Nur lesender Zugriff.');
    try{$key=dutyKey();}catch(\Throwable $e){fail(503,'Privater Schlüsselspeicher nicht verfügbar.');}
    if($key==='')fail(503,'API-Schlüssel noch nicht eingerichtet.');
    if($path==='me')respond(200,dutyMe($key,true));
    $query=dutyQuery($path,$_GET);$me=dutyMe($key);
    if(!in_array(DUTY_SCOPES[$path],$me['scopes'],true))fail(403,'Dem API-Schlüssel fehlt die benötigte Berechtigung.');
    respond(200,dutyRequest($key,$path,$query));
}
