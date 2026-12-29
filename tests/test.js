// Prüft die App im Browser mit simulierter Kamera. Aufruf: node tests/test.js [Ordner für Bildschirmfotos]
// Falsche Ergebnisse, Seitenfehler und Abbrüche beenden den Test mit Fehlercode 1.
const {chromium}=require('playwright'),path=require('path'),ROOT=path.join(__dirname,'..'),S=process.argv[2]||require('os').tmpdir();
const srv=require('child_process').spawn('python3',['-m','http.server','8123','-d',ROOT],{stdio:'ignore'});
process.on('exit',()=>srv.kill());
const fehler=[],melde=t=>{fehler.push(t);console.log('FEHLER',t)};
// Vergleicht ein Ergebnis mit dem erwarteten Wert; der Test läuft danach weiter.
const pruefe=(name,ist,soll=true)=>{const i=JSON.stringify(ist),s=JSON.stringify(soll);i===s?console.log('ok    ',name):melde(`${name}: erwartet ${s}, erhalten ${i}`)};
// Für jede neue Seite aufrufen, damit Seitenfehler den Test scheitern lassen.
const horche=(seite,name)=>{seite.on('pageerror',e=>melde(`Seitenfehler (${name}): ${e.message}`));seite.on('console',m=>m.type()=='error'&&melde(`Konsole (${name}): ${m.text()}`))};
(async()=>{await new Promise(r=>setTimeout(r,1000));
const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});
const c=await b.newContext({viewport:{width:1180,height:820}});const p=await c.newPage();
horche(p,'Aufnahmegerät');
const shot=n=>p.screenshot({path:S+'/'+n+'.png'});
await p.goto('http://localhost:8123/');await p.click('#adm');await p.fill('#pn','1234');await p.click('button.p');
await p.waitForSelector('[data-e]');pruefe('Themen vorhanden',await p.locator('[data-e]').count(),7);await p.setInputFiles('#lg',ROOT+'/icon-192.png');await p.waitForSelector('#lx');await p.click('#sv');await p.waitForTimeout(300);pruefe('Logo bleibt nach Speichern',await p.evaluate(async()=>!!(await settings()).logo));await shot('admin');
await p.locator('[data-e]').first().click();await p.setInputFiles('#sf',__dirname+'/skript.docx');await p.waitForTimeout(500);
pruefe('Skript aus Word-Datei',await p.inputValue('#sc'),'Guten Tag. Hören ist wichtig.\n[Bild 1] Hier sehen Sie das Ohr.');
await p.setInputFiles('#pf',ROOT+'/icon-512.png');await p.waitForSelector('[data-s]');await shot('edit');
await p.click('#rc');await shot('prep');await p.click('#go');await p.waitForSelector('#go:not([disabled])');await p.waitForTimeout(500);
pruefe('Mikrofon wählbar',await p.locator('#mi option').count()>0);await p.locator('#sp').fill('60');await p.click('#go');await p.waitForTimeout(5500);await shot('rec');
await p.click('#pa');const t1=await p.textContent('#tm');await p.waitForTimeout(1500);pruefe('Aufnahmezeit läuft',t1!=='0:00');pruefe('Pause hält die Zeit an',await p.textContent('#tm'),t1);await p.click('#pa');await p.waitForTimeout(3000);
await p.click('#go');await p.waitForSelector('#ok');await shot('review');await p.click('#ok');await p.waitForSelector('#pl',{timeout:30000});
{const von=+await p.inputValue('[data-s]'),bis=+await p.inputValue('[data-n]');pruefe(`Bildzeit aus Skript (${von} bis ${bis} s)`,von>=1&&von<=3&&Math.abs(bis-von-10)<=1)}
pruefe('Bilder werden angezeigt',await p.evaluate(()=>[...document.querySelectorAll('.pics img')].map(i=>i.naturalWidth>0)),[true]);
await p.click('#bk');await p.click('#xp');await p.waitForFunction(()=>document.getElementById('xp').textContent.includes('jetzt'));
const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#xp')]);await dl.saveAs(S+'/p.avpaket');
{const c2=await b.newContext(),q=await c2.newPage();horche(q,'Zweitgerät');await q.goto('http://localhost:8123/');await q.click('#adm');await q.fill('#pn','5678');await q.click('button.p');await q.setInputFiles('#ip',S+'/p.avpaket');await q.waitForFunction(()=>document.getElementById('toast').textContent.includes('Themen'));
pruefe('Paket geladen',await q.textContent('#toast'),'7 Themen übernommen');pruefe('Themen nach Paket',await q.locator('[data-e]').count(),7);await q.click('#hm');await q.waitForSelector('.tile');pruefe('Logo aus Paket',await q.locator('.head .logo').count(),1);await q.click('.tile');await q.waitForSelector('.end',{timeout:30000});pruefe('Film aus Paket läuft bis zum Ende',true);await c2.close()}
await p.click('#hm');await p.waitForSelector('.tile');await shot('home');
await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForTimeout(500);srv.kill();await c.setOffline(true);await p.reload();await p.waitForSelector('.tile');pruefe('Start ohne Netz',true);
await p.click('.tile');let pic=false;for(let i=0;i<60&&!pic;i++){await p.waitForTimeout(150);pic=await p.locator('.stage.pic').count()>0}pruefe('Bild erscheint im Film',pic);if(pic)await shot('play');
await p.waitForSelector('.end',{timeout:30000});await shot('end');await p.click('#eb');await p.waitForSelector('.tile');
await p.click('#adm');await p.fill('#pn','9999');await p.click('button.p');await p.waitForTimeout(300);pruefe('Falsche PIN wird abgelehnt',await p.textContent('#toast'),'Die PIN stimmt nicht.');
await b.close()})().catch(e=>melde('Abbruch: '+e.message)).then(()=>{
console.log(fehler.length?`\nTest gescheitert, ${fehler.length} Fehler:\n- ${fehler.join('\n- ')}`:'\nAlle Prüfungen bestanden.');process.exit(fehler.length?1:0)});
