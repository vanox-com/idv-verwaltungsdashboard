#!/usr/bin/env bash
set -euo pipefail
# State transitions on a disposable MySQL 8 CI fixture ONLY.
cookie="$1";base="$2";work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
req(){
 local method="$1" path="$2" expected="$3" payload="" rev="" status
 if [[ $# -ge 4 ]]; then payload="$4";fi
 if [[ $# -ge 5 ]]; then rev="$5";fi
 if [[ -n "$payload" && -n "$rev" ]]; then
  status="$(curl -sS --max-time 12 -X "$method" -b "$cookie" -H "Content-Type: application/json" -H "If-Match: $rev" -d "$payload" -o "$work/body" -w '%{http_code}' "$base$path")"
 elif [[ -n "$payload" ]]; then
  status="$(curl -sS --max-time 12 -X "$method" -b "$cookie" -H "Content-Type: application/json" -d "$payload" -o "$work/body" -w '%{http_code}' "$base$path")"
 else
  status="$(curl -sS --max-time 12 -X "$method" -b "$cookie" -o "$work/body" -w '%{http_code}' "$base$path")"
 fi
 if [[ "$status" != "$expected" ]];then
  echo "Functional flow $method $path expected $expected got $status" >&2
  cat "$work/body" >&2;exit 1
 fi
 jq -e 'type=="object" or type=="array"' "$work/body" >/dev/null || {
  echo "Unexpected JSON from $method $path" >&2;exit 1;
 }
}
assert_json(){
 jq -e "$1" "$work/body" >/dev/null || { echo "Failed: $2" >&2;cat "$work/body" >&2;exit 1; }
}
# Checklists: add, tick, reject conflicting tick, reorder, trash, restore.
req POST /api/checklisten 201 '{"name":"CI Flow List","aufgaben":[{"t":"First","u":""},{"t":"Second","u":""}]}'
req GET /api/bootstrap 200
rev="$(jq -r '.daten.checklisten[] | select(.name=="CI Flow List") | ._revision' "$work/body")"
[[ "$rev" =~ ^[0-9]+$ ]] || { echo "Checklist version missing" >&2;exit 1; }
req PATCH /api/checklisten/CI%20Flow%20List/punkte/0 200 '{"erledigt":true,"erwartet":false}' "$rev"
req PATCH /api/checklisten/CI%20Flow%20List/punkte/0 409 '{"erledigt":true,"erwartet":false}' "$rev"
req PUT /api/checklisten/CI%20Flow%20List 200 '{"name":"CI Flow Renamed","aufgaben":[{"t":"Second","u":""},{"t":"First","u":""}],"zuordnung":[1,0]}' "$rev"
req GET /api/bootstrap 200
assert_json 'any(.daten.checklistenStatus[]; .name=="CI Flow Renamed" and .punkt==1 and .erledigt==1)' "Checklist checked state lost on reorder"
newrev="$(jq -r '.daten.checklisten[] | select(.name=="CI Flow Renamed") | ._revision' "$work/body")"
req DELETE /api/checklisten/CI%20Flow%20Renamed 200 '{}' "$newrev"
req GET /api/papierkorb 200
trash="$(jq -r '.[] | select(.bereich=="checklisten" and .schluessel=="CI Flow Renamed") | .id' "$work/body")"
[[ "$trash" =~ ^[0-9]+$ ]] || { echo "Checklist trash entry missing" >&2;exit 1; }
req POST "/api/papierkorb/$trash/wiederherstellen" 200 '{}'
req GET /api/bootstrap 200
assert_json 'any(.daten.checklistenStatus[]; .name=="CI Flow Renamed" and .punkt==1 and .erledigt==1)' "Checklist restore lost checked state"
echo "Checklist workflow: create, tick, conflict, reorder, trash, restore OK"

# Text templates: edit, conflict, trash, restore.
req POST /api/textbausteine 201 '{"kategorie":"CI","titel":"CI Original","inhalt":"Before"}'
key="$(jq -r '.schluessel' "$work/body")";rev="$(jq -r '._revision' "$work/body")"
[[ "$key" =~ ^neu-[a-f0-9]+$ ]] || { echo "Text key missing" >&2;exit 1; }
req PATCH "/api/textbausteine/$key" 200 '{"kategorie":"CI","titel":"CI Updated","inhalt":"After"}' "$rev"
updated="$(jq -r '._revision' "$work/body")"
req PATCH "/api/textbausteine/$key" 409 '{"kategorie":"CI","titel":"Old edit","inhalt":"Stale"}' "$rev"
req DELETE "/api/textbausteine/$key" 200 '{}' "$updated"
req GET /api/papierkorb 200
trash="$(jq -r --arg key "$key" '.[] | select(.bereich=="textbausteine" and .schluessel==$key) | .id' "$work/body")"
[[ "$trash" =~ ^[0-9]+$ ]] || { echo "Text trash entry missing" >&2;exit 1; }
req POST "/api/papierkorb/$trash/wiederherstellen" 200 '{}'
req GET /api/textbausteine 200
jq -e --arg key "$key" 'any(.[]; .schluessel==$key and .titel=="CI Updated" and .inhalt=="After")' "$work/body" >/dev/null || {
 echo "Text restore failed" >&2;exit 1;
}
echo "Text workflow: create, edit, conflict, trash, restore OK"

# Existing synthetic termination case: update a document URL and read it back.
req GET /api/bootstrap 200
rev="$(jq -r '.daten.kuendigungen[] | select(.id==1) | ._revision' "$work/body")"
[[ "$rev" =~ ^[0-9]+$ ]] || { echo "Termination version missing" >&2;exit 1; }
req PATCH /api/kuendigung/1/dokument 200 '{"feld":"vertrag","name":"CI signed contract","url":"https://example.test/ci-contract"}' "$rev"
req GET /api/kuendigungen/1/akte 200
assert_json 'any(.dokumente[]; .name=="Arbeitsvertrag" and (.wert|fromjson|.u)=="https://example.test/ci-contract")' "Termination document link was not stored"
echo "Termination document link workflow OK"

# Dienstnummer occupancy: freihalten is free, active is blocked, confirmed termination frees the number.
req POST /api/personal 200 '{"personalnummer":7,"vorname":"Free","nachname":"Fixture","status":"freihalten"}'
req POST /api/personal 200 '{"personalnummer":8,"vorname":"Leaving","nachname":"Fixture","status":"Aktiv"}'
req GET /api/personal/freie-nummern 200
assert_json '(.hauptberuf | index(7))!=null and (.hauptberuf | index(8))==null and (.gesperrt["8"] | type)=="string"' "Free vs active DN wrong"
req PATCH /api/personal/8 200 '{"status":"Gekündigt","kuendigungsgrund":"CI controlled termination"}' 1
assert_json '.kuendigung_angelegt==true' "Automatic termination was not created"
req GET /api/personal/freie-nummern 200
assert_json '(.hauptberuf | index(7))!=null and (.hauptberuf | index(8))!=null and (.gesperrt | has("8") | not)' "Confirmed terminated DN is not reusable"
req GET /api/bootstrap 200
assert_json 'any(.daten.kuendigungen[]; .personalnummer==8)' "Termination absent from dashboard"
echo "Dienstnummer free/occupied and automatic termination workflow OK"
# New case creation is atomic with personnel status and login revocation.
req POST /api/personal 200 '{"personalnummer":41,"vorname":"Linked","nachname":"Fixture","status":"Aktiv","eintrittsdatum":"2026-09-12"}'
req GET /api/bootstrap 200
r41="$(jq -r '.daten.personal[]|select(.personalnummer==41)|._revision' "$work/body")"
req POST /api/kuendigung 409 '{"modus":"historisch","nr":41,"vorname":"Linked","nachname":"Fixture","eintritt":"2026-09-12","grund":"CI manual collision"}'
req POST /api/kuendigung 409 '{"modus":"personal","personal_revision":"0","nr":41,"vorname":"Linked","nachname":"Fixture","eintritt":"2026-09-12","grund":"CI stale edit"}'
req POST /api/kuendigung 409 '{"modus":"personal","personal_revision":"'"$r41"'","nr":41,"vorname":"Wrong","nachname":"Fixture","eintritt":"2026-09-12","grund":"CI wrong identity"}'
req POST /api/kuendigung 200 '{"modus":"personal","personal_revision":"'"$r41"'","nr":41,"vorname":"Linked","nachname":"Fixture","eintritt":"2026-09-12","grund":"CI linked termination"}'
k41="$(jq -r '.id' "$work/body")"
req GET /api/bootstrap 200
assert_json 'any(.daten.personal[]; .personalnummer==41 and .status=="Gekündigt") and ([.daten.kuendigungen[]|select(.personalnummer==41)]|length)==1' "New termination did not update personnel atomically"
k41rev="$(jq -r '.daten.kuendigungen[]|select(.personalnummer==41)|._revision' "$work/body")"
req GET /api/personal/freie-nummern 200
assert_json '(.hauptberuf|index(41))!=null' "Terminated DN 41 is not free"
req POST "/api/kuendigungen/$k41/ruecknahme" 200 '{"grund":"CI cancellation test"}' "$k41rev"
req GET /api/bootstrap 200
assert_json 'any(.daten.personal[]; .personalnummer==41 and .status=="Aktiv") and any(.daten.kuendigungen[]; .personalnummer==41 and .rueckgenommen_am!=null)' "Withdrawal must restore active status"
# Explicitly create an older inconsistent case in CI-only DB, mirroring the original bug.
req POST /api/personal 200 '{"personalnummer":42,"vorname":"Legacy","nachname":"Fixture","status":"Aktiv","eintrittsdatum":"2026-09-12"}'
req POST /api/personal 200 '{"personalnummer":40,"vorname":"Existing","nachname":"Fixture","status":"Aktiv","eintrittsdatum":"2026-09-12"}'
for nr in 43 44 45 46 47; do
 req POST /api/personal 200 '{"personalnummer":'"$nr"',"vorname":"Protected","nachname":"Fixture","status":"Aktiv","eintrittsdatum":"2026-09-12"}'
done
php tests/mysql8-legacy-termination-fixture.php
# GET is still read-only; the panel automatically uses authenticated POST bootstrap.
req GET /api/bootstrap 200
assert_json 'any(.daten.personal[]; .personalnummer==42 and .status=="Aktiv")' "Read-only bootstrap changed legacy status"
k42="$(jq -r '.daten.kuendigungen[]|select(.personalnummer==42)|.id' "$work/body")"
r40="$(jq -r '.daten.personal[]|select(.personalnummer==40)|._revision' "$work/body")"
k40="$(jq -r '.daten.kuendigungen[]|select(.personalnummer==40)|.id' "$work/body")"
req PATCH /api/personal/40 200 '{"status":"Gekündigt","kuendigungsgrund":"CI explicit status change"}' "$r40"
assert_json '.kuendigung_vorhanden==true and .kuendigung_angelegt==false and .kuendigung_id=='"$k40" "Status change did not reuse the existing case"
req POST /api/bootstrap 200 '{}'
assert_json 'any(.daten.personal[]; .personalnummer==42 and .status=="Gekündigt") and ([.daten.kuendigungen[]|select(.personalnummer==42)]|length)==1 and any(.daten.kuendigungen[]; .personalnummer==42 and .grund=="CI legacy record" and .waffe=="Informiert")' "Automatic repair lost original record or did not sync status"
assert_json 'any(.daten.personal[]; .personalnummer==40 and .status=="Gekündigt") and ([.daten.kuendigungen[]|select(.personalnummer==40)]|length)==1 and any(.daten.kuendigungen[]; .personalnummer==40 and .grund=="CI existing case" and .waffe=="Informiert")' "Explicit status change duplicated or overwrote existing case"
assert_json '([.daten.personal[]|select(.personalnummer>=43 and .personalnummer<=47 and .status=="Aktiv")]|length)==5' "Unsafe legacy identity, historic case, withdrawal, later status or duplicate was automatically modified"
r42="$(jq -r '.daten.personal[]|select(.personalnummer==42)|._revision' "$work/body")"
k42rev="$(jq -r '.daten.kuendigungen[]|select(.personalnummer==42)|._revision' "$work/body")"
# Retry should neither create a second case nor write another revision.
req POST /api/bootstrap 200 '{}'
assert_json 'any(.daten.personal[]; .personalnummer==42 and (._revision|tostring)=="'"$r42"'") and any(.daten.kuendigungen[]; .id=='"$k42"' and (._revision|tostring)=="'"$k42rev"'")' "Automatic repair was not idempotent"
# A repeat creation attempt must not add another active case.
req POST /api/kuendigung 409 '{"modus":"personal","personal_revision":"'"$r42"'","nr":42,"vorname":"Legacy","nachname":"Fixture","eintritt":"2026-09-12","grund":"CI duplicate"}'
req GET /api/users 200
assert_json 'any(.users[]; (.dienstnummer|startswith("archiv-42-")) and (.gesperrt==1 or .gesperrt==true or .gesperrt=="1"))' "Terminated login not archived"
echo "Linked termination, withdrawal, automatic legacy repair, idempotency, protected identities, original documents and login revocation OK"
echo "All stateful module scenarios passed."
