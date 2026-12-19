<?php
declare(strict_types=1);
namespace IDV;

// Short-lived, account-bound read-aloud tickets cover only the displayed answer.
// The API key and Realtime connection never leave the server.
const PDV_VOICE_MODEL='gpt-realtime-2.1-mini';
function pdvVoiceText(array $result): string {
    if(!empty($result['reply']))return trim((string)$result['reply']);
    $out=[];
    foreach($result['points']??[] as $p){$out[]=(string)$p['document'].', '.str_replace('§','Paragraf ',(string)$p['section']).'. '.(string)$p['analysis'];}
    foreach($result['training']??[] as $t)$out[]='Ergänzender Ausbildungshinweis, keine Rechtsgrundlage: '.(string)$t['title'].'. '.(string)$t['text'];
    if(!$out&&!empty($result['related'][0])){$r=$result['related'][0];$out[]='Relevante Originalstelle, keine abschließende Bewertung: '.(string)$r['document'].', '.str_replace('§','Paragraf ',(string)$r['section']).'. '.(string)$r['quote'];}
    $out[]=(string)($result['hint']??'');
    return trim(implode("\n\n",$out));
}
function pdvVoiceParts(string $text,int $limit=700): array {
    $out=[];$text=trim($text);
    while($text!==''){
        if(mb_strlen($text)<=$limit){$out[]=$text;break;}
        $chunk=mb_substr($text,0,$limit);$end=mb_strrpos($chunk,' ');$n=$end!==false&&$end>$limit/2?$end:$limit;
        $out[]=trim(mb_substr($text,0,$n));$text=ltrim(mb_substr($text,$n));
    }return $out;
}
function pdvVoiceSign(int $uid,string $persona,string $text,int $expires,string $master): string {
    return hash_hmac('sha256',pdvJson(['voice-v1',$uid,$persona,$expires,$text]),$master);
}
function pdvVoiceOffer(array $u,string $persona,array $result): array {
    return ['text'=>pdvVoiceText($result),'persona'=>$persona,'parts'=>[],'localOnly'=>true];
}
// German numbers can be written as digits in the answer and words in the audio transcript.
function pdvVoiceNumber(int $n): string {
    $small=['null','eins','zwei','drei','vier','fünf','sechs','sieben','acht','neun','zehn','elf','zwölf','dreizehn','vierzehn','fünfzehn','sechzehn','siebzehn','achtzehn','neunzehn'];
    if($n<20)return $small[$n];
    if($n<100){$t=[2=>'zwanzig',3=>'dreißig',4=>'vierzig',5=>'fünfzig',6=>'sechzig',7=>'siebzig',8=>'achtzig',9=>'neunzig'];$u=$n%10;return ($u?($u===1?'ein':$small[$u]).'und':'').$t[intdiv($n,10)];}
    $base=$n<1000?100:1000;$q=intdiv($n,$base);$r=$n%$base;
    return ($q===1?'ein':pdvVoiceNumber($q)).($base===100?'hundert':'tausend').($r?pdvVoiceNumber($r):'');
}
function pdvVoiceNormalize(string $text): string {
    $text=mb_strtolower($text);
    $text=str_replace(['§','%','€','ß'],['paragraf ',' prozent ',' euro ','ss'],$text);
    $text=preg_replace('/\babs\.(?=\s*\d)/u','absatz ',$text)??$text;
    $text=preg_replace('/\bnr\.(?=\s*\d)/u','nummer ',$text)??$text;
    $text=preg_replace('/(?<=\d),(?=\d)/u',' komma ',$text)??$text;
    $text=preg_replace('/(?<=\d)\.(?=\d)/u',' punkt ',$text)??$text;
    $text=preg_replace('/(?<![\pL\pN])[-−](?=\d)/u','minus ',$text)??$text;
    $text=preg_replace_callback('/\d+/u',static function($m){$s=$m[0];return strlen($s)<=4&&($s==='0'||$s[0]!=='0')?pdvVoiceNumber((int)$s):implode(' ',array_map(fn($d)=>pdvVoiceNumber((int)$d),str_split($s)));},$text)??$text;
    $text=str_replace('ß','ss',$text);
    return preg_replace('/[^\pL\pN]+/u','',$text)??'';
}
function pdvVoiceWav(string $pcm): string {
    $n=strlen($pcm);
    return 'RIFF'.pack('V',$n+36).'WAVEfmt '.pack('VvvVVvv',16,1,1,24000,48000,2,16).'data'.pack('V',$n).$pcm;
}
function pdvVoiceRead($socket,int $n,float $deadline): string {
    $out='';while(strlen($out)<$n){if(microtime(true)>$deadline)throw new \RuntimeException('timeout');$chunk=fread($socket,$n-strlen($out));if($chunk===false||$chunk==='')throw new \RuntimeException('connection closed');$out.=$chunk;}return $out;
}
function pdvVoiceWrite($socket,string $data): void {
    while($data!==''){$n=fwrite($socket,$data);if($n===false||$n===0)throw new \RuntimeException('write failed');$data=substr($data,$n);}
}
function pdvVoiceFrame(string $data,int $opcode=1): string {
    $size=strlen($data);$header=chr(0x80|$opcode);
    if($size<126)$header.=chr(0x80|$size);elseif($size<=65535)$header.=chr(0xfe).pack('n',$size);else $header.=chr(0xff).pack('NN',0,$size);
    $mask=random_bytes(4);return $header.$mask.($data^substr(str_repeat($mask,(int)ceil($size/4)),0,$size));
}
function pdvVoiceEvent($socket,float $deadline): array {
    $partial='';
    while(true){
        $head=pdvVoiceRead($socket,2,$deadline);$first=ord($head[0]);$second=ord($head[1]);$op=$first&15;$size=$second&127;
        if($first&0x70||$second&0x80)throw new \RuntimeException('invalid server frame');
        if($size===126)$size=unpack('n',pdvVoiceRead($socket,2,$deadline))[1];
        elseif($size===127){$v=unpack('Nhi/Nlo',pdvVoiceRead($socket,8,$deadline));if($v['hi']!==0)throw new \RuntimeException('oversize frame');$size=$v['lo'];}
        if($size>1048576||strlen($partial)+$size>2097152)throw new \RuntimeException('oversize frame');
        $data=pdvVoiceRead($socket,$size,$deadline);
        if($op===8)throw new \RuntimeException('connection closed');
        if($op===9){pdvVoiceWrite($socket,pdvVoiceFrame($data,10));continue;}
        if($op===10)continue;
        if(!in_array($op,[0,1],true))throw new \RuntimeException('unexpected frame');
        $partial.=$data;if($first&0x80){$event=json_decode($partial,true,32,JSON_THROW_ON_ERROR);if(!is_array($event))throw new \RuntimeException('invalid event');return $event;}
    }
}
function pdvVoiceRealtime(string $key,string $persona,string $text): string {
    throw new \RuntimeException('Externe Sprachausgabe ist im Null-Kosten-Modus gesperrt.');
}
function pdvVoiceEndpoint(array $u,string $method): never {
    fail(410,'Externe Sprachausgabe deaktiviert. Verwende die kostenlose lokale Geräte-Stimme, falls verfügbar.');
}
