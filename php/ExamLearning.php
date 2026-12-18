<?php
declare(strict_types=1);
namespace IDV;

// Learning is retrieval, not model training. The definitive exam records remain
// the single source of truth; reopened/annulled records stop contributing.
function examLearningTables(string $scope): array {
    return match($scope){'exam'=>['ausbildung_pruefungen','ausbildung_pruefung_vorlagen','exam_template_inactive_'],'assessment'=>['assessment_pruefungen','assessment_pruefung_vorlagen','assessment_template_inactive_'],default=>throw new \InvalidArgumentException('scope')};
}
function examLearningAvailable(string $scope): bool {
    [$p,$v]=examLearningTables($scope);
    return (int)(sql('SELECT COUNT(*) n FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN (?,?)',[$p,$v])[0]['n']??0)===2;
}
function examLearningJson($v): string {return json_encode($v,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);}
function examLearningDecode($v): array {
    $a=json_decode((string)$v,true);return is_array($a)?$a:[];
}
function examLearningOption(string $key): ?array {
    $r=sql('SELECT werte FROM system_optionen WHERE schluessel=?',[$key]);
    return $r?examLearningDecode($r[0]['werte']):null;
}
function examLearningSet(string $key,array $value): void {
    sql('INSERT INTO system_optionen(schluessel,werte) VALUES(?,?) ON DUPLICATE KEY UPDATE werte=VALUES(werte),aktualisiert=UTC_TIMESTAMP(6)',[$key,examLearningJson($value)]);
}
function examLearningFingerprint(array $q): string {
    return hash('sha256',examLearningJson([$q['typ']??'', $q['titel']??'', $q['kontext']??'', $q['muster']??'', (float)($q['punkte']??0),$q['optionen']??[],$q['richtig']??[]]));
}
function examLearningNormalize(string $text): string {
    return trim(preg_replace('/[^\pL\pN]+/u',' ',mb_strtolower($text))??'');
}
function examLearningSimilarity(string $a,string $b): float {
    $a=examLearningNormalize($a);$b=examLearningNormalize($b);
    if($a===''||$b==='')return 0.0;
    if($a===$b)return 1.0;
    $aa=array_unique(explode(' ',$a));$bb=array_unique(explode(' ',$b));
    if(count($aa)<5||count($bb)<5)return 0.0;
    return count(array_intersect($aa,$bb))/max(1,count(array_unique(array_merge($aa,$bb))));
}
function examLearningDisabled(string $scope,int $template): bool {
    return examLearningOption('idv_learning_disabled_'.$scope.'_'.$template)!==null;
}
function examLearningFinalRows(string $scope,int $template,int $question,int $exclude=0): array {
    [$p]=examLearningTables($scope);$path='$['.$question.']';
    return sql("SELECT JSON_UNQUOTE(JSON_EXTRACT(antworten,?)) AS answer, JSON_UNQUOTE(JSON_EXTRACT(bewertung,?)) AS points FROM $p WHERE vorlage_id=? AND id<>? AND status='freigegeben' AND LOWER(TRIM(kandidat)) NOT LIKE 'test%' ORDER BY id DESC LIMIT 100",[$path,$path.'.punkte',$template,$exclude]);
}
function examLearningContext(string $scope,array $p,int $i,array $q,string $answer): array {
    if(examLearningDisabled($scope,(int)$p['vorlage_id']))return [];
    $matches=[];$max=(float)$q['punkte'];
    foreach(examLearningFinalRows($scope,(int)$p['vorlage_id'],$i,(int)$p['id']) as $row){
        if(!is_string($row['answer'])||!is_numeric($row['points']))continue;
        $points=(float)$row['points'];if($points<0||$points>$max)continue;
        $similarity=examLearningSimilarity($answer,$row['answer']);
        if($similarity<0.7)continue;
        // Never send other examinees' answers, identities, or comments to a provider.
        $matches[]=['aehnlichkeit'=>round($similarity,2),'finale_punkte'=>$points];
    }
    usort($matches,fn($a,$b)=>$b['aehnlichkeit']<=>$a['aehnlichkeit']);
    return array_slice($matches,0,8);
}
// Only exact text comparisons provide score suggestions in local-only mode.
function examLearningLocalContext(string $scope,array $p,int $i,array $q,string $answer): array {
    if(examLearningDisabled($scope,(int)$p['vorlage_id']))return [];
    $normalize=static fn(string $s)=>mb_strtolower(trim(preg_replace('/\s+/u',' ',$s)??$s));
    $target=$normalize($answer);$max=(float)$q['punkte'];$matches=[];
    foreach(examLearningFinalRows($scope,(int)$p['vorlage_id'],$i,(int)$p['id']) as $row){
        if(!is_string($row['answer'])||!is_numeric($row['points'])||$normalize($row['answer'])!==$target)continue;
        $points=(float)$row['points'];if($points<0||$points>$max)continue;
        $matches[]=['wortgleich'=>true,'aehnlichkeit'=>1.0,'finale_punkte'=>$points];
    }
    return $matches;
}
function examLearningRecord(string $scope,array $p,int $i,array $q,string $answer,array $suggestion,array $connection,int $examples): void {
    if(($suggestion['quelle']??'')!=='ki')return;
    $key='idv_learning_suggestion_'.$scope.'_'.(int)$p['id'].'_'.$i;
    examLearningSet($key,['scope'=>$scope,'id'=>(int)$p['id'],'template'=>(int)$p['vorlage_id'],'question'=>$i,'fingerprint'=>examLearningFingerprint($q),'answerHash'=>hash('sha256',$answer),'points'=>(float)$suggestion['punkte'],'max'=>(float)$q['punkte'],'model'=>$connection['model'],'provider'=>$connection['provider'],'examples'=>$examples,'at'=>gmdate('c')]);
}
function examLearningStats(): array {
    $out=[];foreach(['exam','assessment'] as $scope){
        if(!examLearningAvailable($scope))continue;[$p,$v]=examLearningTables($scope);
        $final=(int)(sql("SELECT COUNT(*) n FROM $p p JOIN $v v ON v.id=p.vorlage_id WHERE p.status='freigegeben' AND v.art<>'praxis' AND LOWER(TRIM(p.kandidat)) NOT LIKE 'test%'")[0]['n']??0);
        $out[$scope]=['final'=>$final,'compared'=>0,'exact'=>0,'withLearning'=>0,'errorSum'=>0.0,'models'=>[],'cohorts'=>['with'=>['n'=>0,'exact'=>0,'errorSum'=>0.0],'without'=>['n'=>0,'exact'=>0,'errorSum'=>0.0]]];
        // Join current final records so withdrawn, changed or anonymized-away attempts no longer count.
        $prefix='idv_learning_suggestion_'.$scope.'_';
        $rows=sql("SELECT o.werte,JSON_UNQUOTE(JSON_EXTRACT(p.antworten,CONCAT('$[',JSON_UNQUOTE(JSON_EXTRACT(o.werte,'$.question')),']'))) answer,JSON_UNQUOTE(JSON_EXTRACT(p.bewertung,CONCAT('$[',JSON_UNQUOTE(JSON_EXTRACT(o.werte,'$.question')),'].punkte'))) finalPoints,JSON_EXTRACT(v.fragen,CONCAT('$[',JSON_UNQUOTE(JSON_EXTRACT(o.werte,'$.question')),']')) question FROM system_optionen o JOIN $p p ON p.id=CAST(JSON_UNQUOTE(JSON_EXTRACT(o.werte,'$.id')) AS UNSIGNED) JOIN $v v ON v.id=p.vorlage_id WHERE LEFT(o.schluessel,?)=? AND p.status='freigegeben' AND LOWER(TRIM(p.kandidat)) NOT LIKE 'test%' ORDER BY o.aktualisiert DESC LIMIT 500",[strlen($prefix),$prefix]);
        foreach($rows as $r){$m=examLearningDecode($r['werte']);$q=examLearningDecode($r['question']);if(!is_string($r['answer'])||!is_numeric($r['finalPoints'])||!is_numeric($m['points']??null)||!hash_equals((string)($m['answerHash']??''),hash('sha256',$r['answer']))||!hash_equals((string)($m['fingerprint']??''),examLearningFingerprint($q)))continue;
            $delta=abs((float)$m['points']-(float)$r['finalPoints']);$x=&$out[$scope];$x['compared']++;$x['exact']+=(int)($delta<0.005);$x['withLearning']+=(int)(($m['examples']??0)>0);$x['errorSum']+=$delta;$group=($m['examples']??0)>0?'with':'without';$x['cohorts'][$group]['n']++;$x['cohorts'][$group]['exact']+=(int)($delta<0.005);$x['cohorts'][$group]['errorSum']+=$delta;
            $label=($m['provider']??'KI').' · '.($m['model']??'unbekannt');if(!isset($x['models'][$label]))$x['models'][$label]=['n'=>0,'exact'=>0,'errorSum'=>0];$x['models'][$label]['n']++;$x['models'][$label]['exact']+=(int)($delta<0.005);$x['models'][$label]['errorSum']+=$delta;unset($x);
        }
    }return $out;
}
function examLearningTemplates(): array {
    $out=[];foreach(['exam','assessment'] as $scope){if(!examLearningAvailable($scope))continue;[$p,$v,$inactive]=examLearningTables($scope);
        foreach(sql("SELECT v.id,v.art,v.titel,NOT EXISTS(SELECT 1 FROM system_optionen o WHERE o.schluessel=CONCAT(?,v.id)) active,EXISTS(SELECT 1 FROM system_optionen o WHERE o.schluessel=CONCAT(?,v.id)) disabled,(SELECT COUNT(*) FROM $p p WHERE p.vorlage_id=v.id AND p.status='freigegeben' AND LOWER(TRIM(p.kandidat)) NOT LIKE 'test%') final FROM $v v WHERE v.art<>'praxis' AND JSON_TYPE(v.fragen)='ARRAY' ORDER BY v.id DESC LIMIT 150",[$inactive,'idv_learning_disabled_'.$scope.'_']) as $r)$out[]=$r+['scope'=>$scope];
    }return $out;
}
function examLearningTemplate(string $scope,int $id): ?array {
    if(!examLearningAvailable($scope))return null;[, $v,$inactive]=examLearningTables($scope);
    $r=sql("SELECT id,titel,fragen FROM $v WHERE id=? AND art<>'praxis' AND JSON_TYPE(fragen)='ARRAY' AND NOT EXISTS(SELECT 1 FROM system_optionen o WHERE o.schluessel=?)",[$id,$inactive.$id]);
    return $r[0]??null;
}
function examLearningKnowledgeKey(string $scope,int $id,int $i): string {return 'idv_learning_knowledge_'.$scope.'_'.$id.'_'.$i;}
function examLearningKnowledge(?array $terms=null): array {
    $prefix='idv_learning_knowledge_';$rows=sql('SELECT schluessel,werte FROM system_optionen WHERE LEFT(schluessel,?)=? ORDER BY aktualisiert DESC LIMIT 300',[strlen($prefix),$prefix]);$out=[];$cache=[];
    if($terms!==null){$ranked=[];foreach($rows as $row){$m=examLearningDecode($row['werte']);$hay=examLearningNormalize((string)($m['title']??'').' '.(string)($m['text']??''));$score=0;foreach($terms as $t)$score+=(int)str_contains($hay,$t);if($score>0)$ranked[]=['row'=>$row,'score'=>$score];}usort($ranked,fn($a,$b)=>$b['score']<=>$a['score']);$rows=array_column(array_slice($ranked,0,15),'row');}
    foreach($rows as $row){$m=examLearningDecode($row['werte']);$scope=$m['scope']??'';$id=(int)($m['template']??0);$i=(int)($m['question']??-1);
        if(!in_array($scope,['exam','assessment'],true)||$id<1||$i<0||!is_string($m['text']??null)||!is_string($m['title']??null))continue;
        $k=$scope.'_'.$id;if(!array_key_exists($k,$cache))$cache[$k]=examLearningTemplate($scope,$id);
        $q=$cache[$k]? (examLearningDecode($cache[$k]['fragen'])[$i]??null):null;
        $m['key']=$row['schluessel'];$m['active']=is_array($q)&&hash_equals((string)($m['fingerprint']??''),examLearningFingerprint($q));
        $out[]=$m;
    }return $out;
}
function examLearningPartner(string $question): array {
    $tokens=array_unique(array_filter(explode(' ',examLearningNormalize($question)),fn($t)=>mb_strlen($t)>=4));$out=[];
    foreach(examLearningKnowledge($tokens) as $m){if(!$m['active'])continue;$hay=examLearningNormalize($m['title'].' '.$m['text']);$score=0;foreach($tokens as $t)$score+=(int)str_contains($hay,$t);if($score>0)$out[]=['title'=>$m['title'],'text'=>$m['text'],'score'=>$score,'scope'=>$m['scope'],'template'=>$m['template'],'question'=>$m['question']];}
    usort($out,fn($a,$b)=>$b['score']<=>$a['score']);$out=array_slice($out,0,3);
    foreach($out as &$item){$v=examLearningTemplate($item['scope'],(int)$item['template']);$q=$v? (examLearningDecode($v['fragen'])[(int)$item['question']]??null):null;$max=(float)($q['punkte']??0);$n=0;$sum=0.0;
        if($max>0)foreach(examLearningFinalRows($item['scope'],(int)$item['template'],(int)$item['question']) as $row){if(is_numeric($row['points'])&&(float)$row['points']>=0&&(float)$row['points']<=$max){$n++;$sum+=(float)$row['points'];}}
        if($n>=3)$item['results']=['count'=>$n,'average'=>round($sum/$n/$max*100,1)];
        unset($item['scope'],$item['template'],$item['question'],$item['score']);
    }unset($item);return $out;
}
function examLearningEndpoint(array $u,string $method): never {
    if(($u['rolle']??'')!=='Administrator')fail(403,'Nur Administratoren verwalten das KI-Lerngedächtnis.');
    if($method==='GET')respond(200,['stats'=>examLearningStats(),'templates'=>examLearningTemplates(),'knowledge'=>examLearningKnowledge()]);
    if($method!=='POST')fail(405,'Nicht erlaubt.');
    $b=body();$action=$b['action']??'';$scope=$b['scope']??'';$id=$b['template']??null;$i=$b['question']??null;
    if(!in_array($scope,['exam','assessment'],true)||!is_int($id)||$id<1)fail(400,'Vorlage ungültig.');
    if($action==='remove'&&is_int($i)&&$i>=0){sql('DELETE FROM system_optionen WHERE schluessel=?',[examLearningKnowledgeKey($scope,$id,$i)]);auditAction($u,'Ausbildungswissen für Streifenpartner entfernt');respond(200,['ok'=>true]);}
    if($action==='toggle'){
        if(!is_bool($b['enabled']??null))fail(400,'Aktivstatus fehlt.');
        if($b['enabled'])sql('DELETE FROM system_optionen WHERE schluessel=?',['idv_learning_disabled_'.$scope.'_'.$id]);else examLearningSet('idv_learning_disabled_'.$scope.'_'.$id,['disabled'=>true]);
        auditAction($u,'KI-Lerngedächtnis einer Vorlage angepasst');respond(200,['ok'=>true]);
    }
    $v=examLearningTemplate($scope,$id);if(!$v)fail(404,'Aktive Vorlage nicht gefunden.');$qs=examLearningDecode($v['fragen']);
    if($action==='questions'){
        $out=[];foreach($qs as $index=>$q){if(!is_array($q)||!empty($q['bilder'])||array_filter($q['optionBilder']??[]))continue;
            $muster=(string)($q['muster']??'');if($muster===''&&in_array($q['typ']??'',['single','multiple'],true))$muster=implode("\n",array_map(fn($n)=>(string)($q['optionen'][$n]??''),$q['richtig']??[]));
            if(trim($muster)!=='')$out[]=['index'=>$index,'title'=>$q['titel'],'muster'=>$muster,'fingerprint'=>examLearningFingerprint($q)];}
        respond(200,['questions'=>$out]);
    }
    if($action!=='publish'||!is_int($i)||!isset($qs[$i])||($b['confirmed']??false)!==true)fail(400,'Freigabe nicht bestätigt.');
    $q=$qs[$i];if(!empty($q['bilder'])||array_filter($q['optionBilder']??[]))fail(400,'Bildfragen nicht als Wissensquelle freigeben.');
    if(($b['fingerprint']??null)!==examLearningFingerprint($q))fail(409,'Musterlösung hat sich geändert.');
    $title=$b['title']??null;$text=$b['text']??null;
    if(!is_string($title)||mb_strlen(trim($title))<3||mb_strlen($title)>150||!is_string($text)||mb_strlen(trim($text))<10||mb_strlen($text)>3000)fail(400,'Titel und anonymisierter Ausbildungshinweis erforderlich.');
    // Admin explicitly curates a standalone teaching note; no candidate record is copied.
    examLearningSet(examLearningKnowledgeKey($scope,$id,$i),['scope'=>$scope,'template'=>$id,'question'=>$i,'fingerprint'=>examLearningFingerprint($q),'title'=>trim($title),'text'=>trim($text),'at'=>gmdate('c')]);
    auditAction($u,'Ausbildungswissen für Streifenpartner freigegeben');respond(200,['ok'=>true]);
}
