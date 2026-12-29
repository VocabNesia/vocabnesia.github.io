'use strict';
const assert = require('node:assert/strict');
const fs=require('node:fs'), http=require('node:http'), path=require('node:path');
const {chromium}=require('playwright');
const base=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
  const rel=new URL(req.url,'http://localhost').pathname;
  const file=path.resolve(base,'.'+(rel==='/'?'/index.html':rel));
  if(!file.startsWith(base+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
async function main(){
  let browser,page;
  const issues=[];
  const shot=async name=>{if(process.env.CAPTURE)await page.screenshot({path:path.join(process.env.CAPTURE,name+'.png')})};
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
    const ctx=await browser.newContext({viewport:{width:1360,height:960},locale:'id-ID',reducedMotion:'reduce'});
    page=await ctx.newPage();
    page.setDefaultTimeout(7000);
    page.on('pageerror',e=>{console.error(e.message);issues.push(e.message)});
    page.on('console',m=>{if(m.type()==='error') console.error(m.text().slice(0,220));});
    page.on('dialog',d=>d.accept('QA'));
    const ready=q=>page.locator(q).first().waitFor({state:'visible'});
    const click=q=>page.locator(q).first().click();
    const tab=async t=>{await click('.vn-tabs [data-vn-tab="'+t+'"]');await ready(t==='home'?'.vn-banner':t==='admin'?'.vn-admin':'.av-'+t);};
    const layout=async label=>{
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert(overflow<=1,label+' overflows by '+overflow);
    };
    const url=process.env.LIVE_URL||'http://127.0.0.1:'+server.address().port+'/#kompetisi';
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await ready('.vn-banner');
    await layout('desktop');
    await shot('01-Turnamen');
    await tab('board');
    await ready('.av-pod');
    await shot('02-Klasemen');
    console.log('PASS desktop dashboard + board');
    await page.setViewportSize({width:390,height:844});
    for(const t of ['hall','social','rewards','profile','inbox','admin','board','home']){
      await tab(t);await layout(t);
      if(t==='home'||t==='board')await shot('03-Mobile-'+t);
    }
    console.log('PASS eight tabs, mobile');
    await click('#vn-practice [type=submit]');
    await ready('.vn-round');
    await page.reload();
    await ready('.vn-round');
    for(let i=0;i<5;i++){await page.waitForTimeout(350);await click('[data-vn-answer="0"]');}
    await ready('.vn-result');
    console.log('PASS reload + practice');
    await tab('home');
    await click('[data-vn-act=join]');
    await page.check('[name=rules]');await page.check('[name=pledge]');
    await click('.vn-dialog button[type=submit]');
    await page.getByText('✓ Terdaftar',{exact:true}).waitFor();
    await click('[data-vn-stage=LIVE]');
    await click('[data-vn-act=start]');
    await click('.vn-dialog button[type=submit]');
    await ready('.vn-round');
    await shot('04-Ronde');
    await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});
      document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('blur'));
      delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
    await page.getByText('Peringatan pertama.',{exact:false}).waitFor();
    for(let i=0;i<20;i++)await click('[data-vn-answer="'+(i%4)+'"]');
    await ready('.vn-result');
    await tab('home');
    await click('[data-vn-stage=UNDER_REVIEW]');
    await tab('admin');
    if(await page.locator('.vn-admin').getByText(/Jawaban terlalu cepat/).count()){
      await page.locator('.vn-admin summary').filter({hasText:'Peserta'}).click();
      await click('[data-admin="clear"][data-user="player"]');
      await page.waitForFunction(()=>JSON.parse(localStorage.getItem('vocabnesia-competition-demo-v1')).flags.every(f=>f.resolved));
      console.log('PASS anti-automation hold + admin review');
    }
    await tab('home');
    await click('[data-vn-stage=FINALIZED]');
    await click('[data-vn-stage=REWARDS_AVAILABLE]');
    await tab('rewards');
    await click('button[data-av-do=claim]');
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('vocabnesia-competition-demo-v1')).ledger.length>0);
    await page.reload();await ready('.av-rewards');
    console.log('PASS registration + live + visibility dedup + 20 answers + finalization + claim + reload');
    await page.setViewportSize({width:1240,height:900});
    await click('[data-theme-toggle]');await tab('board');
    await shot('05-Gelap');
    await tab('home');
    await click('[data-vn-act=mode]');
    await ready('[data-vn-act=account]');
    assert.equal(await page.locator('.vn-banner').count(),0);
    await page.reload();await ready('[data-vn-act=account]');
    await click('.vn-mode');
    await ready('.vn-banner');
    await click('#nav [data-go="games"]');
    await ready('#main .vn-entry');
    await click('#main .vn-entry');await ready('.vn-banner');
    console.log('PASS dark theme + official unavailable isolated across reload + legacy Games entry');
    if(!process.env.LIVE_URL){
      await page.evaluate(()=>navigator.serviceWorker.ready);
      await ctx.setOffline(true);await page.reload({waitUntil:'domcontentloaded'});await ready('.vn-banner');await ctx.setOffline(false);
      console.log('PASS PWA offline demo');
    }
    assert.deepEqual(issues,[]);
  }catch(e){
    if(page){
      console.error((await page.locator('body').innerText()).slice(0,1000));
      await shot('failed');
    }
    throw e;
  }finally{await browser?.close();server.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
