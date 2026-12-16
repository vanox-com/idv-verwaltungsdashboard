/* A synthetic account, production styles and shell, no live data or API writes. */
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.IDV_PLAYWRIGHT_PATH?pathToFileURL(process.env.IDV_PLAYWRIGHT_PATH).href:'playwright');
const index=readFileSync('public/index.html','utf8');
const styles=[...index.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n');
const main=index.match(/<main class="workspace-main">[\s\S]*?<\/main>/)?.[0];
assert.ok(main);
const fixture=`<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${styles}</style><link rel="stylesheet" href="/assets/panel-modern.css"><link rel="stylesheet" href="/assets/panel-motion.css"></head><body><div id="app"><aside id="appSidebar">Klassische Navigation</aside>${main}</div><script src="/assets/panel-navigation.js"></script><script src="/assets/panel-motion.js"></script><script src="/assets/panel-modern.js"></script><script>
const account={id:999,anzeigename:'Tobias Testbeamter',rolle:'Administrator',rechte:Object.fromEntries(MODS.map(m=>[m[0],2]))};
const summary={aktiv:42,faelligeBef:5,offeneRueckgaben:3,disziplinFaelle:2};
function wechsleZuModul(id,opts={}){IDVModern.beforeNavigate(id,opts);document.querySelector('#inhalt').innerHTML='<h1>'+id+'</h1><section class="box">Beispielinhalt</section>';IDVModern.sync(account,id,summary);return true;}
window.setTheme=theme=>document.documentElement.dataset.portalMode=theme;
IDVModern.sync(account,'dash',summary);IDVModern.choose('modern');
</script></body></html>`;
const paths=new Set(['panel-modern.css','panel-motion.css','panel-navigation.js','panel-motion.js','panel-modern.js','idv-polizei-logo-transparent.svg']);
const server=createServer((req,res)=>{
 if(req.url==='/'){res.setHeader('content-type','text/html');return res.end(fixture)}
 const name=req.url?.split('/').pop();if(!paths.has(name)){res.writeHead(404);return res.end()}
 res.setHeader('content-type',name.endsWith('.css')?'text/css':name.endsWith('.js')?'application/javascript':'image/svg+xml');res.end(readFileSync('public/assets/'+name));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.locator('.modern-welcome h1').waitFor();
 assert.equal(await page.locator('.modern-brand strong').innerText(),'Polizei-Verwaltungstool');
 assert.equal(await page.locator('#appSidebar').isVisible(),false);
 assert.equal(await page.locator('.modern-kpi').count(),4);
 const checkLayout=async()=>{
  await page.waitForTimeout(500);
  const info=await page.evaluate(()=>{
   const r=document.querySelector('.modern-welcome').getBoundingClientRect(),chrome=document.querySelector('#modernChrome').getBoundingClientRect(),width=document.documentElement.clientWidth;
   return {pageWidth:document.documentElement.scrollWidth,width,hero:r.width,heroLeft:r.left,heroRight:r.right,navLeft:chrome.left,navRight:chrome.right};
  });
  assert.ok(info.pageWidth<=info.width+1,JSON.stringify(info));
  assert.ok(info.hero>0&&info.heroLeft>=-1&&info.heroRight<=info.width+1,JSON.stringify(info));
  assert.ok(info.navLeft>=-1&&info.navRight<=info.width+1,JSON.stringify(info));
 };
 mkdirSync('browser-results',{recursive:true});
 await checkLayout();await page.screenshot({path:'browser-results/modern-desktop.png',fullPage:true,animations:'disabled'});
 await page.evaluate(()=>setTheme('hell'));await checkLayout();await page.screenshot({path:'browser-results/modern-light.png',fullPage:true,animations:'disabled'});
 await page.setViewportSize({width:390,height:844});await checkLayout();await page.screenshot({path:'browser-results/modern-mobile.png',fullPage:true,animations:'disabled'});
 await page.setViewportSize({width:360,height:780});await checkLayout();
 await page.locator('.modern-search').click();
 const search=page.locator('dialog input[type=search]');await search.fill('Dienstzeiten');await search.press('ArrowDown');
 assert.equal(await page.evaluate(()=>document.activeElement?.dataset.modernModule),'dienstzeiten');
 await page.keyboard.press('Enter');await page.locator('#inhalt h1').waitFor();
 assert.equal(await page.locator('#inhalt h1').innerText(),'dienstzeiten');
 assert.equal(await page.locator('#modernLauncher').isVisible(),false);
 await page.evaluate(()=>wechsleZuModul('dash'));
 await page.locator('.modern-groups button[data-modern-group=ausbildung]').click();
 await page.locator('.modern-hub-hero h1').waitFor();
 assert.equal(await page.locator('.modern-hub-hero h1').innerText(),'Ausbildung');
 assert.ok(await page.locator('.modern-app-card').count()>0);
 await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(100);
 assert.equal(await page.locator('html').getAttribute('data-panel-motion'),'off');
 assert.equal(await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length),0);
 await page.evaluate(()=>IDVModern.choose('classic'));
 assert.equal(await page.locator('#modernChrome').isVisible(),false);
 assert.equal(await page.locator('#modernLauncher').isVisible(),false);
 assert.equal(await page.locator('html').getAttribute('data-workspace-mode'),'classic');
 assert.deepEqual(errors,[]);
 console.log('Chromium: responsive layout, both themes, keyboard search, hubs, motion accessibility and classic switch passed');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
