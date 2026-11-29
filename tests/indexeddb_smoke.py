from pathlib import Path
from playwright.sync_api import sync_playwright
import json, re, os, tempfile
root=Path(__file__).resolve().parents[1]; html=(root/'index.html').read_text(); mock=(root/'tests/indexeddb_mock.js').read_text()
# Default: mock IDB transactions because this execution environment blocks navigation.
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']); page=b.new_page(viewport={'width':1440,'height':1000}); errors=[];page.on('pageerror',lambda e:errors.append(str(e))); page.set_default_timeout(15000)
 def load(legacy=None,db=None):
  global page
  page.close();page=b.new_page(viewport={'width':1440,'height':1000});page.on('pageerror',lambda e:errors.append(str(e)));page.set_default_timeout(15000)
  pre='window.__legacy='+json.dumps(legacy or {})+';window.__restoreDB='+json.dumps(db or [])+';'
  page.set_content(html.replace('<head>','<head><script>'+pre+mock+'</script>',1));page.wait_for_function('storageReady&&!storageBusy');return page
 def snapshot(): return page.evaluate('Array.from(window.__dbs,([k,d])=>[k,Array.from(d.tables,([n,m])=>[n,Array.from(m)])])')
 load();assert page.evaluate('data.words.length')==6064;assert page.evaluate('MASTER_VERSION')==6;assert page.evaluate('DB_SCHEMA')==4
 assert page.evaluate('revision')==1
 page.evaluate('''async()=>{let d=defaults();d.seedVersion=3;d.words=d.words.map(w=>{let x={...w};for(const k of ['ipa_us','ipa_us_variants','ipa_uk','synonyms_wn','antonyms_wn','word_family','collocations','lexical_provenance','lexical_status'])delete x[k];return x});let w={...d.words[0],id:'U-migrate',word:'zzmigrate',meaning_id:'migrasi',added:day(),favorite:true};d.words.push(w);d.reviews[w.id]={attempts:1,correct:1,streak:1,due:later(1),last:day()};d.activity[day()]={attempts:1,correct:1,ids:[w.id]};d.importHistory=[{id:'B-old',name:'old.csv',date:day(),count:1,undone:false}];localStorage.setItem(KEY,JSON.stringify(d));window.__dbs.clear()}''')
 # Reload app script in same test window by new document content, retaining mock DB/legacy maps.
 legacy=page.evaluate('window.__legacy');load(legacy);assert page.evaluate('storageOrigin')=='migrated';assert page.evaluate('data.words.length')==3065;assert page.evaluate('data.seedVersion')==6;assert page.evaluate('Boolean(data.words.find(w=>w.id==="IELTS-0001").ipa_us)');assert page.evaluate('data.words.find(w=>w.id==="U-migrate").ipa_us===undefined');assert page.evaluate('xp()')==10;assert page.evaluate('data.importHistory[0].id')=='B-old';assert page.evaluate('JSON.parse(localStorage.getItem(KEY)).words.length')==3065
 page.locator('nav [data-go="add"]').click();page.locator('[data-go="bulk"]').click();page.locator('#biPaste').fill('word,meaning_id\nzzidb1,arti satu\nzzidb2,arti dua\nzzidb1,duplikat');page.locator('[data-bi="paste"]').click();page.wait_for_function('!storageBusy&&bi.rows.length>0');page.locator('[data-bi="preview"]').click();page.wait_for_function('!storageBusy&&bi.preview!==null');assert page.evaluate('bi.preview.valid.length')==2;page.locator('[data-bi="commit"]').click();page.wait_for_function('!storageBusy&&data.words.length===3067');assert page.evaluate('revision')==2
 # One new item receives a review; undo must preserve it and migration history.
 assert page.evaluate("record(data.words.find(w=>w.word==='zzidb1'),true)");page.on('dialog',lambda d:d.accept());page.locator('[data-bi-undo]').first.click();page.wait_for_function('!storageBusy&&data.words.length===3066');assert page.evaluate('xp()')==20;assert page.evaluate('data.words.some(w=>w.word==="zzidb1")');assert not page.evaluate('data.words.some(w=>w.word==="zzidb2")')
 # Atomic quota failure, retry, no silent success.
 page.locator('#biPaste').fill('zzquota — tes');page.locator('[data-bi="paste"]').click();page.wait_for_function('!storageBusy&&bi.rows.length>0');page.locator('[data-bi="preview"]').click();page.wait_for_function('!storageBusy&&bi.preview!==null');page.evaluate('window.__failIDB=true');page.locator('[data-bi="commit"]').click();page.wait_for_function('!storageBusy&&storageIssue');assert page.evaluate('data.words.length')==3066;assert page.evaluate('async()=> (await dbRead()).state.words.length')==3066;page.evaluate('window.__failIDB=false');page.locator('[data-bi="commit"]').click();page.wait_for_function('!storageBusy&&data.words.length===3067');assert page.evaluate('async()=> (await dbRead()).state.words.length')==3067
 # Reload uses database and ignores stale legacy data.
 load(legacy,snapshot());assert page.evaluate('storageOrigin')=='existing';assert page.evaluate('data.words.length')==3067;assert page.evaluate('xp()')==20
 # Revision conflict: stale writer must not overwrite newer data.
 assert page.evaluate('''async()=>{let other=structuredClone(data);other.goal=25;await dbWrite(other,committed,revision);data.goal=99;return !(await save())&&storageReadOnly&&(await dbRead()).state.goal===25}''')
 load(legacy,snapshot());assert page.evaluate('data.goal')==25;page.locator('nav [data-go="settings"]').click();assert 'IndexedDB aktif' in page.locator('#storage-state').inner_text();page.screenshot(path=os.path.join(tempfile.gettempdir(),'VocabNesia_V35_migration.png'),full_page=True)
 assert not errors,errors
 print('PASS: fresh, migration, preserved XP/history/favorites, bulk, safe undo, atomic failure/retry, reload, stale writer rejected, status UI (simulated IndexedDB)');b.close()
