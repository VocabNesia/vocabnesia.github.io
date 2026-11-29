from pathlib import Path
import tempfile
from playwright.sync_api import sync_playwright
import json, time
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text(); mock=(root/'tests/indexeddb_mock.js').read_text()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1440,'height':1000}); page.set_default_timeout(30000); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content(html.replace('<head>','<head><script>'+mock+'''Object.defineProperty(navigator,'storage',{configurable:true,value:{estimate:async()=>({usage:2097152,quota:1073741824}),persisted:async()=>false,persist:async()=>true}});</script>''',1));page.wait_for_function('storageReady&&!storageBusy')
 page.locator('nav [data-go="settings"]').click();page.locator('[data-sm="estimate"]').click();page.wait_for_function('sm.quota!==null&&!storageBusy');assert page.evaluate('sm.quota.quota')==1073741824
 page.locator('[data-sm="audit"]').click();page.wait_for_function('sm.audit!==null&&!storageBusy');assert page.evaluate('sm.audit.errors.length')==0
 assert page.evaluate('''()=>{let d=structuredClone(data);d.words.push({...d.words[0]});d.reviews['orphan']={attempts:1,correct:1,streak:1,due:day(),last:day()};return smAuditState(d).errors.length>=3}''')
 page.on('dialog',lambda d:d.accept()); before=page.evaluate('JSON.stringify(data)');page.locator('[data-sm="bench"]').click();page.wait_for_function('!storageBusy&&sm.status!=="Memproses…"',timeout=90000)
 report=page.evaluate('({status:sm.status,bench:sm.bench,dbs:[...window.__dbs.keys()]})');print(json.dumps(report,ensure_ascii=False),flush=True);assert report['bench'] and report['bench']['count']==10000 and report['bench']['total']==16064 and report['bench']['cleanup'];assert report['dbs']==['VocabNesia'];assert page.evaluate('JSON.stringify(data)')==before;assert page.evaluate('async()=> (await dbRead()).state.words.length')==6064
 page.screenshot(path=str(Path(tempfile.gettempdir())/'VocabNesia_V35_storage_manager.png'),full_page=True)
 page.locator('[data-go="bulk"]').click();page.locator('#biFile').set_input_files({'name':'synthetic.csv','mimeType':'text/csv','buffer':('word,meaning_id\n'+'\n'.join('vn-stress-'+str(i)+',sintetis '+str(i) for i in range(10000))).encode()});page.wait_for_function('!bi.busy&&bi.rows.length===10000');page.locator('[data-bi="preview"]').click();page.wait_for_function('!storageBusy&&bi.preview!==null');assert page.evaluate('bi.preview.valid.length')==10000
 t=time.perf_counter();page.locator('[data-bi="commit"]').click();page.wait_for_function('!storageBusy&&data.words.length===16064',timeout=90000);elapsed=round((time.perf_counter()-t)*1000);assert page.evaluate('async()=> (await dbRead()).state.words.length')==16064;assert page.evaluate('data.importHistory[0].count')==10000
 assert not errors,errors; print(json.dumps({'bulk_ui_commit_ms':elapsed,'total':16064,'errors':errors}),flush=True);b.close()
