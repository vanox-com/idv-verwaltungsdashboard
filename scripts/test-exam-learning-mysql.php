<?php
declare(strict_types=1);
namespace IDV;
require_once __DIR__.'/../php/ExamLearning.php';
$pdo=new \PDO(getenv('LEARNING_TEST_DSN')?:'mysql:host=127.0.0.1;port=3306;dbname=idv_learning_test','root',getenv('LEARNING_TEST_PASSWORD')?:'',[
    \PDO::ATTR_ERRMODE=>\PDO::ERRMODE_EXCEPTION,\PDO::ATTR_DEFAULT_FETCH_MODE=>\PDO::FETCH_ASSOC,\PDO::ATTR_EMULATE_PREPARES=>false]);
function sql(string $q,array $params=[]): array {global $pdo;$s=$pdo->prepare($q);$s->execute($params);return $s->columnCount()?$s->fetchAll():[];}
function check(bool $ok,string $label): void {if(!$ok)throw new \RuntimeException($label);}
sql('CREATE TABLE system_optionen (schluessel VARCHAR(191) PRIMARY KEY,werte JSON NOT NULL,aktualisiert DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6))');
foreach(['exam','assessment'] as $scope){[$p,$v]=examLearningTables($scope);
    sql("CREATE TABLE $v (id BIGINT PRIMARY KEY,titel VARCHAR(200),art VARCHAR(32),fragen JSON)");
    sql("CREATE TABLE $p (id BIGINT PRIMARY KEY,vorlage_id BIGINT,status VARCHAR(32),kandidat VARCHAR(200),antworten JSON,bewertung JSON)");
}
$q=['typ'=>'text','titel'=>'Wann Belehrung?','muster'=>'Vor der Vernehmung belehren.','punkte'=>5];
$answer='Die Person muss vor der Vernehmung belehrt werden.';
sql('INSERT INTO ausbildung_pruefung_vorlagen VALUES(?,?,?,?)',[7,'RP-Theorie','pm',examLearningJson([$q])]);
sql('INSERT INTO assessment_pruefung_vorlagen VALUES(?,?,?,?)',[7,'RP-AC','einstellung_leicht',examLearningJson([$q])]);
for($i=1;$i<=5;$i++){sql('INSERT INTO ausbildung_pruefungen VALUES(?,?,?,?,?,?)',[$i,7,$i===4?'abgegeben':'freigegeben',$i===5?'Test Beispiel':'Fiktive Person '.$i,examLearningJson([$answer]),examLearningJson([['punkte'=>4]])]);}
sql('INSERT INTO assessment_pruefungen VALUES(?,?,?,?,?,?)',[1,7,'freigegeben','Fiktive Person',examLearningJson([$answer]),examLearningJson([['punkte'=>1]])]);
$p=['id'=>9,'vorlage_id'=>7];
$learn=examLearningContext('exam',$p,0,$q,$answer);check(count($learn)===3,'exclude reopened and test; same scope');
check(count(examLearningContext('assessment',$p,0,$q,$answer))===1,'assessment isolation');
examLearningRecord('exam',['id'=>1,'vorlage_id'=>7],0,$q,$answer,['punkte'=>4,'quelle'=>'ki'],['model'=>'test-model','provider'=>'OpenAI'],2);
$stats=examLearningStats();check($stats['exam']['final']===3&&$stats['exam']['compared']===1&&$stats['exam']['exact']===1,'real JSON join and metrics');
check($stats['exam']['cohorts']['with']['n']===1,'cohort');
sql("UPDATE ausbildung_pruefungen SET status='abgegeben' WHERE id=1");check(examLearningStats()['exam']['compared']===0,'reopened excluded from metrics');sql("UPDATE ausbildung_pruefungen SET status='freigegeben' WHERE id=1");
examLearningSet(examLearningKnowledgeKey('exam',7,0),['scope'=>'exam','template'=>7,'question'=>0,'fingerprint'=>examLearningFingerprint($q),'title'=>'Belehrung im RP','text'=>'Vor der Vernehmung belehren.']);
$k=examLearningPartner('Wann Belehrung?');check(count($k)===1&&$k[0]['results']['count']===3&&$k[0]['results']['average']===80.0,'approved aggregate knowledge');
check(!isset($k[0]['template'],$k[0]['question'],$k[0]['answer']),'no candidate or template metadata to partner');
examLearningSet('exam_template_inactive_7',['inactive'=>true]);check(examLearningPartner('Wann Belehrung?')===[],'inactive source removed');
echo "PASS: MySQL JSON queries, status changes, cohort measurements and knowledge release.\n";
