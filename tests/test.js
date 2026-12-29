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
await p.click('#hm');await p.waitForSelector('.tile');await shot('home');
await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForTimeout(500);srv.kill();await c.setOffline(true);await p.reload();await p.waitForSelector('.tile');console.log('offline ok');
await p.click('.tile');let pic=false;for(let i=0;i<60&&!pic;i++){await p.waitForTimeout(150);pic=await p.locator('.stage.pic').count()>0}console.log('bild erscheint',pic);if(pic)await shot('play');
await p.waitForSelector('.end',{timeout:30000});await shot('end');await p.click('#eb');await p.waitForSelector('.tile');
await p.click('#adm');await p.fill('#pn','9999');await p.click('button.p');await p.waitForTimeout(300);console.log('falsche PIN:',await p.textContent('#toast'));
await b.close()})().catch(e=>{console.log('FAIL',e.message);process.exit(1)}).finally(()=>srv.kill());
