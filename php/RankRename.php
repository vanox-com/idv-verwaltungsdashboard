<?php
declare(strict_types=1);
namespace IDV;

/** One-time nomenclature change; not a promotion. Preserve dates, rights and approvals. */
function ensurePoliceDirectorRename(): void {
    $key='rank-polizeidirektor-2026-12-03';
    if(sql('SELECT 1 FROM migrationen WHERE name=?',[$key]))return;
    $pdo=db();
    $pdo->beginTransaction();
    try {
        $claim=$pdo->prepare('INSERT IGNORE INTO migrationen(name) VALUES(?)');
        $claim->execute([$key]);
        if($claim->rowCount()===0){$pdo->commit();return;}
        $old='Leitender Polizeidirektor';$new='Polizeidirektor';
        $oldRow=sql('SELECT * FROM raenge WHERE name=? FOR UPDATE',[$old]);
        $newRow=sql('SELECT * FROM raenge WHERE name=? FOR UPDATE',[$new]);
        if($oldRow){
            if($newRow){
                // If a PD entry already exists, preserve the actual LPD rule and position.
                $r=$oldRow[0];
                sql('UPDATE raenge SET abk=?,tage=?,bemerkung=?,grund=?,sortierung=?,naechster_rang=? WHERE name=?',
                    ['PD',$r['tage'],$r['bemerkung'],$r['grund'],$r['sortierung'],$r['naechster_rang'],$new]);
                sql('DELETE FROM raenge WHERE name=?',[$old]);
            }else{
                sql('UPDATE raenge SET name=?,abk=? WHERE name=?',[$new,'PD',$old]);
            }
        }elseif($newRow){
            sql('UPDATE raenge SET abk=? WHERE name=? AND NOT (abk <=> ?)',['PD',$new,'PD']);
        }else{
            // Unexpected incomplete catalogue: do not change people to a missing rank.
            if(sql('SELECT 1 FROM personal WHERE dienstgrad=? LIMIT 1',[$old]))
                throw new \RuntimeException('Dienstgradkatalog für Polizeidirektor fehlt');
            $pdo->commit();return;
        }
        sql('UPDATE raenge SET naechster_rang=? WHERE naechster_rang=?',[$new,$old]);
        // Keep rank references consistent, including history used to resolve current rank dates.
        // Leave immutable audit records, documents and snapshots untouched.
        foreach([
            ['personal','dienstgrad'],['befoerderungen','rang'],['befoerderungen','neu_rang'],
            ['personal_rangantraege','alter_rang'],['personal_rangantraege','beantragter_rang'],
            ['kuendigungen','rang'],['sonderzahlungen','rang']
        ] as [$table,$column]){
            sql("UPDATE `$table` SET `$column`=? WHERE `$column`=?",[$new,$old]);
        }
        $pdo->commit();
    }catch(\Throwable $e){
        if($pdo->inTransaction())$pdo->rollBack();
        throw $e;
    }
}
