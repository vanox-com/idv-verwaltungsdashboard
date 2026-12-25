/* Native Ausbildungsbereich im bestehenden IDV-Panel.
 * Komponenten und Styles laufen in einem ShadowRoot; die bestehende Navigation
 * und alle anderen Personalansichten bleiben unverändert.
 */
(function(){
  'use strict';
  const template="\n <div id=\"ausbildungWorkspace\">\n  <div class=\"top\"><div><span class=\"eyebrow\">IDV / Ausbildungsabteilung</span><h1 id=\"heading\">Ausbildung</h1></div>\n   <div class=\"flex\"><a href=\"/aulk.html\" target=\"_blank\" rel=\"noopener noreferrer\">AuLK-Unterlagen öffentlich ↗</a><button id=\"reload\" type=\"button\">Aktualisieren</button></div>\n  </div>\n  <nav id=\"nav\" aria-label=\"Ausbildungsnavigation\"></nav>\n  <div id=\"notice\" class=\"notice\" role=\"status\" aria-live=\"polite\"></div>\n  <div id=\"root\"><div class=\"card\">Ausbildungsdaten werden geladen…</div></div>\n  <div id=\"account\" class=\"hidden\"></div>\n  <a id=\"back\" class=\"hidden\" href=\"/\"></a>\n </div>";
  const css="\n:root{color-scheme:dark;--bg:#0e1622;--panel:#192536;--panel2:#223146;--edge:#34455c;--text:#e7eef7;--mut:#9caec3;--blue:#80b7ed;--ok:#51c99d;--bad:#f48b8b}\n*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at top right,#193750,#0e1622 55%);color:var(--text);font:14px/1.5 system-ui,\"Segoe UI\",sans-serif}\nbutton,input,select,textarea{font:inherit}button{cursor:pointer;border:1px solid var(--edge);border-radius:8px;background:var(--panel2);padding:9px 13px;color:var(--text)}button:hover{border-color:var(--blue)}button:disabled{opacity:.45;cursor:not-allowed}\nbutton.primary{background:#37699e;border-color:#579ad4}button.danger{background:#562f3a;border-color:#ab6570}\ninput,select,textarea{width:100%;padding:10px;background:#101b2a;color:var(--text);border:1px solid var(--edge);border-radius:7px}input[type=checkbox]{width:auto;accent-color:#76b9f4}label{display:grid;gap:5px;font-size:12px;color:var(--mut)}a{color:#abd4ff}\n.shell{display:grid;grid-template-columns:255px minmax(0,1fr);min-height:100dvh}\naside{padding:22px 15px;background:#101926;border-right:1px solid var(--edge);display:flex;flex-direction:column;gap:22px}\n.brand img{max-width:160px;height:auto;display:block;margin:5px 0 12px}.brand strong{display:block;letter-spacing:.1em;font-size:13px}.brand small{color:var(--mut)}\nnav{display:grid;gap:8px}nav button{width:100%;text-align:left;background:transparent;border-color:transparent;padding:11px 12px}nav button.on,nav button:hover{background:#26384f;border-color:#425b78}\nnav small{color:var(--mut);margin:15px 8px 0}.sidebar-foot{margin-top:auto;display:grid;gap:12px;color:var(--mut);font-size:12px}\nmain{min-width:0;padding:22px clamp(16px,3vw,46px) 60px;max-width:1600px;width:100%;margin:auto}\n.top{display:flex;gap:14px;justify-content:space-between;align-items:center;margin-bottom:22px;padding-bottom:17px;border-bottom:1px solid var(--edge);flex-wrap:wrap}\nh1{margin:0;font-size:clamp(23px,3vw,30px);letter-spacing:-.02em}h2{margin:0 0 14px;font-size:19px}h3{margin:0 0 10px;font-size:15px}\n.muted,small{color:var(--mut)}p{margin:8px 0 16px}.eyebrow{color:#8db9e6;font-size:11px;text-transform:uppercase;letter-spacing:.13em}\n.card{background:rgba(25,37,54,.91);border:1px solid var(--edge);border-radius:13px;padding:20px;margin-bottom:17px}\n.kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px;margin-bottom:17px}.kpi{background:rgba(32,48,69,.9);border:1px solid var(--edge);padding:17px;border-radius:11px}.kpi strong{display:block;font-size:29px}.kpi span{color:var(--mut)}\n.flex{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.space{justify-content:space-between}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.formgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px;margin:14px 0}.full{grid-column:1/-1}\n.tablewrap{overflow:auto}table{width:100%;border-collapse:collapse;min-width:660px}th,td{padding:11px 9px;text-align:left;border-bottom:1px solid #ffffff16;vertical-align:middle}th{color:var(--mut);font-size:11px;letter-spacing:.04em}tr:hover td{background:#ffffff05}\n.pill{display:inline-block;padding:4px 9px;border-radius:99px;font-size:11px;border:1px solid #a9bbca4d;background:#ffffff0b}.pill.good{color:#a4ffdb;border-color:#388969}.pill.warn{color:#ffdb9f;border-color:#91704b}\n.meter{height:7px;background:#36465a;border-radius:9px;overflow:hidden;min-width:80px}.meter i{display:block;height:100%;background:linear-gradient(90deg,#4b8ac6,#5bd6ac)}\n.callout{padding:12px 14px;border:1px solid #487299;border-radius:9px;background:#24415a5e;margin-bottom:18px}\n.notice{display:none;margin-bottom:18px;padding:11px;border-radius:9px;border:1px solid #427b64;background:#23534250}.notice.bad{border-color:#8e5757;background:#733b3b55}\n.modrow{display:grid;grid-template-columns:70px minmax(0,1fr) 130px;gap:10px;align-items:center;border-bottom:1px solid #ffffff17;padding:9px 0}\n.competence{display:flex;align-items:center;gap:5px;flex-wrap:wrap}.competence label{display:flex;align-items:center;gap:6px;border:1px solid var(--edge);border-radius:8px;padding:7px 9px}\n.compact{padding:6px 9px;font-size:12px}code{font-size:12px;color:#b4d9f4}.hidden{display:none!important}\n@media(max-width:1000px){.kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.formgrid{grid-template-columns:repeat(2,minmax(0,1fr))}}\n@media(max-width:700px){.shell{display:block}aside{position:static;padding:12px}aside .brand img{max-width:112px;float:left;margin:0 12px 0 0}.brand{min-height:51px}.sidebar-foot{display:none}nav{display:flex;overflow-x:auto}nav small{display:none}nav button{white-space:nowrap;width:auto}main{padding:18px 12px 50px}.kpis{grid-template-columns:repeat(2,1fr)}.grid,.formgrid{grid-template-columns:1fr}.modrow{grid-template-columns:64px 1fr}.modrow button{grid-column:2;justify-self:start}}\n\n:host {display:block;color:var(--text,#e6edf6);font:14px/1.5 system-ui,\"Segoe UI\",sans-serif;--panel:#192536;--panel2:#223146;--edge:#34455c;--text:#e7eef7;--mut:#9caec3;--blue:#80b7ed}\n#ausbildungWorkspace {width:100%;max-width:1600px;margin:0 auto}\n#ausbildungWorkspace .top {margin:0 0 18px;padding:14px 0 16px}\n#ausbildungWorkspace nav {display:flex;flex-direction:row;flex-wrap:wrap;gap:8px;margin-bottom:20px}\n#ausbildungWorkspace nav button {width:auto;white-space:normal;border-color:var(--edge);background:var(--panel);padding:9px 13px}\n#ausbildungWorkspace nav button.on {background:#31577e;border-color:#649bd1}\n#ausbildungWorkspace .card{max-width:100%;overflow:visible}\n#ausbildungWorkspace .tablewrap{max-width:100%;overflow:auto}\n#ausbildungWorkspace .kpis{grid-template-columns:repeat(auto-fit,minmax(155px,1fr))}\n@media(max-width:700px){#ausbildungWorkspace nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}#ausbildungWorkspace nav button{width:100%}}\n";
  let instance=null;
  function create(container, initial={}, onNavigate=null) {
    const host=document.createElement('div');
    host.id='idvAusbildungModule';
    host.dataset.immersiveMode=window.IDVModern?.mode?.()==='modern'?'modern':'classic';
    host.dataset.immersiveMotion=document.documentElement.dataset.panelMotion==='on'&&window.IDVMotion?.isEnabled?.()?'on':'off';
    container.append(host);
    const shadow=host.attachShadow({mode:'open'});
    const style=document.createElement('style');style.textContent=css+"\n.exam-list{display:grid;gap:10px}\n.exam-row{--track:#83a9e3;--track-bg:#264266;--track-border:#486c9d;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:12px;padding:12px 14px;border:1px solid #ffffff18;border-left:3px solid var(--track);border-radius:10px;background:linear-gradient(110deg,var(--track-bg),#192536 48%);transition:border-color .15s,background-color .15s}\n.exam-row.pka{--track:#6ddccc;--track-bg:#173f42;--track-border:#387a79}\n.exam-row.kka{--track:#c1a4f4;--track-bg:#342b51;--track-border:#725b9c}\n.exam-row:hover{border-color:var(--track)}\n.exam-name{font-size:14px;font-weight:750;overflow-wrap:anywhere;color:#eff5fc}\n.exam-meta{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:5px;font-size:12px;color:#b6c5d7}\n.exam-track{display:inline-block;color:var(--track);background:var(--track-bg);border:1px solid var(--track-border);border-radius:5px;padding:1px 7px;font-size:11px;font-weight:800;letter-spacing:.05em}\n.exam-meter{height:6px;background:#ffffff13;border-radius:99px;margin-top:9px;overflow:hidden;max-width:310px}\n.exam-meter i{display:block;height:100%;border-radius:99px;background:var(--track)}\n.exam-status{display:inline-flex;align-items:center;gap:6px;padding:5px 9px;border:1px solid;border-radius:7px;font-size:11px;font-weight:700;line-height:1.4;max-width:150px}\n.exam-status::before{content:\"\";height:6px;width:6px;border-radius:50%;background:currentColor;flex-shrink:0}\n.exam-status.incomplete{color:#ffd28c;background:#61451f55;border-color:#936b39}\n.exam-status.ready{color:#9ce8bc;background:#235a3b66;border-color:#4a9168}\n.exam-status.not-ready{color:#ffb1b1;background:#682d3766;border-color:#a75d66}\n.exam-status.unknown{color:#c7d2df;background:#37475b55;border-color:#65788d}\n@media(max-width:540px){.exam-row{grid-template-columns:1fr;gap:8px}.exam-status{justify-self:start;max-width:none}}\n";
    style.textContent+="\nbutton.exam-row{width:100%;text-align:left;color:inherit;line-height:inherit;cursor:pointer}button.exam-row:hover{border-color:var(--track);filter:brightness(1.09)}button.exam-row:focus-visible{outline:2px solid var(--track);outline-offset:3px}button.exam-row .exam-name,button.exam-row .exam-meter{display:block}button.exam-row .exam-side{display:flex;align-items:center;gap:9px}button.exam-row .exam-arrow{font-size:20px;color:var(--track);line-height:1} @media(max-width:540px){button.exam-row .exam-side{justify-content:space-between}}";
    style.textContent+="\n.overview-grid{align-items:start}.overview-side{display:grid;gap:14px;min-width:0}.overview-side>.card{margin-bottom:0}.structure-compact{padding:16px!important}.structure-compact h2,.pma-reminders h2{font-size:17px;margin:0 0 10px}.structure-track{display:grid;grid-template-columns:74px minmax(0,1fr);gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid #ffffff12;font-size:12px}.structure-track:last-of-type{border:0}.structure-track b{color:#a9c9f2;font-size:12px}.structure-track span{color:var(--mut)}.structure-compact .structure-link{display:inline-block;font-size:12px;margin-top:8px}\n.pma-reminders{padding:16px!important;border-color:#8d56644d!important}.pma-reminders .reminder-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:11px}.pma-reminders .reminder-head h2{margin:0}.reminder-count{color:#e9a2ad;border:1px solid #b46f8055;border-radius:6px;padding:2px 7px;font-size:11px;white-space:nowrap}.reminder-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin-bottom:12px}.reminder-stat{display:grid;gap:2px;padding:8px;border:1px solid #ffffff14;border-radius:8px;background:#ffffff03}.reminder-stat strong{font-size:19px;line-height:1.2;color:#e9c1cc;font-variant-numeric:tabular-nums}.reminder-stat span{font-size:10px;color:var(--mut)}.reminder-list{display:grid;gap:7px}.reminder-row{--urgency:#8095ab;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;text-align:left;width:100%;border:1px solid #ffffff16;border-left:3px solid var(--urgency);border-radius:8px;background:#101c2c;padding:9px 10px;color:var(--text);line-height:1.4}.reminder-row[data-stage=\"dringend\"]{--urgency:#ed8293}.reminder-row[data-stage=\"stimmen\"]{--urgency:#cc8496}.reminder-row[data-stage=\"warnung\"]{--urgency:#d4ac73}button.reminder-row:hover{border-color:var(--urgency);background:#1b293c}button.reminder-row:focus-visible{outline:2px solid var(--urgency);outline-offset:2px}.reminder-row .reminder-person{min-width:0;display:grid;gap:3px}.reminder-name{font-size:13px;font-weight:700;overflow-wrap:anywhere}.reminder-meta{font-size:11px;color:var(--mut)}.reminder-stage{font-size:10px;color:var(--urgency);font-weight:650}.reminder-right{display:grid;justify-items:end;align-content:center;gap:3px;min-width:0}.reminder-right strong{font-size:15px;color:#f0c4ce;font-variant-numeric:tabular-nums;white-space:nowrap}.reminder-own{font-size:10px;color:var(--mut);text-align:right}.reminder-note{font-size:11px;color:var(--mut);margin:10px 0 0}.reminder-empty{font-size:12px;color:#99d7bd;margin:0}\n@media(max-width:480px){.reminder-stat{padding:6px}.reminder-row{gap:6px}.structure-track{grid-template-columns:66px minmax(0,1fr)}}\n";
    style.textContent+="\n.roomlog-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}\n.roomlog-head h2{margin-bottom:4px}.roomlog-head p{margin:0 0 12px}\n.roomlog-filters{display:grid;grid-template-columns:minmax(0,2fr) minmax(140px,1fr);gap:10px;margin:12px 0}\n.roomlog-list{display:grid;gap:9px}.roomlog-entry{border:1px solid var(--edge);border-radius:10px;background:#ffffff03;overflow:hidden}\n.roomlog-entry[open]{border-color:#6385a8}.roomlog-entry summary{cursor:pointer;list-style:none;padding:13px 15px;display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) minmax(0,1fr) auto;gap:12px;align-items:center}\n.roomlog-entry summary::-webkit-details-marker{display:none}.roomlog-entry summary:hover{background:#ffffff07}.roomlog-entry summary:focus-visible{outline:2px solid var(--blue);outline-offset:-3px}\n.roomlog-cell{display:grid;gap:3px;min-width:0;overflow-wrap:anywhere}.roomlog-cell b{font-size:13px}.roomlog-cell small{font-size:11px}.roomlog-side{display:grid;justify-items:end;gap:5px}.roomlog-arrow{color:var(--blue)}.roomlog-entry[open] .roomlog-arrow{transform:rotate(90deg)}\n.roomlog-events{padding:0 15px 12px;border-top:1px solid var(--edge)}.roomlog-event{display:grid;grid-template-columns:145px minmax(0,1fr);gap:12px;padding:10px 0;border-bottom:1px solid #ffffff12}.roomlog-event:last-child{border:0}.roomlog-event p{margin:4px 0 0;overflow-wrap:anywhere;font-size:12px}.roomlog-event time{font-size:12px;color:var(--mut)}\n@media(max-width:850px){.roomlog-entry summary{grid-template-columns:repeat(2,minmax(0,1fr))}.roomlog-side{justify-items:start}}@media(max-width:480px){.roomlog-filters,.roomlog-event{grid-template-columns:1fr}.roomlog-entry summary{gap:9px;padding:11px}.roomlog-events{padding:0 11px 9px}}\n";
    style.textContent+="\n.monitor-modern{margin-top:19px}\n.monitor-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:16px}\n.monitor-kpi{padding:14px;border:1px solid var(--edge);border-radius:13px;background:var(--panel2);min-width:0}\n.monitor-kpi strong{display:block;font-size:26px;font-weight:750;line-height:1.25;font-variant-numeric:tabular-nums}\n.monitor-kpi span{color:var(--mut);font-size:12px;overflow-wrap:anywhere}\n.monitor-kpi.ready strong{color:#9ce8bc}.monitor-kpi.pending strong{color:#ffd28c}\n.monitor-toolbar{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:10px;align-items:end;margin-bottom:13px}\n.monitor-toolbar.has-career{grid-template-columns:minmax(0,2fr) repeat(2,minmax(0,1fr))}\n.monitor-toolbar input,.monitor-toolbar select{border-radius:10px;min-width:0}\n.monitor-results{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 10px;color:var(--mut);font-size:12px}\n.monitor-results button{padding:6px 10px;font-size:12px}\n.monitor-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr));gap:12px;align-items:stretch}\n.monitor-card{--track-accent:#83a9e3;display:flex;flex-direction:column;gap:14px;padding:17px;border-radius:16px;background:linear-gradient(145deg,#ffffff06,transparent 65%),var(--panel);border:1px solid var(--edge);border-top:3px solid var(--track-accent);min-width:0}\n.monitor-card[data-monitor-career=PKA]{--track-accent:#6ddccc}.monitor-card[data-monitor-career=KKA]{--track-accent:#c1a4f4}\n.monitor-card[hidden],.monitor-empty[hidden]{display:none!important}.monitor-card:focus-within{border-color:var(--track-accent)}\n.monitor-card-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}\n.monitor-person{min-width:0;display:grid;gap:3px}.monitor-person strong{font-size:17px;line-height:1.25;overflow-wrap:anywhere}\n.monitor-person small{font-size:11px;overflow-wrap:anywhere}\n.monitor-career{flex:none;padding:3px 8px;border:1px solid var(--track-accent);color:var(--track-accent);border-radius:7px;line-height:1.3;font-size:12px;font-weight:750}\n.monitor-module-head{display:flex;justify-content:space-between;gap:6px;font-size:12px;margin-bottom:6px}\n.monitor-module-head b{font-variant-numeric:tabular-nums;color:var(--text)}\n.monitor-card .meter{height:8px;min-width:0}.monitor-card .meter i{background:var(--track-accent)}\n.monitor-checks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}\n.monitor-check{display:grid;align-content:start;justify-items:start;gap:5px;border:1px solid var(--edge);border-radius:10px;padding:9px;min-width:0}\n.monitor-check small{font-size:11px;overflow-wrap:anywhere}.monitor-check .exam-status{max-width:100%;overflow-wrap:anywhere}\n.monitor-check strong{font-size:13px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}\n.monitor-card-foot{display:flex;flex-direction:column;align-items:flex-start;gap:10px;margin-top:auto;border-top:1px solid var(--edge);padding-top:12px}\n.monitor-card-foot .exam-status{max-width:100%;overflow-wrap:anywhere}.monitor-card-foot button{width:100%;border-radius:10px;min-height:38px;text-align:center}\n.monitor-empty{padding:24px;text-align:center;border:1px dashed var(--edge);border-radius:12px;color:var(--mut)}\n@media(max-width:600px){.monitor-toolbar,.monitor-toolbar.has-career{grid-template-columns:1fr}.monitor-kpis{gap:6px}.monitor-kpi{padding:10px}.monitor-kpi strong{font-size:22px}.monitor-kpi span{font-size:11px}}\n";
    style.textContent+="\n#details.monitor-detail-modern{--detail-accent:#83a9e3;padding:clamp(14px,2.4vw,25px);border-radius:20px;border-top:3px solid var(--detail-accent);background:linear-gradient(145deg,#ffffff06,transparent 30%),var(--panel);scroll-margin-top:145px}\n#details.monitor-detail-modern[data-monitor-career=PKA]{--detail-accent:#6ddccc}\n#details.monitor-detail-modern[data-monitor-career=KKA]{--detail-accent:#c1a4f4}\n.monitor-detail-modern .monitor-detail-head{padding-bottom:17px;border-bottom:1px solid var(--edge);margin-bottom:18px;gap:12px}\n.monitor-detail-modern .monitor-detail-head h2{font-size:clamp(21px,2.5vw,28px);line-height:1.25;margin:5px 0 0;overflow-wrap:anywhere}\n.monitor-detail-modern .monitor-detail-head .eyebrow{color:var(--detail-accent);text-transform:none;letter-spacing:.04em}\n.monitor-detail-modern .kpis{gap:10px}\n.monitor-detail-modern .kpi{padding:14px;border-radius:14px;min-width:0}\n.monitor-detail-modern .kpi strong{font-size:clamp(22px,2.4vw,28px);font-variant-numeric:tabular-nums;line-height:1.4}\n.monitor-detail-modern .kpi .meter{margin-top:10px;height:7px;min-width:0}.monitor-detail-modern .kpi .meter i{background:var(--detail-accent)}\n.monitor-detail-modern .modrow[data-module-done]{grid-template-columns:64px minmax(0,1fr) auto;align-items:start;gap:12px;border:1px solid var(--edge);border-radius:13px;padding:13px;margin:8px 0;background:var(--panel2)}\n.monitor-detail-modern .modrow[data-module-done=true]{border-left:3px solid var(--ok)}\n.monitor-detail-modern .modrow[data-module-done=false]{border-left:3px solid var(--detail-accent)}\n.monitor-detail-modern .monitor-module-code{display:inline-flex;justify-content:center;align-items:center;width:fit-content;padding:6px 8px;border:1px solid var(--edge);border-radius:8px;background:var(--panel);font-size:12px;color:var(--detail-accent);white-space:nowrap}\n.monitor-detail-modern .monitor-module-status{display:inline-flex;gap:5px;align-items:center;margin-top:5px;color:var(--mut);font-size:12px}\n.monitor-detail-modern .modrow[data-module-done=true] .monitor-module-status{color:#9ce8bc}\n.monitor-detail-modern .modrow[data-module-done] button{min-height:34px;white-space:normal;align-self:start}\n.monitor-detail-modern .card{border-radius:15px;background:var(--panel2);padding:17px}\n.monitor-detail-modern .card h3{font-size:17px;margin-bottom:10px}\n.monitor-detail-modern .callout{border-radius:12px}\n.monitor-detail-modern .formgrid :is(input,textarea,select){border-radius:10px}\n@media(max-width:700px){.monitor-detail-modern .modrow[data-module-done]{grid-template-columns:52px minmax(0,1fr)}.monitor-detail-modern .modrow[data-module-done]>button{grid-column:2;justify-self:start}}\n";
    style.textContent+=`
:host([data-immersive-mode=modern]) .card{border-radius:22px;border-color:color-mix(in srgb,var(--text) 13%,var(--edge));background:linear-gradient(145deg,#ffffff06,transparent 58%),var(--panel);box-shadow:0 12px 30px #00000014,inset 0 1px 0 #ffffff0b}
:host([data-immersive-mode=modern]) :is(button,input,select,textarea){border-radius:12px}
:host([data-immersive-mode=modern]) :is(button,input,select,textarea):focus-visible{outline:2px solid #83a9e3;outline-offset:3px}
:host([data-immersive-mode=modern]) :is(.monitor-card,.monitor-kpi,.exam-row){border-radius:20px;background:radial-gradient(ellipse at 100% 0,color-mix(in srgb,var(--track-accent,#83a9e3) 11%,transparent),transparent 65%),var(--panel);border-color:color-mix(in srgb,var(--track-accent,#83a9e3) 23%,var(--edge));box-shadow:0 8px 26px #00000012,inset 0 1px 0 #ffffff0a}
:host([data-immersive-mode=modern]) .monitor-card{padding:20px;gap:16px}
:host([data-immersive-mode=modern]) .monitor-check{background:color-mix(in srgb,var(--text) 4%,var(--panel));border-radius:13px}
:host([data-immersive-mode=modern]) :is(.monitor-career,.exam-track){border-radius:9px}
:host([data-immersive-mode=modern]) .monitor-detail-modern{border-radius:24px}
:host([data-immersive-mode=modern]) .monitor-detail-modern .modrow[data-module-done]{border-radius:15px}
:host([data-immersive-mode=modern][data-immersive-motion=on]) :is(.monitor-card,.exam-row,button){transition:transform 300ms cubic-bezier(.16,1,.3,1),box-shadow 250ms ease,border-color 220ms ease,background-color 220ms ease}
@media (hover:hover) and (pointer:fine){:host([data-immersive-mode=modern][data-immersive-motion=on]) :is(.monitor-card,.exam-row):hover{transform:translateY(-3px);border-color:var(--track-accent,#83a9e3);box-shadow:0 12px 32px #0000002a}}
:host([data-immersive-mode=modern][data-immersive-motion=on]) button:active{transform:scale(.97)}
@media(prefers-reduced-motion:reduce){:host([data-immersive-mode=modern]) *{transition:none!important;animation:none!important}}
`;
    shadow.append(style);
    const surface=document.createElement('div');surface.innerHTML=template;
    shadow.append(surface);
const el=(q)=>shadow.querySelector(q);
const esc=(s)=>String(s==null?'':s).replace(/[&<>"']/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json=(s)=>{if(Array.isArray(s))return s;try{return JSON.parse(s||'[]')}catch{return []}};
const fmt=(v)=>v?String(v).slice(0,10).split('-').reverse().join('.'):'—';
// MySQL stores UTC; explicitly parse it as UTC and present German local time.
const fmtTimestamp=v=>{
 if(!v)return '—';
 const raw=String(v).trim();
 const iso=raw.replace(' ','T').replace(/\.(\d{3})\d+/,' .$1'.trim());
 const date=new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso)?iso:iso+'Z');
 return Number.isNaN(date.getTime())?'—':date.toLocaleString('de-DE',{timeZone:'Europe/Berlin',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'})+' Uhr';
};
const modName=(m)=>m.code==='WB'?'Weiterbildungen':m.code+' · '+m.titel;
const lessonCodeLabel=code=>code==='WB'?'Weiterbildung':code;
const lessonParticipantFits=(code,track)=>code==='WB'||(code?.startsWith('PM.')&&['PMA','PM'].includes(track))||(code?.startsWith('PK.')&&['PKA','KKA'].includes(track));
function lessonSyncParticipants(root,participants,previous=''){
 const deck=root.querySelector('#lessonDeck'),person=root.querySelector('#lessonParticipant');
 if(!deck||!person)return;
 const code=deck.selectedOptions[0]?.dataset.code;
 const chosen=previous||person.value;
 const matches=(Array.isArray(participants)?participants:[]).filter(p=>p&&p.key&&lessonParticipantFits(code,p.laufbahn));
 const make=(value,label,laufbahn='')=>{
   const option=document.createElement('option');option.value=String(value);option.textContent=label;option.dataset.laufbahn=laufbahn||'';return option;
 };
 person.replaceChildren(make('', 'Bitte auswählen'),...matches.map(p=>make(p.key,'DN '+p.dn+' · '+p.name+(p.laufbahn?' · '+(p.laufbahn==='PM'?'PM (Direkteinstieg)':p.laufbahn):''),p.laufbahn)));
 person.value=matches.some(p=>String(p.key)===chosen)?chosen:'';
 person.disabled=!matches.length;
 const submit=root.querySelector('#lessonCreateForm button[type="submit"]');
 if(submit)submit.disabled=!person.value;
 const hint=root.querySelector('#lessonParticipantHint');
 if(hint)hint.textContent=matches.length?matches.length+' passende Teilnehmer verfügbar.':'Für dieses Modul sind aktuell keine passenden aktiven oder abgemeldeten Teilnehmer vorhanden.';
}
const pill=(s)=>'<span class="pill '+(['Zugelassen','PM-Module abgeschlossen'].includes(s)?'good':/ausstehend|unvollständig|Nicht bereit|Mindestzeit/.test(s)?'warn':'')+'">'+esc(s)+'</span>';
const meter=(n,d)=>'<div class="meter" title="'+n+' von '+d+'"><i style="width:'+Math.min(100,Math.max(0,d?n/d*100:0))+'%"></i></div>';
let data=null,tab=initial.route||'uebersicht',track=initial.track||'PMA',selected=null,editing=null,busy=false,lessonInvite=null;
try{
 if(sessionStorage.getItem('idvAusbildungReturn')==='unterricht'){
   sessionStorage.removeItem('idvAusbildungReturn');
   tab='unterricht';
 }
}catch(_){/* Standardansicht ohne sessionStorage. */}
const monitorFilters={PMA:{query:'',status:'all',career:'all'},'PKA-KKA':{query:'',status:'all',career:'all'}};
const currentMonitorFilter=()=>monitorFilters[track]||monitorFilters.PMA;
const ROUTES=[['uebersicht','Übersicht'],['monitore','Anwärtermonitore'],['ausbilder','Ausbilderverwaltung'],['materialien','Ausbildungsunterlagen'],['unterricht','Unterrichtsräume']];
async function request(path,opt={}){
 const headers={'Accept':'application/json'};
 if(opt.body!==undefined)headers['Content-Type']='application/json';
 const r=await fetch('/api/ausbildung/'+path,{credentials:'same-origin',cache:'no-store',...opt,headers:{...headers,...(opt.headers||{})}});
 const j=await r.json().catch(()=>({}));
 if(!r.ok){let e=new Error(j.error||'HTTP '+r.status);e.status=r.status;throw e;}
 return j;
}
function message(v,bad=false){const e=el('#notice');e.textContent=v;e.className='notice'+(bad?' bad':'');e.style.display='block';}
function formObj(f){return Object.fromEntries(new FormData(f).entries())}
function allowedRoute(next){return !['ausbilder','materialien'].includes(next)||Boolean(data?.leitung);}
function setTab(next,nextTrack){
 if(!allowedRoute(next)&&data)return;
 const changed=tab!==next||(nextTrack&&track!==nextTrack);
 if(changed){tab=next;if(nextTrack)track=nextTrack;selected=null;editing=null;}
 render();
 if(changed)window.IDVMotion?.play(el('#root'),'tab');
}
let loadRevision=0;
async function load(background=false){
 const revision=++loadRevision;
 try{
   const next=await request('bootstrap');
   if(revision!==loadRevision||!host.isConnected)return;
   if(next.unterrichtBereit){
     try{const rooms=await request('unterricht');next.raeume=rooms.raeume||[];next.teilnehmerAuswahl=rooms.teilnehmerAuswahl||[];next.raumProtokoll=rooms.raumProtokoll||[];next.raumProtokollErlaubt=rooms.protokollErlaubt===true;}catch(err){next.raeume=[];next.teilnehmerAuswahl=[];next.raumProtokoll=[];next.raumProtokollErlaubt=false;next.unterrichtLadefehler=err.message||'Teilnehmer konnten nicht geladen werden.';}
   }else next.raeume=[];
   if(revision!==loadRevision||!host.isConnected)return;
   // Do not tear down forms/scroll positions after an unchanged background poll.
   if(background&&(busy||editing||selected||shadow.activeElement?.closest?.('form')||shadow.activeElement?.closest?.('#roomLog')))return;
   const unchanged=background&&data&&JSON.stringify(data)===JSON.stringify(next);
   data=next;
   if(Array.isArray(data.pmaHinweise))window.IDVPMA?.observe(data.pmaHinweise);
   if(unchanged&&!window.IDVTrainerPreset)return;
   if(!lessonInvite)for(const room of data.raeume){
     if(!Number(room.aktiv))continue;
     const link=sessionStorage.getItem('idvLesson:'+room.id);
     if(link && link.startsWith(location.origin+'/unterricht.html#')){
       lessonInvite={id:Number(room.id),link,titel:room.titel,modul_code:room.modul_code};
       break;
     }
   }
   el('#account').textContent=data.user.name+' · '+data.user.rolle;
   if(!['Ausbilder','Ausbildungsleitung'].includes(data.user.rolle))el('#back').classList.remove('hidden');
   el('#notice').style.display='none';
   if(window.IDVTrainerPreset){if(data.leitung){tab='ausbilder';editing={type:'trainer',id:null,personal:window.IDVTrainerPreset};selected=null;}window.IDVTrainerPreset=null;}
   render();
 }catch(e){
   if(revision!==loadRevision||!host.isConnected)return;
   if(background&&data){console.warn('Ausbildung: Hintergrundabgleich fehlgeschlagen',e);return;}
   data=null;
   if(e.status===401){
     el('#root').innerHTML='<div class="card"><h2>Deine Sitzung ist abgelaufen</h2>'+
       '<p>Bitte melde dich über das normale Polizeipanel erneut an. Du musst dafür keine zweite Ausbildungsanmeldung durchführen.</p>'+
       '<a href="/">Zur normalen Panel-Anmeldung</a></div>';
     message('Sitzung abgelaufen',true);return;
   }
   let setup=null;
   if(e.status===503||e.status===500){
     try{setup=await request('setup-status')}catch(_){/* Keine Administratorrechte oder Serverproblem */}
   }
   // Eine bereits eingerichtete Ausbildung kann nur die NEUE Personalbindung
   // vermissen. Dann ist 'bereit' weiterhin true: trotzdem Setup-Hilfe zeigen.
   if(setup && (!setup.bereit || !setup.personalbindungBereit || !setup.unterrichtBereit)){
     const missing=(setup.fehlendeTabellen||[]).map(esc).join(', ');
     const baseOk=!!setup.bereit;
     const linkMissing=setup.personalbindungBereit===false;
     const roomMissing=setup.unterrichtBereit===false;
     const parts=[];
     if(!baseOk)parts.push('Ausbildungs-Grundtabellen oder Rollen fehlen');
     if(linkMissing)parts.push('Verbindung zum zentralen Personalstamm fehlt');
     if(roomMissing)parts.push('Unterrichtsraum-Tabelle fehlt');
     el('#root').innerHTML='<section class="card" id="ausbildungSchemaRepair">'+
       '<span class="eyebrow">Einrichtung · gesicherte Nachinstallation</span>'+
       '<h2>'+ (baseOk&&linkMissing?'Personalstamm-Verknüpfung fehlt':'Ausbildungsdatenbank vervollständigen') +'</h2>'+
       '<p>Deine Anmeldung funktioniert. Der Ausbildungsbereich ist vorhanden, aber '+esc(parts.join('; ')||'eine Datenbankerweiterung fehlt')+'.</p>'+
       (missing?'<p><b>Fehlende Tabellen:</b> '+missing+'</p>':'')+
       (linkMissing?'<p><b>Benötigt:</b> eine eindeutige Zuordnung der Ausbildungsakten zum normalen Polizeipersonal (Feld <code>personal_quelle</code> und zugehöriger eindeutiger Index).</p>':'')+
       '<div class="callout"><b>Schritt 1: Sicherung erstellen.</b> Öffne im normalen Panel die Kategorie <b>Administration → Backup-Übersicht</b>, erstelle eine neue verschlüsselte Sicherung und lade sie sicher herunter. Für eine vollständige Schema-Wiederherstellung zusätzlich ein SQL-Backup beim Hoster erstellen.</div>'+
       '<div class="callout"><b>Schritt 2: Fehlende Erweiterung nachinstallieren.</b> Erst dann den Button unten benutzen. Die Serverroutine prüft selbst, ob ein aktuelles gültiges verschlüsseltes Backup existiert; ohne Backup wird keine Datenbankänderung durchgeführt. Die bestehenden Personalakten und Rollen werden nicht überschrieben.</div>'+
       '<div class="flex"><button data-action="setup-schema" class="primary">Fehlende Ausbildungs-Erweiterung einrichten</button> '+
       '<button data-action="retry-bootstrap">Status erneut prüfen</button></div>'+
       '<p class="muted">Nur Administratoren. Bei fehlenden ALTER-Rechten kann die additive Datei <code>scripts/mysql/2026-11-24-ausbildung-personal.sql</code> nach Backup über phpMyAdmin importiert werden. Der Hoster muss die aktuelle Dateiversion bereitstellen.</p>'+
       '</section>';
     message('Ausbildung benötigt eine geschützte Datenbank-Nachinstallation',true);
     return;
   }
   // Nichtadministratoren dürfen den Setup-Endpunkt nicht aufrufen. Sie
   // bekommen einen klaren Hinweis statt eines irreführenden Loginfehlers.
   if(e.status===503 && /Personalstamm|Ausbildungsdatenbank|Unterrichtsdatenbank/.test(e.message)){
     el('#root').innerHTML='<section class="card"><h2>Ausbildung wartet auf Datenbank-Erweiterung</h2>'+
       '<p>'+esc(e.message)+'</p>'+
       '<p>Ein Administrator muss zuerst unter <b>Administration → Backup-Übersicht</b> eine vollständige Datenbanksicherung erstellen und anschließend die fehlende Ausbildungs-Erweiterung installieren.</p>'+
       '<button data-action="retry-bootstrap">Erneut prüfen</button></section>';
     message('Ein Administrator muss die Ausbildungsdatenbank vervollständigen',true);
     return;
   }
   el('#root').innerHTML='<div class="card"><h2>Ausbildung konnte nicht geladen werden</h2>'+
     '<p>'+esc(e.message)+'</p>'+
     '<p>Du bist weiterhin im Polizeipanel angemeldet. Bitte aktualisiere den Ausbildungsbereich. Wenn der Fehler bleibt, muss der Datenbankfehler am Hoster geprüft werden.</p>'+
     '<button data-action="retry-bootstrap" class="primary">Erneut laden</button></div>';
   message(e.message,true);
 }
}
function voteDraftDirty(){
 const points=el('#dglPoints'),percent=el('#dglPercent');
 if(points&&percent&&selected){const d=selected.fortschritt.dgl||{};
   if(points.value!==String(d.punkte??'')||percent.value!==String(d.prozent??''))return true;}
 const v=el('#vote'),reason=el('#voteReason'),date=el('#votePatrolDate'),note=el('#voteNote');
 if(!v||!reason||!date||!note||!selected)return false;
 const old=selected.fortschritt.stimmen?.find(x=>Number(x.ausbilder_user_id)===Number(data?.user.id));
 return v.value!==(old?.stimme||'')||reason.value!==(old?.anlass||'')||
   date.value!==String(old?.streifenfahrt_datum||'').slice(0,10)||note.value!==(old?.bemerkung||'');
}
async function refreshSelected(){
 if(selected){const d=await request('anwaerter/'+selected.anwaerter.id);selected=d;}
 await load();
}
let selectedSyncing=false;
async function syncOpenTrainee(){
 if(selectedSyncing||busy||editing||!selected||tab!=='monitore'||!host.isConnected)return;
 const original=selected;
 selectedSyncing=true;
 try{
   const fresh=await request('anwaerter/'+original.anwaerter.id);
   if(!host.isConnected||busy||editing||selected!==original||tab!=='monitore')return;
   if(JSON.stringify(fresh)===JSON.stringify(original))return;
   if(voteDraftDirty()){
     if(fresh.fortschritt.rsa!==original.fortschritt.rsa)
       message('RSA wurde im Personalstamm geändert. Ungespeicherte Stimmangaben bleiben erhalten; bitte vor dem Speichern den neuen Stand prüfen.',true);
     return;
   }
   const scroll=window.scrollY;
   selected=fresh;
   const row=data.anwaerter.find(x=>Number(x.id)===Number(fresh.anwaerter.id));
   if(row)Object.assign(row,fresh.anwaerter,{fortschritt:fresh.fortschritt});
   render();
   window.scrollTo({top:scroll,behavior:'instant'});
   if(fresh.fortschritt.rsa!==original.fortschritt.rsa)message('RSA und Prüfungsstatus aus dem Personalstamm aktualisiert.');
 }catch(e){
   if(e.status===404&&selected===original&&!busy&&!editing&&!voteDraftDirty()){
     selected=null;await load();
   }
 }finally{selectedSyncing=false;}
}
function navRender(){
 el('#nav').innerHTML=ROUTES.filter(([key])=>allowedRoute(key)).map(([key,label])=>'<button type="button" data-tab="'+key+'" class="'+(tab===key?'on':'')+'">'+esc(label)+'</button>').join('');
 el('#nav').classList.toggle('hidden',Boolean(onNavigate));
 onNavigate?.(tab,track);
 el('#heading').textContent=tab==='monitore'?(track==='PMA'?'PMA-Monitor':'PKA-/KKA-Monitor'):(ROUTES.find(x=>x[0]===tab)?.[1]||'Ausbildung');
}
function render(){
 if(!data)return;
 if(!allowedRoute(tab)){tab='uebersicht';selected=null;editing=null;}
 navRender();
 const r=el('#root');
 if(tab==='uebersicht')r.innerHTML=overview();
 if(tab==='monitore'){
   const active=shadow.activeElement,focusId=active?.id,wasSearch=focusId==='monitorSearch',start=wasSearch?active.selectionStart:null,end=wasSearch?active.selectionEnd:null;
   r.innerHTML=monitors();updateVoteForm();filterModernMonitor();
   if(['monitorSearch','monitorStatus','monitorCareer'].includes(focusId)){
     const control=el('#'+focusId);if(control){control.focus({preventScroll:true});if(wasSearch&&start!==null)control.setSelectionRange(start,end);}
   }
 }
 if(tab==='ausbilder')r.innerHTML=trainers();
 if(tab==='materialien')r.innerHTML=materials();
 if(tab==='unterricht'){
   const oldDeck=r.querySelector('#lessonDeck')?.value||'',oldPerson=r.querySelector('#lessonParticipant')?.value||'';
   r.innerHTML=classroom();filterClassroomLog();
   const deck=r.querySelector('#lessonDeck'),person=r.querySelector('#lessonParticipant');
   if(deck&&person){
     const wanted=editing?.material?String(editing.material):oldDeck;
     if(wanted&&Array.from(deck.options).some(opt=>opt.value===wanted))deck.value=wanted;
     const sync=()=>lessonSyncParticipants(r,data.teilnehmerAuswahl);
     deck.addEventListener('change',()=>{if(editing?.type==='lesson-setup')editing.material=Number(deck.value);sync();});
     person.addEventListener('change',()=>{const submit=r.querySelector('#lessonCreateForm button[type="submit"]');if(submit)submit.disabled=!person.value;});
     lessonSyncParticipants(r,data.teilnehmerAuswahl,oldPerson);
   }
 }
 if(data.stimmenDetailsBereit===false){
   const warning='<section class="card" style="border-color:#aa8051"><h3>Erweiterung für Stimmabgaben fehlt noch</h3>'+
     '<p>Für die neuen Pflichtangaben (Streifenfahrt, Datum, sonstige Leistungen, Bemerkung) muss ein Administrator nach einer gesicherten Datenbanksicherung eine rein additive SQL-Erweiterung installieren. Bestehende Stimmen bleiben erhalten.</p>'+
     (data.user.rolle==='Administrator'?'<button data-action="setup-schema" class="primary">Neue Stimmabgabe-Felder sicher einrichten</button>':'<p class="muted">Bitte einen Administrator informieren.</p>')+
     '</section>';
   r.insertAdjacentHTML('afterbegin',warning);
 }
}
function examOverviewRow(x){
 const f=x.fortschritt||{};
 const track=['PMA','PKA','KKA'].includes(x.laufbahn)?x.laufbahn:'';
 const total=Math.max(0,Number(f.moduleGesamt)||0),done=Math.max(0,Math.min(total,Number(f.moduleFertig)||0));
 const pct=total?Math.round(done/total*100):0;
 const state=f.status==='Zugelassen'?'ready':f.status==='Nicht bereit'?'not-ready':(f.status==='Module unvollständig'||f.status==='RSA ausstehend'||f.status==='DGL-Praxis ausstehend'||f.status==='DGL-Prüfung ausstehend')?'incomplete':'unknown';
 return '<button type="button" class="exam-row '+track.toLowerCase()+'" data-action="open" data-id="'+Number(x.id)+'" aria-label="'+esc(x.name+' – Ausbildungsakte öffnen')+'" title="Ausbildungsakte öffnen"><span><span class="exam-name">'+esc(x.name)+'</span>'+
 '<span class="exam-meta"><span class="exam-track">'+esc(track||x.laufbahn)+'</span><span>'+done+' / '+total+' Module</span><span>'+pct+' %</span>'+(track==='PMA'?'<span class="exam-status '+(f.rsa?'ready':'incomplete')+'">RSA '+(f.rsa?'erhalten':'offen')+'</span>':'')+'</span>'+
 '<span class="exam-meter" role="progressbar" aria-label="Modulfortschritt" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'"><i style="width:'+pct+'%"></i></span></span>'+
 '<span class="exam-side"><span class="exam-status '+state+'">'+esc(f.status||'Unbekannt')+'</span><span class="exam-arrow" aria-hidden="true">›</span></span></button>';
}
function overview(){
 const direct=data.anwaerter.filter(x=>x.pm_direkteinstieg),a=data.anwaerter.filter(x=>!x.pm_direkteinstieg);const n=a.filter(x=>x.fortschritt.bereit).length;
 return '<p class="callout">Die normale Personaltabelle ist der Hauptdatenstamm. Anwärter werden anhand ihres aktuellen Dienstgrades automatisch PMA, PKA oder KKA zugeordnet. Direkt eingestellte Polizeimeister erhalten eine separate PM-Modulkontrolle ohne Prüfung.</p>'+
 '<div class="kpis"><div class="kpi"><strong>'+a.length+'</strong><span>Anwärter insgesamt</span></div><div class="kpi"><strong>'+a.filter(x=>x.laufbahn==='PMA').length+'</strong><span>PMA</span></div><div class="kpi"><strong>'+a.filter(x=>x.laufbahn==='PKA').length+'</strong><span>PKA</span></div><div class="kpi"><strong>'+a.filter(x=>x.laufbahn==='KKA').length+'</strong><span>KKA</span></div><div class="kpi"><strong>'+n+'</strong><span>Zur Prüfung zugelassen</span></div></div>'+
 '<div class="grid overview-grid"><section class="card"><h2>Prüfungsstand</h2>'+'<div class="exam-list">'+a.slice(0,12).map(examOverviewRow).join('')+'</div>'+
 (a.length?'':'<p class="muted">Noch keine Anwärter angelegt.</p>')+
 '</section><div class="overview-side"><section class="card structure-compact"><h2>Ausbildungsstruktur</h2><div class="structure-track"><b>PMA</b><span>7 Module · RSA · 2,5 Stimmenpunkte</span></div><div class="structure-track"><b>PKA / KKA</b><span>4 Module · DGL-Prüfung<br>Je 2 Std. DGL und Führungsassistenz</span></div><a class="structure-link" href="/aulk.html#laufbahnen" target="_blank" rel="noopener noreferrer">Laufbahnkonzept ansehen ↗</a></section>'+pmaReminderSection()+'</div></div>'+directPmSection(direct);
}
function monitorMatches(laufbahn,monitor){
 return monitor==='PMA'?laufbahn==='PMA':['PKA','KKA'].includes(laufbahn);
}
function pmaReminderSection(){
 const hints=data.pmaHinweise||[];
 const labels={hinweis:'Frühhinweis',warnung:'Zieltermin nähert sich',stimmen:'Nur Stimmen fehlen',dringend:'10-Tage-Ziel erreicht'};
 const ready=hints.filter(h=>h.nurStimmen).length,overdue=hints.filter(h=>h.stufe==='dringend').length,own=hints.filter(h=>!h.eigeneStimme).length;
 const stat=(value,label)=>'<div class="reminder-stat"><strong>'+value+'</strong><span>'+label+'</span></div>';
 const rows=hints.map(h=>{
   const id=Number(h.id),clickable=Number.isSafeInteger(id)&&id>0;
   const tag=clickable?'button':'div';
   return '<'+tag+' class="reminder-row" data-stage="'+esc(h.stufe)+'" '+(clickable?'type="button" data-action="open" data-id="'+id+'" title="Anwärterakte öffnen"':'')+'><span class="reminder-person"><span class="reminder-name">'+esc(h.name)+'</span><span class="reminder-stage">'+esc(labels[h.stufe]||'Hinweis')+'</span><span class="reminder-meta">'+(h.tage===null?'Eintrittsdatum fehlt':esc(h.tage)+' Tage')+' · '+esc(h.modulFertig)+'/'+esc(h.modulGesamt)+' Module · RSA '+(h.rsa?'✓':'offen')+'</span></span><span class="reminder-right"><strong>'+Number(h.fehlendePunkte).toLocaleString('de-DE')+' Pkt.</strong><span class="reminder-own">fehlen</span><span class="reminder-own">'+(h.eigeneStimme?'Eigene Stimme ✓':'Eigene Stimme offen')+(clickable?' ›':'')+'</span></span></'+tag+'>';
 }).join('');
 return '<section class="card pma-reminders"><div class="reminder-head"><h2>PMA · Offene Stimmen</h2><span class="reminder-count">'+hints.length+' Hinweise</span></div>'+
 (hints.length?'<div class="reminder-stats">'+stat(ready,'Nur Stimmen')+stat(overdue,'Ab Tag 10')+stat(own,'Eigene offen')+'</div><div class="reminder-list">'+rows+'</div><p class="reminder-note">Ziel: zehn Tage. Stimmabgabe ausschließlich nach eigener Beurteilung.</p>':'<p class="reminder-empty">✓ Keine aktuellen Stimmen-Erinnerungen.</p>')+'</section>';
}
function directPmSection(list){
 const complete=list.filter(x=>x.fortschritt.moduleAbgeschlossen).length;
 return '<section class="card"><div class="flex space"><div><h2>PM-Direkteinstieg · Modul-Kontrolle</h2><p class="muted">Nur PM-Pflichtmodule · keine PM-Prüfung, keine Stimmen und keine zusätzliche RSA-Pflicht.</p></div><span class="pill good">'+complete+' / '+list.length+' abgeschlossen</span></div>'+
 '<div class="tablewrap"><table><thead><tr><th>Dienstnr.</th><th>Polizeimeister</th><th>Eintritt</th><th>Module</th><th>Modulstatus</th><th></th></tr></thead><tbody>'+
 list.slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),'de')).map(x=>'<tr><td>'+esc(x.personalnummer??'—')+'</td><td><b>'+esc(x.name)+'</b><br><small>PM · Direkteinstieg</small></td><td>'+fmt(x.beginn)+'</td><td>'+x.fortschritt.moduleFertig+' / '+x.fortschritt.moduleGesamt+meter(x.fortschritt.moduleFertig,x.fortschritt.moduleGesamt)+'</td><td>'+pill(x.fortschritt.status)+'</td><td><button class="compact" data-action="open" data-id="'+Number(x.id)+'">Öffnen</button></td></tr>').join('')+
 '</tbody></table></div>'+(list.length?'':'<p class="muted">Keine direkt eingestellten Polizeimeister.</p>')+'</section>';
}

function modernMonitorCard(x){
 const f=x.fortschritt||{},career=String(x.laufbahn||''),ready=Boolean(f.bereit);
 const total=Math.max(0,Number(f.moduleGesamt)||0),done=Math.max(0,Math.min(total,Number(f.moduleFertig)||0));
 const pct=total?Math.round(done/total*100):0;
 const search=[x.name,x.personalnummer,x.nebenberuf,career,f.status].filter(v=>v!=null).join(' ').toLocaleLowerCase('de-DE');
 const check=(name,value)=>'<div class="monitor-check"><small>'+esc(name)+'</small>'+value+'</div>';
 const dateLabel=x.beginn?fmt(x.beginn):'—';
 const votes=f.stimmenSaldo!=null&&Number.isFinite(Number(f.stimmenSaldo))?Number(f.stimmenSaldo).toLocaleString('de-DE')+' Pkt.':'—';
 const time=f.mindestzeit||{},dgl=f.dgl||{};
 return '<article class="monitor-card" data-monitor-career="'+esc(career)+'" data-monitor-status="'+(ready?'ready':'pending')+'" data-monitor-search="'+esc(search)+'">'+
 '<div class="monitor-card-head"><div class="monitor-person"><strong>'+esc(x.name)+'</strong><small>DN '+esc(x.personalnummer??'—')+(x.nebenberuf?' · '+esc(x.nebenberuf):'')+'</small><small>Beginn: '+esc(dateLabel)+'</small></div><span class="monitor-career">'+esc(career)+'</span></div>'+
 '<div><div class="monitor-module-head"><span>Ausbildungsmodule</span><b>'+done+' / '+total+' · '+pct+' %</b></div><div class="meter" role="progressbar" aria-label="Modulfortschritt" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'"><i style="width:'+pct+'%"></i></div></div>'+
 '<div class="monitor-checks">'+(career==='PMA'?check('RSA-Schulung',dglBadge(f.rsa,f.rsa?'Erhalten':'Offen'))+check('Stimmenpunkte (Saldo)','<strong>'+esc(votes)+'</strong>'):
 check('Mindestzeit',dglBadge(time.erfuellt,time.tage==null?'Datum fehlt':Math.min(7,time.tage)+' / 7 Tage')+(time.ab?'<small>Ab '+esc(fmt(time.ab))+'</small>':''))+
 check('DGL-Praxis',dglBadge(dgl.pruefungMoeglich,((dgl.dgl?1:0)+(dgl.assistenz?1:0))+' / 2'))+
 check('DGL-Prüfung',dglBadge(dgl.pruefung,dgl.pruefung?'Abgeschlossen':'Offen'))+
 check('Stimmenpunkte (Saldo)','<strong>'+esc(votes)+'</strong>'))+'</div>'+
 '<div class="monitor-card-foot">'+dglBadge(ready,f.status||'Unbekannt')+'<button type="button" class="primary" data-action="open" data-id="'+Number(x.id)+'" aria-label="'+esc(x.name+' – Ausbildungsakte öffnen')+'">Ausbildungsakte öffnen ›</button></div></article>';
}
function monitorCardVisible(card,filter){
 return (!filter.query.trim()||card.dataset.monitorSearch.includes(filter.query.trim().toLocaleLowerCase('de-DE')))&&
 (filter.status==='all'||card.dataset.monitorStatus===filter.status)&&
 (filter.career==='all'||card.dataset.monitorCareer===filter.career);
}
function modernMonitorList(list){
 const filter=currentMonitorFilter(),ready=list.filter(x=>Boolean(x.fortschritt?.bereit)).length;
 const stat=(value,label,cls='')=>'<div class="monitor-kpi '+cls+'"><strong>'+value+'</strong><span>'+label+'</span></div>';
 const opts=(pairs,value)=>pairs.map(([v,label])=>'<option value="'+v+'" '+(v===value?'selected':'')+'>'+label+'</option>').join('');
 return '<section class="monitor-modern" aria-label="Anwärterübersicht">'+
 '<div class="monitor-kpis">'+stat(list.length,'Anwärter')+stat(ready,'Prüfungsbereit','ready')+stat(list.length-ready,'Noch nicht zugelassen','pending')+'</div>'+
 '<div class="monitor-toolbar '+(track==='PMA'?'':'has-career')+'"><label>Name oder Dienstnummer<input id="monitorSearch" type="search" placeholder="Anwärter suchen …" value="'+esc(filter.query)+'"></label>'+
 '<label>Prüfungsstatus<select id="monitorStatus">'+opts([['all','Alle'],['ready','Prüfungsbereit'],['pending','Noch nicht zugelassen']],filter.status)+'</select></label>'+
 (track==='PMA'?'':'<label>Laufbahn<select id="monitorCareer">'+opts([['all','PKA und KKA'],['PKA','Nur PKA'],['KKA','Nur KKA']],filter.career)+'</select></label>')+'</div>'+
 '<div class="monitor-results"><span id="monitorCount" role="status" aria-live="polite"></span><button type="button" id="monitorReset">Filter zurücksetzen</button></div>'+
 '<div class="monitor-cards">'+list.map(modernMonitorCard).join('')+'</div><p id="monitorEmpty" class="monitor-empty" hidden>Keine passenden Anwärter gefunden.</p></section>';
}
function filterModernMonitor(){
 const result=el('#monitorCount');if(!result)return;
 const cards=Array.from(shadow.querySelectorAll('.monitor-card')),filter=currentMonitorFilter();let shown=0;
 for(const card of cards){const visible=monitorCardVisible(card,filter);card.hidden=!visible;if(visible)shown++;}
 result.textContent=shown+' von '+cards.length+' Anwärtern';
 el('#monitorEmpty').hidden=shown!==0;
 el('#monitorReset').disabled=!filter.query&&filter.status==='all'&&filter.career==='all';
}

function monitors(){
 let list=data.anwaerter.filter(a=>!a.pm_direkteinstieg&&monitorMatches(a.laufbahn,track)).sort((a,b)=>String(a.name).localeCompare(String(b.name),'de'));
 const modern=window.IDVModern?.mode?.()==='modern';
 let html=(track==='PMA'?pmaReminderSection():'')+'<div class="card"><div class="flex space"><div class="flex">'+['PMA','PKA-KKA'].map(t=>'<button data-track="'+t+'" class="'+(track===t?'primary':'')+'">'+(t==='PMA'?'PMA':'PKA / KKA')+' ('+data.anwaerter.filter(x=>!x.pm_direkteinstieg&&monitorMatches(x.laufbahn,t)).length+')</button>').join('')+'</div>'+
 '<span class="pill good">Live aus dem zentralen Personalstamm</span></div>'+(modern?modernMonitorList(list):'<div class="tablewrap"><table><thead><tr><th>Dienstnr.</th><th>Anwärter</th>'+(track!=='PMA'?'<th>Laufbahn</th>':'')+'<th>Beginn</th>'+(track!=='PMA'?'<th>Mindestzeit (7 Tage)</th>':'')+'<th>Module</th>'+(track==='PMA'?'<th>RSA</th>':'<th>DGL-Praxis</th><th>DGL-Prüfung</th>')+'<th>Prüfungsstand</th><th></th></tr></thead><tbody>'+
 list.map(x=>'<tr><td>'+esc(x.personalnummer??'—')+'</td><td><b>'+esc(x.name)+'</b><br><small>'+esc(x.nebenberuf||'')+'</small></td>'+(track!=='PMA'?'<td><span class="exam-row '+esc(x.laufbahn.toLowerCase())+'" style="display:inline-block;padding:0;border:0;background:none"><span class="exam-track">'+esc(x.laufbahn)+'</span></span></td>':'')+'<td>'+fmt(x.beginn)+'</td>'+(track!=='PMA'?'<td>'+dglBadge(x.fortschritt.mindestzeit?.erfuellt,x.fortschritt.mindestzeit?.tage==null?'Datum fehlt':Math.min(7,x.fortschritt.mindestzeit.tage)+' / 7 Tage')+(x.fortschritt.mindestzeit?.ab?'<br><small>Ab '+fmt(x.fortschritt.mindestzeit.ab)+'</small>':'')+'</td>':'')+'<td>'+x.fortschritt.moduleFertig+'/'+x.fortschritt.moduleGesamt+meter(x.fortschritt.moduleFertig,x.fortschritt.moduleGesamt)+'</td>'+(track==='PMA'?'<td><span class="exam-status '+(x.fortschritt.rsa?'ready':'incomplete')+'">'+(x.fortschritt.rsa?'Erhalten':'Offen')+'</span></td>':'<td>'+dglBadge(x.fortschritt.dgl?.pruefungMoeglich,((x.fortschritt.dgl?.dgl?1:0)+(x.fortschritt.dgl?.assistenz?1:0))+' / 2')+'</td><td>'+dglBadge(x.fortschritt.dgl?.pruefung,x.fortschritt.dgl?.pruefung?'Abgeschlossen':'Offen')+'</td>')+'<td>'+pill(x.fortschritt.status)+'</td><td><button class="compact" data-action="open" data-id="'+x.id+'">Öffnen</button></td></tr>').join('')+
 '</tbody></table></div>'+(list.length?'':'<p class="muted">Für diese Laufbahn sind noch keine Datensätze angelegt.</p>'))+'</div>';
 if(track==='PMA')html+=directPmSection(data.anwaerter.filter(x=>x.pm_direkteinstieg));
 // Anwärter werden nur im Personalstamm angelegt.
 if(selected?.anwaerter && monitorMatches(selected.anwaerter.laufbahn,track))html+=traineeDetails(selected);
 if(editing?.type==='trainee-edit')html+=traineeForm(selected?.anwaerter);
 return html;
}
function traineeForm(a){
 return '<section class="card"><h2>Ausbildungsnotiz bearbeiten</h2><p class="muted">Name, Dienstgrad, Laufbahn, Dienstnummer und Eintrittsdatum stammen aus der Personalakte. Die RSA-Schulung kann separat im PMA-Monitor bestätigt werden.</p>'+
 '<p><b>'+esc(a?.name||'')+'</b> · '+esc(a?.laufbahn||'')+' · Dienstnummer '+esc(a?.personalnummer||'—')+'</p>'+
 '<form id="traineeForm" class="formgrid"><label class="full">Interne Ausbildungsbemerkung<textarea name="bemerkung" maxlength="2000" rows="3">'+esc(a?.bemerkung||'')+'</textarea></label>'+
 '<div class="full flex"><button type="submit" class="primary">Ausbildungsnotiz speichern</button><button type="button" data-action="cancel-edit">Abbrechen</button></div></form></section>';
}
function dglBadge(done,label){return '<span class="exam-status '+(done?'ready':'incomplete')+'">'+esc(label)+'</span>';}
function dglSection(p){
 if(!data.dglBereit)return '<section class="card"><h3>DGL-Praxis und Prüfung</h3><p>Die DGL-Erweiterung muss eingerichtet werden. Bis dahin erfolgt keine PK-/KK-Prüfungszulassung.</p>'+(data.user.rolle==='Administrator'?'<button data-action="setup-schema" class="primary">DGL-Erweiterung nach Backup einrichten</button>':'<p class="muted">Bitte den Administrator informieren.</p>')+'</section>';
 const d=p.dgl||{};
 const row=(key,title)=>'<div class="modrow"><b>2 Std.</b><div><b>'+esc(title)+'</b><div>'+dglBadge(d[key],d[key]?'Abgeschlossen':'Offen')+'</div>'+(d[key]?'<small>Bestätigt durch '+esc(d[key+'_von']||'—')+' · '+esc(fmtTimestamp(d[key+'_am']))+'</small>':'')+'</div><button class="compact '+(d[key]?'':'primary')+'" data-action="dgl-practice" data-part="'+key+'" data-done="'+(d[key]?'1':'0')+'" '+(d.pruefung&&d[key]?'disabled title="Zuerst DGL-Prüfung zurücksetzen"':'')+'>'+(d[key]?'↶ Zurücksetzen':'✓ Abschließen')+'</button></div>';
 return '<section class="card" style="margin-top:16px"><h3>DGL-Praxis · Pflichtnachweise</h3><p class="muted">Beide Praxisnachweise sind zwingend vor der DGL-Prüfung zu bestätigen.</p>'+row('dgl','Dienstgruppenleitung')+row('assistenz','Führungsassistenz')+
 '<h3 style="margin-top:20px">DGL-Prüfung</h3>'+dglBadge(d.pruefung,d.pruefung?'Abgeschlossen':d.pruefungMoeglich?'Zur DGL-Prüfung zugelassen':'Praxis ausstehend')+
 '<p class="muted">'+(d.pruefungMoeglich?'Punkte und Prozentwert der abgenommenen Prüfung eintragen.':'Die Prüfung ist gesperrt, bis beide Praxisnachweise abgeschlossen sind.')+'</p>'+
 '<div class="formgrid"><label>Erreichte Punkte<input id="dglPoints" type="number" min="0" max="99999999.99" step="0.01" value="'+esc(d.punkte??'')+'" '+(!d.pruefungMoeglich?'disabled':'')+'></label><label>Erreichte Prozent (%)<input id="dglPercent" type="number" min="0" max="100" step="0.01" value="'+esc(d.prozent??'')+'" '+(!d.pruefungMoeglich?'disabled':'')+'></label></div>'+
 (d.pruefung?'<p class="muted">Abgenommen durch '+esc(d.pruefung_von||'—')+' · '+esc(fmtTimestamp(d.pruefung_am))+'</p>':'')+
 '<div class="flex"><button class="primary" data-action="dgl-exam" '+(!d.pruefungMoeglich?'disabled':'')+'>'+(d.pruefung?'Ergebnis aktualisieren':'✓ DGL-Prüfung abschließen')+'</button>'+(d.pruefung?'<button class="danger" data-action="dgl-reset">Prüfung zurücksetzen</button>':'')+'</div></section>';
}
function traineeDetails(d){
 const a=d.anwaerter,p=d.fortschritt,direct=!!a.pm_direkteinstieg;
 const modern=window.IDVModern?.mode?.()==='modern';
 const canEdit=true;
 const myVoteRecord=p.stimmen?.find(v=>Number(v.ausbilder_user_id)===Number(data.user.id))||null;
 const modules=p.module.map(m=>{
   const decks=(data.materialien||[]).filter(x=>x.modul_code===m.code && /^https:\/\/docs\.google\.com\/presentation\//.test(x.url||''));
   const mayPresent=data.leitung||data.eigeneKompetenzen.includes(m.code);
   const presentation=decks.length?
      '<div class="flex" style="margin-top:7px">'+decks.map(deck=>
        '<a href="'+esc(deck.url)+'" target="_blank" rel="noopener noreferrer">📽 '+esc(deck.titel)+' ↗</a>'+
        (mayPresent?' <button type="button" class="compact primary" data-action="start-lesson" data-id="'+Number(deck.id)+'" data-code="'+esc(m.code)+'">Gemeinsamen Unterricht starten</button>':'')
      ).join(' ')+'</div>':
      '<div class="muted" style="font-size:12px">Noch keine AuLK-Präsentation zugeordnet'+
      (data.leitung?' · <button type="button" class="compact" data-action="link-module" data-code="'+esc(m.code)+'">Google-Link hinterlegen</button>':'')+'</div>';
   const completion=m.abgeschlossen?'<div class="muted" style="margin-top:5px"><b>Abgeschlossen durch: '+esc(m.ausbilderName||(m.bearbeitetVon?'Ausbilderkonto #'+m.bearbeitetVon:'Nicht dokumentiert'))+'</b><br>'+esc(fmtTimestamp(m.aktualisiert))+'</div>':'';
   return '<div class="modrow"'+(modern?' data-module-done="'+Boolean(m.abgeschlossen)+'"':'')+'><b'+(modern?' class="monitor-module-code"':'')+'>'+esc(m.code)+'</b><div><b>'+esc(m.titel)+'</b><div class="'+(modern?'monitor-module-status':'muted')+'">'+(m.abgeschlossen?'Abgeschlossen':'Offen')+'</div>'+completion+presentation+'</div>'+
    '<button type="button" class="compact" data-action="module" data-code="'+esc(m.code)+'" data-done="'+(m.abgeschlossen?'1':'0')+'" '+''+'>'+
    (m.abgeschlossen?'↶ Zurücksetzen':'✓ Abschließen')+'</button></div>';
 }).join('');
 return '<section class="card'+(modern?' monitor-detail-modern':'')+'" id="details"'+(modern?' data-monitor-career="'+esc(a.laufbahn)+'"':'')+'><div class="flex space'+(modern?' monitor-detail-head':'')+'"><div><span class="eyebrow">'+esc(direct?'PM · Direkteinstieg':a.laufbahn)+' · Dienstnummer '+esc(a.personalnummer||'—')+'</span><h2>'+esc(a.name)+'</h2></div><div class="flex">'+pill(p.status)+'<button data-action="close">Schließen</button></div></div>'+
 '<div class="kpis"><div class="kpi"><strong>'+p.moduleFertig+' / '+p.moduleGesamt+'</strong><span>Module abgeschlossen</span>'+(modern?meter(p.moduleFertig,p.moduleGesamt):'')+'</div>'+(direct?'<div class="kpi"><strong>'+Math.max(0,p.moduleGesamt-p.moduleFertig)+'</strong><span>Module offen</span></div>':'<div class="kpi"><strong>'+Number(p.stimmenSaldo).toLocaleString('de-DE')+'</strong><span>Punktesaldo</span></div><div class="kpi"><strong>'+Number(p.jaPunkte).toLocaleString('de-DE')+'</strong><span>Ja-Punkte ('+p.stimmenJa+' Stimmen)</span></div><div class="kpi"><strong>'+Number(p.neinPunkte).toLocaleString('de-DE')+'</strong><span>Nein-Punkte ('+p.stimmenNein+' Stimmen)</span></div>')+'</div>'+
 (!direct&&a.laufbahn==='PMA'?'<h3>Verpflichtende Zusatzschulung</h3><div class="modrow"><b>RSA</b><div><b>RSA-Schulung</b><div class="muted">Zwingend für die PMA-Prüfungszulassung · mit Personalstamm synchronisiert</div><span class="exam-status '+(p.rsa?'ready':'incomplete')+'">'+(p.rsa?'Erhalten':'Offen')+'</span></div><button type="button" class="compact '+(!p.rsa?'primary':'')+'" data-action="rsa" data-done="'+(p.rsa?'1':'0')+'">'+(p.rsa?'↶ Zurücksetzen':'✓ Abschließen')+'</button></div>':'')+
 (a.laufbahn!=='PMA'&&p.mindestzeit?'<div class="callout"><b>Mindestzeit: '+(p.mindestzeit.erfuellt?'Erfüllt':p.mindestzeit.tage==null?'Laufbahnbeginn prüfen':'Noch '+p.mindestzeit.resttage+' Tag(e)')+'</b>'+(p.mindestzeit.ab?' · Früheste Prüfungszulassung: '+fmt(p.mindestzeit.ab):'')+'</div>':'')+
 '<h3>Ausbildungsmodule</h3>'+modules+
 (direct?'':a.laufbahn==='PMA'?voteSection(p,myVoteRecord,canEdit):dglSection(p))+
 '<div class="flex" style="margin-top:20px"><button data-action="edit-trainee">Ausbildungsnotiz bearbeiten</button>'+(direct?'':'<button data-action="create-link" class="primary">Externen Link erzeugen / erneuern</button><button data-action="remove-link" class="danger">Externen Link sperren</button>')+'</div>'+
 (direct?'<p class="muted">Die PM-Module werden intern dokumentiert. Eine erneute Prüfung ist nicht vorgesehen.</p>':'<p class="muted">Externe Links zeigen Modulfortschritte, PMA-Stimmenanzahl und Prüfungsstatus, keine Namen oder internen Bewertungen.</p><div id="createdLink"></div>')+
 '</section>';
}
function voteSection(p,record,canEdit){
 const value=record?.stimme||'';
 const reason=record?.anlass||'';
 const ready=data.stimmenDetailsBereit!==false;
 const reasons=[['','Bitte Anlass wählen'],['Streifenfahrt','Streifenfahrt'],['Sonstige Leistungen','Sonstige Leistungen']].map(([code,label])=>'<option value="'+esc(code)+'" '+(reason===code?'selected':'')+'>'+esc(label)+'</option>').join('');
 return '<section class="card" style="margin-top:16px"><h3>PMA-Prüfungsabstimmung</h3>'+
 '<p class="muted"><b>Gewichtung:</b> Ausbilder auf Probe 0,5 · normale Ausbilder 1 · Leitungsdienst 1,5 · Ausbildungsleitung 2 Punkte. Bei Nein ist eine Begründung verpflichtend. Bei Ja wegen Streifenfahrt muss das Datum angegeben werden.</p>'+
 (!ready?'<div class="callout"><b>Einrichtung erforderlich:</b> Die Datenbankfelder für Anlass, Streifenfahrt-Datum und Bemerkung fehlen noch. Vor der nächsten Abstimmung muss ein Administrator nach einer Sicherung die Erweiterung installieren.'+
 (data.user.rolle==='Administrator'?' <button data-action="setup-schema" type="button">Stimmabgabe-Erweiterung installieren</button>':'')+'</div>':'')+
 '<div class="formgrid">'+
 '<label>Meine Stimme<select id="vote"><option value="" '+(!value?'selected':'')+'>Stimme zurückziehen</option><option value="Ja" '+(value==='Ja'?'selected':'')+'>Ja</option><option value="Nein" '+(value==='Nein'?'selected':'')+'>Nein</option></select></label>'+
 '<label id="reasonWrap">Anlass<select id="voteReason">'+reasons+'</select></label>'+
 '<label id="dateWrap">Datum der Streifenfahrt<input type="date" id="votePatrolDate" value="'+esc((record?.streifenfahrt_datum||'').slice(0,10))+'"></label>'+
 '<label class="full" id="noteWrap"><span id="voteNoteLabel">Bemerkung</span><textarea id="voteNote" rows="3" maxlength="2000" placeholder="Informationen zur Stimmabgabe">'+esc(record?.bemerkung||'')+'</textarea></label>'+
 '<div class="full flex"><button class="primary" type="button" data-action="vote" '+(!canEdit||!ready?'disabled':'')+'>Stimme mit Anlass speichern</button></div></div>'+
 '<h3>Abgegebene Stimmen · nur intern</h3>'+
 '<div class="tablewrap"><table><thead><tr><th>Ausbilder</th><th>Stimme</th><th>Gewicht</th><th>Anlass</th><th>Streifenfahrt</th><th>Bemerkung</th><th>Stimmabgabe (Datum &amp; Uhrzeit)</th></tr></thead><tbody>'+
 (p.stimmen||[]).map(v=>'<tr><td>'+esc(v.anzeigename)+'</td><td>'+esc(v.stimme)+'</td><td>'+Number(v.gewicht).toLocaleString('de-DE')+' P.</td><td>'+esc(v.anlass||'Alteintrag')+'</td><td>'+fmt(v.streifenfahrt_datum)+'</td><td style="white-space:pre-wrap;min-width:170px;max-width:330px">'+esc(v.bemerkung||'—')+'</td><td>'+esc(fmtTimestamp(v.aktualisiert))+'</td></tr>').join('')+
 '</tbody></table></div></section>';
}
function updateVoteForm(){
 const v=el('#vote'),reason=el('#voteReason'),when=el('#votePatrolDate'),note=el('#voteNote');
 if(!v||!reason||!when||!note)return;
 const present=v.value!=='';const isPatrol=present&&reason.value==='Streifenfahrt';
 const mustDate=v.value==='Ja'&&isPatrol;
 const mustNote=v.value==='Nein';
 const rw=el('#reasonWrap'),dw=el('#dateWrap'),nw=el('#noteWrap');
 if(rw)rw.classList.toggle('hidden',!present);
 if(dw)dw.classList.toggle('hidden',!isPatrol);
 if(nw)nw.classList.toggle('hidden',!present);
 reason.required=present;when.required=mustDate;note.required=mustNote;
 el('#voteNoteLabel').textContent=mustNote?'Bemerkung / Begründung (Pflicht bei Nein)':'Bemerkung (optional)';
}
function trainers(){
 let out='<div class="card"><div class="flex space"><div><h2>Ausbilderteam</h2><p class="muted">Kompetenzen, Funktionen und getrennte Zugänge</p></div>'+(data.leitung?'<button data-action="new-trainer" class="primary">+ Ausbilder anlegen</button>':'')+'</div><div class="tablewrap"><table><thead><tr><th>DN</th><th>Name</th><th>Kürzel</th><th>Dienstgrad</th><th>Funktion / Stimmgewicht</th><th>Module</th><th></th></tr></thead><tbody>'+
 data.ausbilder.map(t=>'<tr><td>'+esc(t.dienstnummer)+'<br><small>Login: '+esc(t.login_dienstnummer||'—')+'</small></td><td><b>'+esc(t.name)+'</b></td><td>'+esc(t.kuerzel)+'</td><td>'+esc(t.rang||'—')+(t.rang_synchronisiert===false?'<br><small class="muted">Gespeichert · Personalzuordnung fehlt</small>':'')+'</td><td>'+esc(t.funktion)+'<br><small>Gewicht '+Number(t.gewicht)+'</small></td><td>'+json(t.kompetenzen).map(x=>'<span class="pill">'+esc(x)+'</span>').join(' ')+'</td><td>'+(data.leitung?'<button class="compact" data-action="edit-trainer" data-id="'+t.id+'">Bearbeiten</button> <button class="compact danger" data-action="remove-trainer" data-id="'+t.id+'">Zugang entziehen</button>':'')+'</td></tr>').join('')+
 '</tbody></table></div></div>';
 if(editing?.type==='trainer')out+=trainerForm(editing.id?data.ausbilder.find(t=>Number(t.id)===editing.id):null);
 return out;
}
function trainerForm(t){
 const preset=(!t&&editing?.personal)||{};
 const allCandidates=data.ausbilderKandidaten||[];
 const candidates=allCandidates.filter(p=>!p.sperrgrund);
 const blocked=allCandidates.filter(p=>p.sperrgrund);
 const chosen=!t?candidates.find(p=>Number(p.personalnummer)===Number(preset.personalnummer??preset.dienstnummer)):null;
 const presetNr=Number(preset.personalnummer??preset.dienstnummer??0);
 const existing=!t&&presetNr?data.ausbilder.find(x=>Number(x.dienstnummer)===presetNr):null;
 const missingPreset=!t&&presetNr>0&&!chosen;
 const blockedPreset=blocked.find(x=>Number(x.personalnummer)===presetNr);
 const reason=data.ausbilderKandidatenFehler|| (blockedPreset?'DN '+presetNr+' · '+blockedPreset.name+': '+blockedPreset.sperrgrund:existing?'Für DN '+presetNr+' gibt es bereits ein aktives Ausbilderprofil.':'DN '+presetNr+' ist nicht im aktuellen Personalstamm vorhanden.');
 const codes=data.module.map(m=>m.code),current=json(t?.kompetenzen);
 const funcs=['Ausbildungsleitung','stv. Ausbildungsleitung','Leitungsdienst','Ausbilder gehobener Dienst','Ausbilder mittlerer Dienst','Ausbilder auf Probe'];
 return '<div class="card"><h2>'+(t?'Ausbilder bearbeiten':'Neuen Ausbilderzugang anlegen')+'</h2><p class="muted">Die Personalakte bleibt unverändert. Für jeden Ausbilder wird ein neuer, eigenständiger Login erstellt: AUS-&lt;Dienstnummer&gt;. Beispielsweise bekommt die Ausbildungs-DN 13 den Login AUS-13. Vorhandene Polizeikonten, Dienstnummern, Passwörter und Berechtigungen bleiben unverändert.</p>'+(missingPreset||(!t&&data.ausbilderKandidatenFehler)?'<p class="callout" role="status">'+esc(reason)+'</p>':'')+'<form id="trainerForm" class="formgrid">'+
 (!t?'<label class="full">Person aus dem Personalstamm auswählen<select id="trainerPerson" name="personalnummer" required><option value="">Bitte auswählen · ab Polizeiobermeister (alle Gruppen)</option>'+
 '<optgroup label="Auswählbar">'+candidates.map(p=>'<option value="'+Number(p.personalnummer)+'" '+(chosen&&Number(chosen.personalnummer)===Number(p.personalnummer)?'selected':'')+'>'+esc(p.dienstnummer+' · '+p.name+' · '+p.rang)+'</option>').join('')+'</optgroup>'+
 (blocked.length?'<optgroup label="Nicht auswählbar · Grund angezeigt">'+blocked.map(p=>'<option disabled value="'+Number(p.personalnummer)+'">'+esc(p.dienstnummer+' · '+p.name+' · '+p.rang+' — '+p.sperrgrund)+'</option>').join('')+'</optgroup>':'')+
 '</select><small>'+ (candidates.length+' auswählbar · '+blocked.length+' nicht auswählbar (Grund im Menü).')+'</small></label><input type="hidden" name="personal_quelle" value="'+esc(chosen?.quelle||'')+'">':'')+
 '<label>Dienstnummer<input name="dienstnummer" required maxlength="32" value="'+esc(t?.dienstnummer||chosen?.dienstnummer||'')+'" readonly></label>'+
 '<label>Name<input name="name" required maxlength="180" value="'+esc(t?.name||chosen?.name||'')+'" '+(!t?'readonly':'')+'></label>'+
 '<label>Kürzel<input name="kuerzel" maxlength="16" required value="'+esc(t?.kuerzel||chosen?.kuerzel||'')+'" '+(!t?'readonly':'')+'></label>'+
  '<label>Dienstgrad<input name="rang" maxlength="120" value="'+esc(t?.rang||chosen?.rang||'')+'" readonly><small>'+(t?.rang_synchronisiert===false?'Gespeicherter Rang · keine eindeutige aktuelle Personalzuordnung':'Automatisch aus der Personalakte übernommen')+'</small></label>'+
 '<label>Funktion<select name="funktion">'+funcs.map(x=>'<option '+(x===(t?.funktion||'Ausbilder auf Probe')?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>'+
 '<label>Eintritt in die Ausbildungsabteilung<input name="eintritt" type="date" '+(!t?'required':'')+' value="'+esc((t?.eintritt||'').slice(0,10))+'"></label>'+
 '<label>E-Mail<input type="email" name="email" maxlength="254" '+(!t?'required':'')+' value="'+esc(t?.email||chosen?.email||'')+'" '+(!t&&chosen?.email?'readonly':'')+'><small id="trainerEmailHint">'+(!t&&chosen?.email?'Aus Personalstamm übernommen.':'Falls nicht hinterlegt, bitte selbst eingeben.')+'</small></label>'+
 (!t?'<label>Startpasswort (nur bei neuem Konto Pflicht)<input type="password" name="startpasswort" autocomplete="new-password" required minlength="8"></label>':'')+
 '<label class="full">Interne Anmerkung<textarea name="notiz" rows="2">'+esc(t?.notiz||'')+'</textarea></label>'+
 '<div class="full"><h3>Freigegebene Ausbildungsmodule und Weiterbildungen</h3><div class="competence">'+codes.map(code=>'<label><input type="checkbox" name="kompetenz" value="'+esc(code)+'" '+(current.includes(code)?'checked':'')+'> '+esc(code==='WB'?'Weiterbildungen':code)+'</label>').join('')+'</div></div>'+
 '<div class="full flex"><button type="submit" class="primary" '+(!t&&!chosen?'disabled':'')+'>Speichern</button><button type="button" data-action="cancel-edit">Abbrechen</button></div></form></div>';
}
function materials(){
 const currentMaterial=editing?.type==='material'&&editing.id?data.materialien.find(m=>Number(m.id)===Number(editing.id)):null;
 const roomSetup=data.unterrichtBereit===false?'<div class="card"><h2>Unterrichtsraum noch nicht eingerichtet</h2><p>Die vorhandenen Ausbildungsmodule bleiben nutzbar. Für gemeinsame Bildschirmübertragungen fehlt noch die neue, additive Unterrichtstabelle.</p>'+(data.user.rolle==='Administrator'?'<p>Vor der Einrichtung ein vollständiges Datenbankbackup erstellen und herunterladen.</p><button data-action="setup-schema" class="primary">Unterrichtsraum-Datenbank sicher ergänzen</button>':'<p class="muted">Die Ergänzung kann ausschließlich ein Administrator nach aktueller Datenbanksicherung installieren.</p>')+'</div>':'';
 const moduleLinks='<section class="card"><h2>AuLK nach Ausbildungsmodul</h2><p>Google-Präsentationen direkt aufrufen oder für einen Anwärter eine gemeinsame Bildschirmübertragung starten.</p>'+data.module.map(m=>{
   const decks=(data.materialien||[]).filter(x=>x.modul_code===m.code&&/^https:\/\/docs\.google\.com\/presentation\//.test(x.url||''));
   const mayPresent=data.leitung||data.eigeneKompetenzen.includes(m.code);
   return '<div class="modrow"><b>'+esc(m.code)+'</b><div><strong>'+esc(m.titel)+'</strong><div class="flex" style="margin-top:5px">'+(decks.length?decks.map(d=>'<a href="'+esc(d.url)+'" target="_blank" rel="noopener noreferrer">'+esc(d.titel)+' ↗</a> '+(mayPresent?'<button class="compact" data-action="start-lesson" data-code="'+esc(m.code)+'" data-id="'+Number(d.id)+'">Unterricht starten</button>':'' )).join(' '):'<small class="muted">Noch kein Präsentationslink gespeichert.</small>')+'</div></div>'+(data.leitung?'<button class="compact" data-action="link-module" data-code="'+esc(m.code)+'">+ Zuordnen</button>':'')+'</div>';
 }).join('')+'</section>';
 return roomSetup+moduleLinks+'<div class="card"><h2>Ausbildungsbibliothek</h2><p>Hier werden die Google-Präsentationen, Ausbilderleitfäden und Ausbildungsdokumente verlinkt. Der Zugriff auf diese Übersicht erfordert einen Ausbilderzugang; die Freigaben innerhalb von Google Drive gelten zusätzlich.</p>'+
 '<div class="flex space"><a href="/aulk.html" target="_blank" rel="noopener noreferrer">Öffentliche AuLK-Bibliothek öffnen ↗</a>'+(data.leitung?'<button data-action="new-material" class="primary">+ Google-Link</button><button data-action="import-aulk" class="primary">AuLK-Zuordnungen importieren</button><button data-action="upload-material" class="primary">+ Datei hochladen</button>':'')+'</div></div>'+
 '<div class="card"><div class="tablewrap"><table><thead><tr><th>Modul</th><th>Unterlage</th><th>Typ</th><th></th></tr></thead><tbody>'+
 data.materialien.map(m=>'<tr><td>'+esc(m.modul_code||'Allgemein')+'</td><td>'+esc(m.titel)+'</td><td>'+esc(m.typ)+'</td><td>'+(Number(m.datei)?'<a href="/api/ausbildung/materialien/'+m.id+'/datei">Geschützt herunterladen ↘</a>':'<a href="'+esc(m.url)+'" target="_blank" rel="noopener noreferrer">Öffnen ↗</a>')+' '+(/^https:\/\/docs\.google\.com\/presentation\//.test(m.url||'')&&(data.leitung||data.eigeneKompetenzen.includes(m.modul_code))?'<button class="compact primary" data-action="start-lesson" data-code="'+esc(m.modul_code)+'" data-id="'+Number(m.id)+'">Unterricht</button> ':'')+(data.leitung?(!Number(m.datei)?'<button class="compact" data-action="edit-material" data-id="'+m.id+'">Bearbeiten</button> ':'')+'<button class="compact" data-action="public-material" data-id="'+m.id+'" data-active="'+Number(m.public_aktiv)+'">'+(Number(m.public_aktiv)?'Öffentlich ✓':'Öffentlich freigeben')+'</button> <button class="compact danger" data-action="remove-material" data-id="'+m.id+'">Entfernen</button>':'')+'</td></tr>').join('')+
 '</tbody></table></div>'+(data.materialien.length?'':'<p class="muted">Noch keine Einzelverknüpfungen hinterlegt. Die hochgeladene ZIP ist nicht automatisch öffentlich veröffentlicht worden.</p>')+'</div>'+
 (editing?.type==='material'?'<div class="card"><h2>'+(currentMaterial?'Google-Unterlage bearbeiten':'Google-Unterlage hinzufügen')+'</h2><form id="materialForm" class="formgrid"><label>Modul<select name="modul_code"><option value="">Allgemein / Weiterbildung</option>'+data.module.map(m=>'<option value="'+esc(m.code)+'" '+((currentMaterial?.modul_code??editing.module)===m.code?'selected':'')+'>'+esc(modName(m))+'</option>').join('')+'</select></label>'+
 '<label>Dokumenttyp<select name="typ">'+[...new Set(['Präsentation','Weiterbildung','Leitfaden','Prüfungsunterlage','Handout',...(currentMaterial?[currentMaterial.typ]:[])])].map(t=>'<option '+(t===(currentMaterial?.typ||(editing.module==='WB'?'Weiterbildung':'Präsentation'))?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label><label>Bezeichnung<input name="titel" required maxlength="200" value="'+esc(currentMaterial?.titel||'')+'"></label>'+
 '<label class="full">Google-Docs-, Slides-, Drive- oder Sites-Link<input type="url" name="url" required value="'+esc(currentMaterial?.url||'')+'" placeholder="https://docs.google.com/…"></label><div class="full flex"><button class="primary" type="submit">'+(currentMaterial?'Änderungen speichern':'Verlinken')+'</button><button type="button" data-action="cancel-edit">Abbrechen</button></div></form></div>':'')+
 (editing?.type==='upload'?'<div class="card"><h2>Interne Datei hochladen</h2><p class="muted">PDF-, DOCX-, PPTX- oder XLSX-Dateien bis 40 MB. Dateien bleiben außerhalb des Webroots und sind nur nach Anmeldung abrufbar. Die große ZIP bitte zuerst entpacken und die Module einzeln hochladen.</p><form id="uploadForm" class="formgrid" enctype="multipart/form-data"><label>Modul<select name="modul_code"><option value="">Allgemein / Weiterbildung</option>'+data.module.map(m=>'<option value="'+esc(m.code)+'">'+esc(modName(m))+'</option>').join('')+'</select></label><label>Dokumenttyp<select name="typ"><option>Präsentation</option><option>Leitfaden</option><option>Prüfungsunterlage</option><option>Handout</option></select></label><label>Bezeichnung<input name="titel" required maxlength="200"></label><label class="full">Datei<input type="file" name="datei" accept=".pdf,.pptx,.docx,.xlsx" required></label><div class="full flex"><button class="primary" type="submit">Geschützt hochladen</button><button type="button" data-action="cancel-edit">Abbrechen</button></div></form></div>':'');
}

let roomLogSearch='',roomLogStatus='all';
const roomLogOpen=new Set();
function roomLogGroups(rows){
 const groups=new Map();
 for(const x of rows){
   const raw=String(x.aktion||'');
   const start=raw.match(/^Unterricht für (\S+) gestartet; Sitzungs-ID (\d+);?\s*/);
   const other=raw.match(/^Unterrichtssitzung (\d+)\s*(?:·\s*)?/);
   const id=start?.[2]||other?.[1]||'';
   const key=id?'room-'+id:'event-'+String(x.id??groups.size);
   let g=groups.get(key);
   if(!g){g={key,id,events:[],code:'',trainer:'',person:'',topic:'',started:'',ended:false,joined:false,noJoin:false};groups.set(key,g);}
   const type=start?'start':other&&raw.slice(other[0].length)==='Live-Unterricht gestartet'?'live':other&&/^beendet;/.test(raw.slice(other[0].length))?'end':other&&/^Einladungsplatz belegt;/.test(raw.slice(other[0].length))?'join':'other';
   const payload=start?raw.slice(start[0].length):other?raw.slice(other[0].length):raw;
   const snapshot=payload.match(/Teilnehmer:\s*(.*?);\s*Thema:\s*(.+)$/);
   if(snapshot){
     if(!g.person||type==='start')g.person=snapshot[1];
     if(!g.topic||type==='start')g.topic=snapshot[2].replace(type==='join'?/ \(Identität nicht verifiziert\)$/:type==='end'?/; (?:Einladungsplatz belegt|Kein Beitritt erfasst)$/:/$^/,'');
   }
   if(type==='start'){g.code=start[1];g.trainer=x.benutzer||'';g.started=x.zeit||'';}
   if(type==='end'){g.ended=true;if(!g.trainer)g.trainer=x.benutzer||'';if(/; Einladungsplatz belegt$/.test(raw))g.joined=true;if(/; Kein Beitritt erfasst$/.test(raw))g.noJoin=true;}
   if(type==='live'){g.live=x.zeit;g.joined=true;}
   if(type==='end'){
     g.finish=x.zeit;
     const duration=payload.match(/^beendet; Dauer (\d+) s \(((?:PM|PK)\.\d+|WB)\); /);
     if(duration){g.seconds=Number(duration[1]);g.code=duration[2];}
   }
   if(type==='join')g.joined=true;
   g.events.push({...x,type});
 }
 return [...groups.values()];
}
function roomDurationChip(g){
 if(g.seconds==null)return g.ended?'<small>Keine Zeitmessung</small>':'';
 const duration=Math.floor(g.seconds/60)+' min '+String(g.seconds%60).padStart(2,'0')+' s';
 const range=(g.live?fmtTimestamp(g.live)+' – ':'Ende ')+fmtTimestamp(g.finish);
 return '<span class="pill good" title="'+esc(range)+'">Dauer · '+duration+'</span>';
}
function classroomLog(){
 const groups=roomLogGroups(data.raumProtokoll||[]);
 const labels={start:'Raum erstellt',live:'Live-Unterricht gestartet',join:'Einladungsplatz belegt',end:'Unterricht beendet',other:'Weiterer Vorgang'};
 return '<section class="card" id="roomLog"><div class="roomlog-head"><div><h2>Unterrichtsraum-Protokoll</h2><p class="muted">Nach Unterrichtsräumen gruppiert · letzte 500 dokumentierte Vorgänge · Zeiten in deutscher Ortszeit</p></div><span class="pill">'+groups.length+' Räume / Gruppen · '+(data.raumProtokoll||[]).length+' Vorgänge</span></div>'+
 '<div class="roomlog-filters"><label>Suche nach Teilnehmer, Ausbilder, Thema, Modul oder Raum-ID<input id="roomLogSearch" type="search" placeholder="Protokoll durchsuchen …" value="'+esc(roomLogSearch)+'"></label><label>Vorgangsstatus<select id="roomLogStatus">'+[['all','Alle Vorgänge'],['ended','Beendet'],['joined','Beitritt erfasst'],['nojoin','Beendet ohne Beitritt'],['open','Kein Ende protokolliert']].map(([value,label])=>'<option value="'+value+'"'+(roomLogStatus===value?' selected':'')+'>'+label+'</option>').join('')+'</select></label></div>'+
 '<p class="muted" style="font-size:12px">Die Dauer zählt ab Beitritt und Präsentationsstart bis zum Schließen. Ein belegter Einladungsplatz bestätigt nicht die Identität des Teilnehmers. Ein fehlender Endeintrag bedeutet nicht, dass der Raum noch aktiv ist. Ältere Ereignisse können außerhalb des Anzeigelimits liegen.</p>'+
 '<p id="roomLogCount" class="muted" aria-live="polite"></p><div class="roomlog-list">'+groups.map(g=>{
   const state=g.ended?'Beendet':g.live?'Live-Start erfasst':g.joined?'Beitritt erfasst':g.started?'Erstellt':'Vorgang erfasst';
   const participant=g.person||'Nicht erfasst';
   const join=g.joined?'Einladungsplatz belegt':g.noJoin?'Kein Beitritt erfasst':'Kein Beitritt dokumentiert';
   const search=[g.id,g.code,g.topic,g.trainer,g.person,...g.events.map(e=>e.aktion+' '+e.benutzer)].join(' ').toLocaleLowerCase('de-DE');
   return '<details class="roomlog-entry" data-roomlog-key="'+esc(g.key)+'" data-roomlog-search="'+esc(search)+'" data-ended="'+Number(g.ended)+'" data-joined="'+Number(g.joined)+'" data-nojoin="'+Number(g.noJoin&&!g.joined)+'"'+(roomLogOpen.has(g.key)?' open':'')+'><summary>'+
     '<span class="roomlog-cell"><small>'+esc(g.code?lessonCodeLabel(g.code):'Modul nicht erfasst')+(g.id?' · Raum #'+esc(g.id):'')+'</small><b>'+esc(g.topic||'Thema nicht erfasst')+'</b></span>'+
     '<span class="roomlog-cell"><small>Teilnehmerzuordnung</small><b>'+esc(participant)+'</b><small>'+esc(join)+'</small></span>'+
     '<span class="roomlog-cell"><small>Ausbilder</small><b>'+esc(g.trainer||'Nicht erfasst')+'</b><small>'+esc(g.live?'Live ab '+fmtTimestamp(g.live):g.started?'Erstellt: '+fmtTimestamp(g.started):'Letzter Vorgang: '+fmtTimestamp(g.events[0]?.zeit))+'</small></span>'+
     '<span class="roomlog-side"><span class="pill '+(g.ended?'':g.joined?'good':'warn')+'">'+esc(state)+'</span>'+roomDurationChip(g)+'<small>'+g.events.length+' Vorgänge <span class="roomlog-arrow" aria-hidden="true">›</span></small></span></summary>'+
     '<div class="roomlog-events">'+[...g.events].reverse().map(e=>'<div class="roomlog-event"><time>'+esc(fmtTimestamp(e.zeit))+'</time><div><b>'+esc(labels[e.type])+'</b> <small>· '+esc(e.benutzer||'Unbekannt')+'</small><p class="muted">'+esc(e.aktion)+'</p></div></div>').join('')+'</div></details>';
 }).join('')+'</div><p id="roomLogEmpty" class="muted" hidden>Keine passenden protokollierten Vorgänge.</p></section>';
}
function filterClassroomLog(){
 const log=el('#roomLog');if(!log)return;
 const query=roomLogSearch.trim().toLocaleLowerCase('de-DE');let count=0;
 const entries=log.querySelectorAll('.roomlog-entry');
 for(const entry of entries){
   const d=entry.dataset;
   const match=(!query||d.roomlogSearch.includes(query))&&(roomLogStatus==='all'||(roomLogStatus==='ended'&&d.ended==='1')||(roomLogStatus==='joined'&&d.joined==='1')||(roomLogStatus==='nojoin'&&d.nojoin==='1')||(roomLogStatus==='open'&&d.ended==='0'));
   entry.hidden=!match;if(match)count++;
 }
 el('#roomLogCount').textContent=count+' von '+entries.length+' Gruppen angezeigt';
 el('#roomLogEmpty').hidden=count!==0;
}

function classroom(){
 const decks=(data.materialien||[]).filter(d=>d.modul_code && /^https:\/\/docs\.google\.com\/presentation\//.test(d.url||'') &&
   (data.leitung||data.eigeneKompetenzen.includes(d.modul_code)));
 const ready=data.unterrichtBereit!==false;
 const deckOptions=items=>items.map(d=>'<option value="'+Number(d.id)+'" data-code="'+esc(d.modul_code)+'" '+(Number(editing?.material)===Number(d.id)?'selected':'')+'>'+esc((d.modul_code==='WB'?'':d.modul_code+' · ')+d.titel)+' ('+(data.teilnehmerAuswahl||[]).filter(p=>lessonParticipantFits(d.modul_code,p.laufbahn)).length+' Teilnehmer)</option>').join('');
 const groups=[['PMA – Grundausbildung',decks.filter(d=>d.modul_code.startsWith('PM.'))],['PKA / KKA – Ausbildung',decks.filter(d=>d.modul_code.startsWith('PK.'))],['Weiterbildungen',decks.filter(d=>d.modul_code==='WB')]];
 let out='<div class="card"><div class="flex space"><div><span class="eyebrow">Digitale Ausbildung · 1:1 Live</span>'+
 '<h2>Unterrichtsraum erstellen</h2></div><span class="pill '+(ready?'good':'warn')+'">'+(ready?'Bereit':'Einrichtung erforderlich')+'</span></div>'+
 '<p>Wähle ein Ausbildungsmodul oder eine Weiterbildung mit hinterlegter Google-Präsentation. Der Einladungslink funktioniert ohne Anmeldung, gilt maximal zwei Stunden und lässt einen Anwärter zu. Nur der angemeldete Ausbilder kann den Bildschirm freigeben und steuern.</p>'+
 '<div class="callout"><b>So funktioniert es:</b> Präsentation wählen → Raum erzeugen → Link kopieren → Ausbildertafel öffnen → Browser-Bildschirmfreigabe erlauben → nach dem Unterricht beenden.</div>';
 if(!ready)out+='<p class="muted">Ein Administrator muss nach einer verschlüsselten Datenbanksicherung die Unterrichtstabelle ergänzen.</p>';
 else if(data.unterrichtLadefehler)out+='<p class="callout" role="alert">Unterricht konnte nicht geladen werden: '+esc(data.unterrichtLadefehler)+'</p><button data-action="retry-bootstrap">Erneut laden</button>';
 else if(data.unterrichtFreigabeGrund==='profil_fehlt')out+='<p class="muted">Zu diesem Zugang wurde kein eindeutig zugeordnetes, aktives Ausbilderprofil gefunden. Bitte die Ausbildungsleitung die Zuordnung prüfen lassen oder den eigenen AUS-Zugang nutzen.</p>';
 else if(data.unterrichtFreigabeGrund==='module_fehlen')out+='<p class="muted">Deinem Ausbilderprofil sind keine aktiven Unterrichtsmodule freigegeben. Die Ausbildungsleitung kann diese unter Ausbilderverwaltung → Bearbeiten → Kompetenzen zuordnen.</p>';
 else if(!decks.length)out+='<p class="muted">Für deine freigegebenen Module ist noch keine Google-Präsentation hinterlegt. Bitte die Ausbildungsleitung um Zuordnung bitten.</p>';
 else out+='<form id="lessonCreateForm" class="formgrid"><label class="full">Ausbildungsmodul oder Weiterbildung<select id="lessonDeck" required>'+
 groups.filter(([,items])=>items.length).map(([label,items])=>'<optgroup label="'+esc(label)+'">'+deckOptions(items)+'</optgroup>').join('')+
 '</select></label><label class="full">Teilnehmer aus dem Personalstamm<select id="lessonParticipant" required><option value="">Bitte auswählen</option></select><small id="lessonParticipantHint" class="muted" role="status"></small><small class="muted">Bei PM-Modulen stehen auch direkt eingestellte Polizeimeister zur Auswahl; bei Weiterbildungen auch andere aktive Mitarbeiter. Der Link ist für eine Person vorgesehen.</small></label><div class="full flex"><button type="submit" class="primary">+ Unterrichtsraum erstellen</button>'+(data.leitung?'<button type="button" data-tab="materialien">Unterlagen verwalten</button>':'')+'</div></form>';
 if(lessonInvite)out+='<section class="card" style="margin-top:16px;border-color:#5b9bc8"><h3>Neuer Unterrichtsraum · '+esc(lessonCodeLabel(lessonInvite.modul_code))+'</h3>'+
 '<p>Dieser persönliche Einladungslink ist jetzt für den Anwärter freigegeben. Nicht öffentlich veröffentlichen.</p>'+
 '<label>Einladung ohne Login<input id="lessonLink" readonly value="'+esc(lessonInvite.link)+'"></label>'+
 '<div class="flex" style="margin-top:13px"><button type="button" class="primary" data-action="copy-lesson">Link kopieren</button>'+
 '<button type="button" data-action="open-room" data-id="'+lessonInvite.id+'">Ausbildertafel öffnen ↗</button>'+
 '<button type="button" data-action="end-room" data-id="'+lessonInvite.id+'" class="danger">Sitzung beenden</button></div></section>';
 out+='</div><div class="card"><h2>Meine aktiven Unterrichtsräume</h2><p class="muted">Status, Teilnehmer und Sitzungskontrolle. Beendete Räume werden hier nicht angezeigt.</p>'+
 '<div class="tablewrap"><table><thead><tr><th>Modul</th><th>Präsentation</th>'+(data.raumProtokollErlaubt?'<th>Erstellt von</th><th>Erstellt (UTC)</th>':'')+'<th>Ablauf (UTC)</th><th>Anwärter</th><th>Status</th><th></th></tr></thead><tbody>'+
 (data.raeume||[]).map(r=>'<tr><td><b>'+esc(lessonCodeLabel(r.modul_code))+'</b></td><td>'+esc(r.titel)+'</td>'+(data.raumProtokollErlaubt?'<td><b>'+esc(r.erstellt_von||'Unbekannter Ausbilder')+'</b></td><td>'+esc(String(r.erstellt||'').slice(0,16))+'</td>':'')+
 '<td>'+esc(String(r.ablauf||'').slice(0,16))+'</td><td>'+esc(r.zuordnung||'Teilnehmer nicht erfasst')+'<br><small class="muted">'+(Number(r.teilnehmer)?'Einladungsplatz belegt':'Wartet')+'</small></td><td>'+(!Number(r.aktiv)?'<span class="pill">Abgeschlossen</span>':'<span class="pill good">Aktiv</span>')+'</td>'+
 '<td>'+(Number(r.aktiv)?'<button class="compact" data-action="open-room" data-id="'+Number(r.id)+'">Öffnen</button> <button class="compact danger" data-action="end-room" data-id="'+Number(r.id)+'">Beenden</button>':'')+'</td></tr>').join('')+
 '</tbody></table></div>'+(data.raeume?.length?'':'<p class="muted">Keine aktiven Unterrichtsräume.</p>')+'</div>';
 if(data.raumProtokollErlaubt)out+=classroomLog();
 return out;
}
async function act(fn){
 if(busy)return;busy=true;
 try{await fn();}catch(e){message(e.message,true);if(e.status===409){await load();if(selected){try{selected=await request('anwaerter/'+selected.anwaerter.id);render()}catch{selected=null}}}}
 finally{busy=false}
}
shadow.addEventListener('click',async(e)=>{
 const tabBtn=e.target.closest('[data-tab]');if(tabBtn){setTab(tabBtn.dataset.tab);return}
 const trackBtn=e.target.closest('button[data-track]');if(trackBtn){track=trackBtn.dataset.track;selected=null;editing=null;render();return}
 const btn=e.target.closest('[data-action]');if(!btn)return;
 const mode=btn.dataset.action,id=Number(btn.dataset.id);
 if(mode==='retry-bootstrap'){await load();return}
 if(mode==='setup-schema'){
   if(!confirm('Bitte vorher unter Administration → Backup-Übersicht eine aktuelle verschlüsselte Datenbanksicherung erstellen UND herunterladen. Hast du zusätzlich ein vollständiges SQL-Backup beim Hoster?'))return;
   if(!confirm('Jetzt ausschließlich fehlende additive Ausbildungsfelder (unter anderem Anlass, Streifenfahrt-Datum, Bemerkung) installieren? Bestehende Personal- und Stimmabgabedaten werden nicht überschrieben. Der Server prüft das Backup.'))return;
   btn.disabled=true;btn.textContent='Geschützte Nachinstallation läuft …';
   try{
     const result=await request('setup',{method:'POST',body:JSON.stringify({bestaetigung:'BACKUP_ERSTELLT_AUSBILDUNG'})});
     if(!result?.schema?.personalbindungBereit||!result?.schema?.stimmenDetailsBereit)throw Error('Die erforderlichen Datenbankfelder sind nach der Einrichtung noch nicht verfügbar.');
     await load();message('Ausbildungsdatenbank und zentraler Personalstamm sind jetzt verbunden.');
   }catch(err){
     message(err.message,true);
     btn.disabled=false;btn.textContent='Nachinstallation erneut prüfen';
   }
   return;
 }
 if(!data)return;
 if(!data.leitung&&['new-trainer','edit-trainer','remove-trainer','import-aulk','new-material','edit-material','link-module','upload-material','public-material','remove-material'].includes(mode))return;
 if(mode==='cancel-edit'){editing=null;render();return}
 if(mode==='new-trainer'){editing={type:'trainer',id:null};render();return}
 if(mode==='edit-trainer'){editing={type:'trainer',id};render();return}
 if(mode==='import-aulk'){
   if(!data.leitung)return;
   const filePicker=document.createElement('input');filePicker.type='file';filePicker.accept='.json,application/json';
   filePicker.addEventListener('change',async()=>{
     if(!filePicker.files?.length)return;
     await act(async()=>{
       const raw=await filePicker.files[0].text();
       if(raw.length>100000)throw Error('Die Zuordnungsdatei ist zu groß.');
       let payload;try{payload=JSON.parse(raw)}catch{throw Error('Ungültige JSON-Datei');}
       if(!Array.isArray(payload.eintraege))throw Error('Die Datei enthält keine AuLK-Einträge.');
       if(!confirm('Bis zu '+payload.eintraege.length+' AuLK-Verknüpfungen PRIVAT ergänzen? Bestehende Einträge bleiben unberührt, keine automatische öffentliche Freigabe.'))return;
       const result=await request('materialien/import',{method:'POST',body:JSON.stringify({...payload,bestaetigung:'AULK_PRIVAT_IMPORT'})});
       await load();message('AuLK-Zuordnungen: '+result.neu+' neu, '+result.vorhanden+' bereits vorhanden. Nichts öffentlich geschaltet.');
     });
   },{once:true});
   filePicker.click();return;
 }
 if(mode==='new-material'){editing={type:'material',module:''};render();el('#materialForm')?.scrollIntoView({block:'start',behavior:'smooth'});return}
 if(mode==='edit-material'){const m=data.materialien.find(x=>Number(x.id)===id&&!Number(x.datei));if(!m)return;editing={type:'material',id,module:m.modul_code||''};render();el('#materialForm')?.scrollIntoView({block:'start',behavior:'smooth'});return}
 if(mode==='link-module'){tab='materialien';editing={type:'material',module:btn.dataset.code};render();el('#materialForm')?.scrollIntoView({block:'start',behavior:'smooth'});return}
 if(mode==='start-lesson'){tab='unterricht';editing={type:'lesson-setup',material:id};selected=null;render();return}
 if(mode==='copy-lesson'&&lessonInvite){const inp=el('#lessonLink');if(inp){try{await navigator.clipboard.writeText(inp.value);message('Einladungslink kopiert.')}catch{inp.select();message('Link markieren und kopieren.')}}return}
 if(mode==='open-room'){location.assign('/unterricht.html?raum='+id);return}
 if(mode==='end-room'){if(!confirm('Unterricht beenden? Der Link wird sofort ungültig.'))return;
   await act(async()=>{await request('unterricht/'+id+'/beenden',{method:'POST',body:'{}'});if(lessonInvite?.id===id)lessonInvite=null;await load();message('Unterricht beendet.')});return}
 if(mode==='upload-material'){editing={type:'upload'};render();return}
 if(mode==='close'){selected=null;editing=null;render();return}
 if(mode==='open'){
   if(voteDraftDirty()&&!confirm('Ungespeicherte Prüfungs- oder Stimmangaben verwerfen?'))return;
   await act(async()=>{
     const fromTab=tab,fromTrack=track;
     const detail=await request('anwaerter/'+id);
     if(!host.isConnected||tab!==fromTab||track!==fromTrack)return;
     const targetTrack=detail.anwaerter.laufbahn==='PMA'?'PMA':'PKA-KKA';
     tab='monitore';track=targetTrack;selected=detail;editing=null;
     render();el('#details')?.scrollIntoView({block:'start',behavior:'smooth'});
   });return
 }
 if(mode==='edit-trainee'){editing={type:'trainee-edit'};render();return}
 if(mode==='module'){await act(async()=>{const id=selected.anwaerter.id;await request('anwaerter/'+id+'/modul/'+encodeURIComponent(btn.dataset.code),{method:'PUT',body:JSON.stringify({abgeschlossen:btn.dataset.done!=='1',revision:Number(selected.anwaerter.revision)})});selected=await request('anwaerter/'+id);await load();message('Modul gespeichert.')});return}
 if(['dgl-practice','dgl-exam','dgl-reset'].includes(mode)){await act(async()=>{
   const part=mode==='dgl-practice'?btn.dataset.part:'pruefung';
   const done=mode==='dgl-exam'||(mode==='dgl-practice'&&btn.dataset.done!=='1');
   if(!done&&!confirm('DGL-Nachweis zurücksetzen? Die Prüfungszulassung kann dadurch entfallen.'))return;
   const body={bereich:part,abgeschlossen:done,revision:Number(selected.anwaerter.revision)};
   if(mode==='dgl-exam'){
     const points=el('#dglPoints'),percent=el('#dglPercent');
     if(!points?.value||!percent?.value||!points.checkValidity()||!percent.checkValidity())throw Error('Bitte gültige Punkte und Prozent (0–100) eintragen.');
     body.punkte=Number(points.value);body.prozent=Number(percent.value);
   }
   const id=selected.anwaerter.id;
   await request('anwaerter/'+id+'/dgl',{method:'PUT',body:JSON.stringify(body)});
   selected=await request('anwaerter/'+id);await load();message('DGL-Nachweis und Prüfungsstatus aktualisiert.');
 });return}
 if(mode==='rsa'){await act(async()=>{
   const id=selected.anwaerter.id,bisher=btn.dataset.done==='1';
   if(bisher&&!confirm('RSA-Schulung zurücksetzen? Die Prüfungszulassung kann dadurch entfallen.'))return;
   await request('anwaerter/'+id+'/rsa',{method:'PUT',body:JSON.stringify({abgeschlossen:!bisher,bisher,revision:Number(selected.anwaerter.revision)})});
   selected=await request('anwaerter/'+id);await load();message('RSA-Schulung und Prüfungsstatus aktualisiert.');
 });return}
 if(mode==='vote'){await act(async()=>{
   if(!data.stimmenDetailsBereit)throw Error('Die Stimmabgabe-Erweiterung muss nach einer Sicherung noch eingerichtet werden.');
   const id=selected.anwaerter.id,v=el('#vote').value,reason=el('#voteReason').value,
     date=el('#votePatrolDate').value,remark=el('#voteNote').value.trim();
   if(v && !reason)throw Error('Bitte den Anlass der Stimmabgabe auswählen.');
   if(v==='Nein'&&!remark)throw Error('Bei einer Nein-Stimme ist eine Bemerkung verpflichtend.');
   if(v==='Ja'&&reason==='Streifenfahrt'&&!date)throw Error('Bitte das Datum der Streifenfahrt angeben.');
   await request('anwaerter/'+id+'/stimme',{method:'PUT',body:JSON.stringify({
      stimme:v||null,anlass:reason||null,streifenfahrt_datum:date||null,bemerkung:remark,
      revision:Number(selected.anwaerter.revision)
   })});
   selected=await request('anwaerter/'+id);await load();
   message('Stimme mit Anlass gespeichert. Ausbildungsstand und Prüfungsstatus aktualisiert.');
 });return}
 if(mode==='create-link'){await act(async()=>{const r=await request('anwaerter/'+selected.anwaerter.id+'/link',{method:'POST',body:'{}'});const target=el('#createdLink');target.textContent='';const p=document.createElement('p');p.textContent='Neuer Link (bitte sicher an den Anwärter weitergeben):';const inp=document.createElement('input');inp.readOnly=true;inp.value=location.origin+r.pfad;target.append(p,inp);inp.select();message('Neuer externer Zugangslink erzeugt; ältere Links sind ungültig.')});return}
 if(mode==='remove-link'){if(!confirm('Externen Zugangslink wirklich sperren?'))return;await act(async()=>{await request('anwaerter/'+selected.anwaerter.id+'/link',{method:'DELETE'});message('Externer Link deaktiviert.')});return}
 if(mode==='remove-trainer'){if(!confirm('Ausbilderzugang endgültig entziehen? Die Ausbildungs-Dienstnummer wird wieder frei. Polizeikonto, Stimmen und Modulabschlüsse bleiben erhalten.'))return;await act(async()=>{await request('ausbilder/'+id,{method:'DELETE'});await load();message('Ausbilderzugang entzogen.')});return}
 if(mode==='public-material'){
   const next=btn.dataset.active!=='1';
   if(next&&!confirm('Diese Unterlage wirklich OHNE LOGIN im AuLK veröffentlichen? Nur freigegebene, nicht vertrauliche Inhalte auswählen.'))return;
   await act(async()=>{
     await request('materialien/'+id+'/freigabe',{method:'PATCH',body:JSON.stringify({public_aktiv:next})});
     await load();message(next?'Unterlage öffentlich freigegeben.':'Öffentliche Freigabe aufgehoben.');
   });return;
 }
 if(mode==='remove-material'){if(!confirm('Unterlage aus der Ausbildungsliste entfernen?'))return;await act(async()=>{await request('materialien/'+id,{method:'DELETE'});await load();message('Verknüpfung entfernt.')});}
});
shadow.addEventListener('submit',async(e)=>{
 const f=e.target;if(!f.id||!['trainerForm','traineeForm','materialForm','uploadForm','lessonCreateForm'].includes(f.id))return;
 e.preventDefault();
 if(f.id==='lessonCreateForm'){
   await act(async()=>{
     const deck=f.querySelector('#lessonDeck')?.selectedOptions[0];
     if(!deck)throw Error('Bitte eine Präsentation auswählen.');
     const participant=f.querySelector('#lessonParticipant')?.selectedOptions[0];
     if(!participant?.value||!lessonParticipantFits(deck.dataset.code,participant.dataset.laufbahn))throw Error('Bitte einen passenden Teilnehmer auswählen.');
     const r=await request('unterricht',{method:'POST',body:JSON.stringify({modul_code:deck.dataset.code,material_id:Number(deck.value),teilnehmer:participant.value})});
     const link=location.origin+r.einladung;
     sessionStorage.setItem('idvLesson:'+r.id,link);
     lessonInvite={id:r.id,link,titel:r.titel,modul_code:r.modul_code};
     editing=null;await load();message('Raum angelegt. Link kopieren und Ausbildertafel öffnen.');
   });return;
 }
 await act(async()=>{
  const b=formObj(f);
  if(f.id==='uploadForm'){
   const res=await fetch('/api/ausbildung/materialien/upload',{method:'POST',credentials:'same-origin',body:new FormData(f)});
   const answer=await res.json().catch(()=>({}));
   if(!res.ok){const err=new Error(answer.error||'Dateiupload fehlgeschlagen');err.status=res.status;throw err}
  }else if(f.id==='trainerForm'){
   b.kompetenzen=Array.from(f.querySelectorAll('[name=kompetenz]:checked')).map(x=>x.value);
   const id=editing.id;
   await request(id?'ausbilder/'+id:'ausbilder',{method:id?'PATCH':'POST',body:JSON.stringify(b)});
  }else if(f.id==='traineeForm'){
    b.revision=Number(selected.anwaerter.revision);
    await request('anwaerter/'+selected.anwaerter.id,{method:'PATCH',body:JSON.stringify(b)});
    selected=await request('anwaerter/'+selected.anwaerter.id);
  }else{
   b.modul_code=b.modul_code||null;
   if(b.modul_code==='WB'&&b.typ==='Präsentation')b.typ='Weiterbildung';
   const id=editing?.id;
   await request(id?'materialien/'+id:'materialien',{method:id?'PATCH':'POST',body:JSON.stringify(b)});
  }
  editing=null;await load();message('Änderung erfolgreich gespeichert.');
 });
});
el('#reload').addEventListener('click',()=>{
 if(voteDraftDirty()&&!confirm('Nicht gespeicherte Prüfungs- oder Stimmangaben verwerfen und aktuelle Daten laden?'))return;
 void act(refreshSelected);
});
shadow.addEventListener('input',e=>{
 if(e.target?.id==='monitorSearch'){currentMonitorFilter().query=e.target.value;filterModernMonitor();}
 if(e.target?.id==='roomLogSearch'){roomLogSearch=e.target.value;filterClassroomLog();}
});
shadow.addEventListener('click',e=>{
 if(e.target?.id!=='monitorReset')return;
 const filter=currentMonitorFilter();filter.query='';filter.status='all';filter.career='all';
 el('#monitorSearch').value='';el('#monitorStatus').value='all';if(el('#monitorCareer'))el('#monitorCareer').value='all';filterModernMonitor();el('#monitorSearch').focus();
});
shadow.addEventListener('toggle',e=>{const key=e.target?.dataset?.roomlogKey;if(key&&e.target.isConnected){if(e.target.open)roomLogOpen.add(key);else roomLogOpen.delete(key);}},true);
shadow.addEventListener('change',e=>{
 if(e.target?.id==='monitorStatus'){currentMonitorFilter().status=e.target.value;filterModernMonitor();}
 if(e.target?.id==='monitorCareer'){currentMonitorFilter().career=e.target.value;filterModernMonitor();}
 if(e.target?.id==='roomLogStatus'){roomLogStatus=e.target.value;filterClassroomLog();}
 if(['vote','voteReason'].includes(e.target?.id))updateVoteForm();
 if(e.target?.id==='trainerPerson'){
   const f=e.target.form;
   const p=(data.ausbilderKandidaten||[]).find(x=>!x.sperrgrund&&Number(x.personalnummer)===Number(e.target.value));
   for(const k of ['dienstnummer','name','kuerzel','rang','email'])f.elements.namedItem(k).value=p?.[k]||'';
   f.elements.namedItem('personal_quelle').value=p?.quelle||'';
   f.elements.namedItem('email').readOnly=Boolean(p?.email);
   el('#trainerEmailHint').textContent=p?.email?'Aus Personalstamm übernommen.':'Falls nicht hinterlegt, bitte selbst eingeben.';
   f.querySelector('[type=submit]').disabled=!p;
 }
});

load();
const refreshTimer=setInterval(()=>{
 if(host.isConnected && document.visibilityState==='visible' && !busy && !editing && !selected && !(tab==='unterricht'&&(el('#lessonParticipant')?.value||el('#lessonCreateForm')?.contains(shadow.activeElement)||el('#roomLog')?.contains(shadow.activeElement))) && ['uebersicht','monitore','unterricht','ausbilder'].includes(tab))
   void load(true);
},25000);
const selectedTimer=setInterval(()=>{
 if(host.isConnected&&document.visibilityState==='visible')void syncOpenTrainee();
},10000);

    return {host,refresh:load,navigate:setTab,destroy:()=>{clearInterval(refreshTimer);clearInterval(selectedTimer);}};
  }
  window.IDVAusbildung={
    laden(container,initial={},onNavigate=null){
      if(!container)return;
      if(instance&&instance.host.isConnected&&instance.host.parentElement===container){
        instance.navigate(initial.route||'uebersicht',initial.track);
        if(window.IDVTrainerPreset)void instance.refresh();
        return;
      }
      instance?.destroy?.();
      container.replaceChildren();
      instance=create(container,initial,onNavigate);
    }
  };
})();