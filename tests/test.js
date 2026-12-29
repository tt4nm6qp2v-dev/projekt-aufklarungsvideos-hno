// Prüft die App im Browser mit simulierter Kamera. Aufruf: node tests/test.js [Ordner für Bildschirmfotos]
const {chromium}=require('playwright'),path=require('path'),ROOT=path.join(__dirname,'..'),S=process.argv[2]||require('os').tmpdir();
const srv=require('child_process').spawn('python3',['-m','http.server','8123','-d',ROOT],{stdio:'ignore'});
(async()=>{await new Promise(r=>setTimeout(r,1000));
const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});
const c=await b.newContext({viewport:{width:1180,height:820}});const p=await c.newPage();
p.on('pageerror',e=>console.log('PAGEERR',e.message));p.on('console',m=>m.type()=='error'&&console.log('ERR',m.text()));
const shot=n=>p.screenshot({path:S+'/'+n+'.png'});
await p.goto('http://localhost:8123/');await p.click('#adm');await p.fill('#pn','1234');await p.click('button.p');
await p.waitForSelector('[data-e]');console.log('themen',await p.locator('[data-e]').count());await p.setInputFiles('#lg',ROOT+'/icon-192.png');await p.waitForSelector('#lx');await p.click('#sv');await p.waitForTimeout(300);console.log('logo nach Speichern',await p.evaluate(async()=>!!(await settings()).logo));await shot('admin');
await p.locator('[data-e]').first().click();await p.setInputFiles('#sf',__dirname+'/skript.docx');await p.waitForTimeout(500);
console.log('skript',JSON.stringify(await p.inputValue('#sc')));
await p.setInputFiles('#pf',ROOT+'/icon-512.png');await p.waitForSelector('[data-s]');await shot('edit');
await p.click('#rc');await shot('prep');await p.click('#go');await p.waitForSelector('#go:not([disabled])');await p.waitForTimeout(500);
console.log('mics',await p.locator('#mi option').count());await p.locator('#sp').fill('60');await p.click('#go');await p.waitForTimeout(5500);await shot('rec');
await p.click('#pa');const t1=await p.textContent('#tm');await p.waitForTimeout(1500);console.log('pause haelt',t1===await p.textContent('#tm'));await p.click('#pa');await p.waitForTimeout(3000);
await p.click('#go');await p.waitForSelector('#ok');await shot('review');await p.click('#ok');await p.waitForSelector('#pl',{timeout:30000});
console.log('cue',await p.inputValue('[data-s]'),await p.inputValue('[data-n]'));
console.log('bilder ok',await p.evaluate(()=>[...document.querySelectorAll('.pics img')].every(i=>i.naturalWidth>0)));
await p.click('#bk');await p.click('#xp');await p.waitForFunction(()=>document.getElementById('xp').textContent.includes('jetzt'));
const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#xp')]);await dl.saveAs(S+'/p.avpaket');
{const c2=await b.newContext(),q=await c2.newPage();q.on('pageerror',e=>console.log('PAGEERR2',e.message));await q.goto('http://localhost:8123/');await q.click('#adm');await q.fill('#pn','5678');await q.click('button.p');await q.setInputFiles('#ip',S+'/p.avpaket');await q.waitForFunction(()=>document.getElementById('toast').textContent.includes('Themen'));
console.log('import:',await q.textContent('#toast'),'| themen',await q.locator('[data-e]').count());await q.click('#hm');await q.waitForSelector('.tile');console.log('logo importiert',await q.locator('.head .logo').count());await q.click('.tile');await q.waitForSelector('.end',{timeout:30000});console.log('import spielt ab');await c2.close()}
// Aufnahme gegen Verlust gesichert: Neuladen, Verwerfen, Abbrechen und beendete Kameraspur
{const c3=await b.newContext({viewport:{width:1180,height:820}}),q=await c3.newPage();q.on('pageerror',e=>console.log('PAGEERR3',e.message));q.on('console',m=>m.type()=='error'&&console.log('ERR3',m.text()));
const muss=(ok,was)=>{console.log(was,!!ok);if(!ok)throw Error(was)};
const praxis=async()=>{await q.goto('http://localhost:8123/');await q.click('#adm');await q.fill('#pn','1234');await q.click('button.p');await q.waitForSelector('#xp')};
const teile=()=>q.evaluate(async()=>(await tx('blobs','readonly',o=>o.getAllKeys())).filter(k=>k.startsWith('rec/')).length);
const bereit=()=>q.waitForFunction(()=>document.getElementById('cam')&&!document.getElementById('go').disabled);
const start=async()=>{await bereit();await q.click('#go');await q.waitForSelector('#pa:not([hidden])');await q.waitForTimeout(6500)};
await praxis();await q.locator('[data-e]').first().click();await q.setInputFiles('#sf',__dirname+'/skript.docx');await q.waitForFunction(()=>document.getElementById('sc').value);await q.setInputFiles('#pf',ROOT+'/icon-512.png');await q.waitForSelector('[data-s]');
await q.click('#rc');await q.click('#go');await start();await praxis();
muss(await q.locator('#rs0').count(),'Aufnahme nach Neuladen angeboten');await q.screenshot({path:S+'/rettung.png'});
await q.click('#rs0');await q.waitForSelector('#ok');await q.waitForFunction(()=>document.getElementById('v').videoWidth>0);await q.click('#ok');await q.waitForSelector('#pl',{timeout:30000});
const f=await q.evaluate(async()=>(await films())[0]);muss(f.hasVideo&&f.dur>=3&&f.dur<9,'Dauer wiederhergestellt');muss(f.pics[0].start>0&&Math.round(f.pics[0].end-f.pics[0].start)===10,'Bildzeiten wiederhergestellt');
muss(await teile()===0,'Zwischenspeicher nach Übernehmen leer');muss(await q.evaluate(async()=>!(await get('blobs',(await films())[0].id)).type.includes(';')),'Dateityp wie bei normaler Aufnahme');
await q.click('#rc');await q.click('#go');await start();
await q.evaluate(()=>{const t=document.getElementById('cam').srcObject.getVideoTracks()[0];t.stop();t.dispatchEvent(new Event('ended'))});
await q.waitForSelector('#ok',{timeout:5000}).catch(()=>{});muss(await q.locator('#ok').count()&&(await q.textContent('[role=alert]')).includes('unterbrochen'),'Beendete Kamera schließt Aufnahme mit Hinweis ab');await q.screenshot({path:S+'/unterbrochen.png'});
muss(await teile()>0,'Aufnahme bleibt bis zur Entscheidung gesichert');
// Kopie eines inzwischen gelöschten Themas und ein Rest, der nur den Dateikopf enthält
await q.evaluate(async()=>{const ks=(await tx('blobs','readonly',o=>o.getAllKeys())).filter(k=>k.startsWith('rec/'));for(const k of ks)await put('blobs','rec/zz/'+k.split('/')[2],{...await get('blobs',k),film:'weg',title:'Gelöschtes Thema'});await put('blobs','rec/zzz/000000',{...await get('blobs',ks[0]),blob:new Blob(['kopf'])})});
await praxis();muss(await q.locator('[id^=rs]').count()===2,'Rest ohne Bild wird nicht angeboten');await q.click('#rs1');await q.click('#ok');await q.waitForSelector('#pl',{timeout:30000});muss(await q.inputValue('#ti')==='Gelöschtes Thema','Aufnahme zu gelöschtem Thema wiederhergestellt');
await q.evaluate(()=>del('blobs','rec/zzz/000000'));
await praxis();await q.click('#rx0');muss(await teile()>0,'Verwerfen fragt nach');await q.click('#rx0');await q.waitForSelector('#rx0',{state:'detached'});muss(await teile()===0,'Zwischenspeicher nach Verwerfen leer');
await q.locator('[data-r]').first().click();await q.click('#go');await start();muss(await teile()>0,'Teile während der Aufnahme gesichert');await q.evaluate(()=>document.getElementById('cam').srcObject.getTracks().forEach(t=>t.stop()));await q.waitForSelector('#ok');muss((await q.textContent('[role=alert]')).includes('unterbrochen'),'Hinweis auch wenn die Aufnahme von selbst endet');await q.click('#ag');await start();await q.click('#bk');await q.waitForSelector('.tip');muss(await teile()===0,'Zwischenspeicher nach Abbrechen leer');
await q.click('#go');await bereit();await q.evaluate(()=>{const t=document.getElementById('cam').srcObject.getAudioTracks()[0];t.stop();t.dispatchEvent(new Event('ended'))});
await q.waitForSelector('.tip');muss((await q.textContent('#toast')).includes('unterbrochen'),'Beendetes Mikrofon vor dem Start gemeldet');await c3.close()}
await p.click('#hm');await p.waitForSelector('.tile');await shot('home');
await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForTimeout(500);srv.kill();await c.setOffline(true);await p.reload();await p.waitForSelector('.tile');console.log('offline ok');
await p.click('.tile');let pic=false;for(let i=0;i<60&&!pic;i++){await p.waitForTimeout(150);pic=await p.locator('.stage.pic').count()>0}console.log('bild erscheint',pic);if(pic)await shot('play');
await p.waitForSelector('.end',{timeout:30000});await shot('end');await p.click('#eb');await p.waitForSelector('.tile');
await p.click('#adm');await p.fill('#pn','9999');await p.click('button.p');await p.waitForTimeout(300);console.log('falsche PIN:',await p.textContent('#toast'));
await b.close()})().catch(e=>{console.log('FAIL',e.message);process.exit(1)}).finally(()=>srv.kill());
