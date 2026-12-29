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
// Export: künstlicher Film (rot, ab 2,5 s grün mit Ton, Bild von 1 bis 2 s) muss Bild, Nachweis, Logo und Schlusshinweis enthalten
{const c3=await b.newContext({viewport:{width:1180,height:820}}),x=await c3.newPage(),err=[];x.on('pageerror',e=>err.push(e.message));x.on('console',m=>m.type()=='error'&&err.push(m.text()));
await x.goto('http://localhost:8123/');await x.waitForSelector('#adm');
const eid=await x.evaluate(async()=>{
  const c=document.createElement('canvas');c.width=640;c.height=360;const g=c.getContext('2d'),ac=new AudioContext(),o=ac.createOscillator(),v=ac.createGain(),d=ac.createMediaStreamDestination();v.gain.value=0;o.connect(v).connect(d);o.start();
  const r=new MediaRecorder(new MediaStream([...c.captureStream(30).getTracks(),...d.stream.getTracks()]),{mimeType:'video/webm;codecs=vp8,opus'}),ch=[];r.ondataavailable=e=>ch.push(e.data);
  r.start();const t0=ac.currentTime;v.gain.setValueAtTime(.8,t0+2.5);
  await new Promise(ok=>{(function f(){const t=ac.currentTime-t0;g.fillStyle=t>=2.5?'#00a000':'#d00000';g.fillRect(0,0,640,360);t<4?requestAnimationFrame(f):ok()})()});
  await wait(500);r.stop();await new Promise(ok=>r.onstop=ok);ac.close();
  await put('meta','settings',{logo:await readLogo(await(await fetch('icon-192.png')).blob())});const f=(await films())[1],b=await new Promise(ok=>{const c=document.createElement('canvas');c.width=c.height=400;const g=c.getContext('2d');g.fillStyle='#00f';g.fillRect(0,0,400,400);c.toBlob(ok)});
  await put('blobs','testbild',b);f.pics=[{id:'testbild',name:'Test',credit:'Grafik: Test, CC BY 3.0',start:1,end:2}];await save(f);await storeVideo(f.id,new Blob(ch,{type:'video/webm'}),4);edit(f.id);return f.id});
await x.waitForSelector('#ex');const before=await x.evaluate(async id=>(await get('blobs',id)).size,eid);await x.click('#ex');await x.waitForSelector('#sh',{timeout:40000});const nurFertig=!await x.isVisible('#we');await x.screenshot({path:S+'/export.png'});
const [d]=await Promise.all([x.waitForEvent('download'),x.click('#sh')]);await d.saveAs(S+'/export'+path.extname(d.suggestedFilename()));
const r=await x.evaluate(async([id,b64,type])=>{
  const scan=async blob=>{ // jedes Bild mit Zeitstempel lesen, dazu den Beginn des Tons
    const v=document.createElement('video'),c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true}),fr=[];c.width=1280;c.height=720;v.muted=true;v.src=URL.createObjectURL(blob);
    const px=(x,y,w=1,h=1)=>[...g.getImageData(x,y,w,h).data];
    await new Promise((ok,no)=>{v.onended=ok;v.onerror=()=>no(Error('Export nicht abspielbar'));const f=(_,m)=>{g.drawImage(v,0,0,1280,720);const k=px(51,640,300,60);let dark=0;for(let i=0;i<k.length;i+=4)if(k[i]+k[i+1]+k[i+2]<380)dark++;
      fr.push({t:m.mediaTime,mitte:px(460,330),rand:px(20,300),sprecher:px(1090,600),logo:px(1230,48),logoRand:px(1192,20),text:dark});v.requestVideoFrameCallback(f)};v.requestVideoFrameCallback(f);v.play()});
    const ac=new AudioContext(),a=await ac.decodeAudioData(await blob.arrayBuffer()),n=a.getChannelData(0).findIndex(x=>Math.abs(x)>.2);ac.close();return{fr,ton:n<0?null:n/a.sampleRate}};
  const is=(q,r,g,b)=>Math.abs(q[0]-r)+Math.abs(q[1]-g)+Math.abs(q[2]-b)<90,wechsel=x=>x.fr.find(f=>is(f.mitte,0,160,0))?.t,
    luecke=x=>{const i=x.fr.findIndex(f=>is(f.mitte,0,160,0));return x.fr[i].t-x.fr[i-1].t}; // so ungenau ist der Bildwechsel messbar, auf langsamen Rechnern mehr
  const src=await get('blobs',id),A=await scan(src),B=await scan(new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],{type}));
  const bild=B.fr.filter(f=>is(f.mitte,0,0,255)),film=B.fr.filter(f=>is(f.mitte,208,0,0)),ende=B.fr.filter(f=>is(f.rand,15,76,92)),end=B.fr.at(-1).t;
  return{'export Bild groß, Sprecher klein':bild.length>5&&bild.every(f=>is(f.rand,255,255,255))&&bild.slice(2,-2).every(f=>is(f.sprecher,208,0,0)),
    'export Bilddauer':Math.abs(bild.at(-1).t-bild[0].t-1)<.25,'export Bildnachweis':bild.slice(2,-2).every(f=>f.text>50),'export Logo':film.length>5&&film.slice(2,-2).every(f=>!is(f.logo,208,0,0)),
    'export Schlusshinweis':ende.length>5&&end-ende[0].t>6,'export Ton synchron':B.ton!==null&&Math.abs((B.ton-wechsel(B))-(A.ton-wechsel(A)))<.08+luecke(A)+luecke(B),'export Aufnahme unverändert':src.size>0,versatz:[A.ton-wechsel(A),B.ton-wechsel(B),luecke(A),luecke(B)],groesse:src.size}
},[eid,require('fs').readFileSync(await d.path()).toString('base64'),'video/'+path.extname(d.suggestedFilename()).slice(1)]);
r['export Aufnahme unverändert']=r.groesse===before;r['export Knöpfe']=nurFertig;for(const k in r)console.log(k,JSON.stringify(r[k]));
await c3.close();if(Object.values(r).includes(false)||err.length)throw Error('Export fehlerhaft '+err.join());}
const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#xp')]);await dl.saveAs(S+'/p.avpaket');
{const c2=await b.newContext(),q=await c2.newPage();q.on('pageerror',e=>console.log('PAGEERR2',e.message));await q.goto('http://localhost:8123/');await q.click('#adm');await q.fill('#pn','5678');await q.click('button.p');await q.setInputFiles('#ip',S+'/p.avpaket');await q.waitForFunction(()=>document.getElementById('toast').textContent.includes('Themen'));
console.log('import:',await q.textContent('#toast'),'| themen',await q.locator('[data-e]').count());await q.click('#hm');await q.waitForSelector('.tile');console.log('logo importiert',await q.locator('.head .logo').count());await q.click('.tile');await q.waitForSelector('.end',{timeout:30000});console.log('import spielt ab');await c2.close()}
await p.click('#hm');await p.waitForSelector('.tile');await shot('home');
await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForTimeout(500);srv.kill();await c.setOffline(true);await p.reload();await p.waitForSelector('.tile');console.log('offline ok');
await p.click('.tile');let pic=false;for(let i=0;i<60&&!pic;i++){await p.waitForTimeout(150);pic=await p.locator('.stage.pic').count()>0}console.log('bild erscheint',pic);if(pic)await shot('play');
await p.waitForSelector('.end',{timeout:30000});await shot('end');await p.click('#eb');await p.waitForSelector('.tile');
await p.click('#adm');await p.fill('#pn','9999');await p.click('button.p');await p.waitForTimeout(300);console.log('falsche PIN:',await p.textContent('#toast'));
await b.close()})().catch(e=>{console.log('FAIL',e.message);process.exit(1)}).finally(()=>srv.kill());
