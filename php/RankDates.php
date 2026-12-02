<?php
declare(strict_types=1);
namespace IDV;
function rankDateValid(mixed $v): ?string {
    if(!is_string($v)||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$v))return null;
    [$y,$m,$d]=array_map('intval',explode('-',$v));
    return checkdate($m,$d,$y)?$v:null;
}
function rankDateToday(): string {return (new \DateTimeImmutable('today',new \DateTimeZone('Europe/Berlin')))->format('Y-m-d');}
function rankDateTimestamp(mixed $v): ?string {
    if(!is_string($v)||!preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d{1,6})?$/D',$v))return null;
    try{return (new \DateTimeImmutable($v,new \DateTimeZone('UTC')))->setTimezone(new \DateTimeZone('Europe/Berlin'))->format('Y-m-d');}catch(\Throwable){return null;}
}
/* Historical rank dates are resolved for display and eligibility, never overwritten automatically. */
function rankDateResolve(array $p,array $events,?string $today=null): array {
    $today=$today??rankDateToday();$entry=rankDateValid($p['eintrittsdatum']??null);$stored=rankDateValid($p['letzte_befoerderung']??null);$rank=(string)($p['dienstgrad']??'');
    $events=array_values(array_filter($events,static function($e)use($entry,$today){$d=rankDateValid($e['date']??null);return $d!==null&&$d<=$today&&(!$entry||$d>=$entry);}));
    usort($events,static fn($a,$b)=>strcmp((string)$b['time'],(string)$a['time'])?:strcmp((string)$b['date'],(string)$a['date'])?:((int)$b['id']<=>(int)$a['id']));
    $latest=$events[0]??null;
    $result=['datum'=>null,'quelle'=>'fehlt','pruefen'=>true,'frist_veraltet'=>false];
    if($latest&&$latest['rank']===$rank){
        $date=$latest['date'];$result=['datum'=>$date,'quelle'=>$latest['source'],'pruefen'=>false,'frist_veraltet'=>$date!==$stored];
        if($latest['source']==='rangkorrektur'&&$latest['previous']!==$rank){
            foreach(array_slice($events,1) as $old)if($old['rank']===$latest['previous']&&$old['date']===$date&&rankDateTimestamp($latest['time'])>$date){$result['pruefen']=true;break;}
        }
        if($stored&&$stored>$date&&$stored<=$today&&(!$entry||$stored>=$entry)){$result['datum']=null;$result['quelle']='datumswiderspruch';$result['pruefen']=true;}
        return $result;
    }
    if($latest){$result['quelle']='rangwiderspruch';return $result;}
    if($stored&&$stored<=$today&&(!$entry||$stored>=$entry))return ['datum'=>$stored,'quelle'=>'personalstamm','pruefen'=>false,'frist_veraltet'=>false];
    if(!$stored&&$entry&&$entry<=$today&&$rank!=='')return ['datum'=>$entry,'quelle'=>'eintritt','pruefen'=>false,'frist_veraltet'=>false];
    return $result;
}
function rankDateAttach(array $people): array {
    $numbers=array_values(array_unique(array_filter(array_map('intval',array_column($people,'personalnummer')),fn($n)=>$n>0)));$events=[];
    // Existing DN reuse workflow archives requests and detaches previous promotions.
    foreach(array_chunk($numbers,200) as $batch){
        $in=implode(',',array_fill(0,count($batch),'?'));
        foreach(sql("SELECT id,personalnummer,neu_rang,rang,am,erstellt FROM befoerderungen WHERE personalnummer IN ($in)",$batch) as $e){
            $date=rankDateValid($e['am']??null);if(!$date||trim((string)$e['neu_rang'])==='')continue;
            $events[(int)$e['personalnummer']][]=['id'=>$e['id'],'rank'=>$e['neu_rang'],'previous'=>$e['rang'],'date'=>$date,'time'=>$e['erstellt']??($date.' 00:00:00'),'source'=>'befoerderung'];
        }
        foreach(sql("SELECT id,personalnummer,alter_rang,beantragter_rang,korrigiertes_befoerderungsdatum,entschieden_am FROM personal_rangantraege WHERE status='genehmigt' AND personalnummer IN ($in)",$batch) as $e){
            $explicit=rankDateValid($e['korrigiertes_befoerderungsdatum']??null);
            $date=$explicit??($e['alter_rang']!==$e['beantragter_rang']?rankDateTimestamp($e['entschieden_am']??null):null);
            if(!$date)continue;
            $events[(int)$e['personalnummer']][]=['id'=>$e['id'],'rank'=>$e['beantragter_rang'],'previous'=>$e['alter_rang'],'date'=>$date,'time'=>$e['entschieden_am']??($date.' 00:00:00'),'source'=>$explicit?'rangkorrektur':'rangfreigabe'];
        }
    }
    foreach($people as &$p){$r=rankDateResolve($p,$events[(int)$p['personalnummer']]??[]);
        $p['rangbeginn']=$r['datum'];$p['rangbeginn_quelle']=$r['quelle'];$p['rangbeginn_pruefen']=$r['pruefen'];$p['befoerderungsfrist_veraltet']=$r['frist_veraltet'];
    }unset($p);return $people;
}
function rankDateDue(array $p,int $days): ?string {
    if($days<=0||!empty($p['rangbeginn_pruefen']))return null;
    $due=rankDateValid($p['naechste_befoerderung']??null);
    if($due&&empty($p['befoerderungsfrist_veraltet']))return $due;
    $start=rankDateValid($p['rangbeginn']??null);
    return $start?(new \DateTimeImmutable($start,new \DateTimeZone('UTC')))->modify('+'.$days.' days')->format('Y-m-d'):null;
}
