'use strict';
/* ---------- Speicher (alles bleibt auf diesem Gerät) ---------- */
const dbReady = new Promise((ok, no) => {
  const r = indexedDB.open('aufklaerung', 1);
  r.onupgradeneeded = () => { for (const s of ['films', 'blobs', 'meta']) r.result.createObjectStore(s); };
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function tx(store, mode, fn) {
  const db = await dbReady;
  return new Promise((ok, no) => {
    const t = db.transaction(store, mode), q = fn(t.objectStore(store));
    t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error);
  });
}
const get = (s, k) => tx(s, 'readonly', o => o.get(k));
const all = s => tx(s, 'readonly', o => o.getAll());
const put = (s, k, v) => tx(s, 'readwrite', o => o.put(v, k));
const del = (s, k) => tx(s, 'readwrite', o => o.delete(k));

/* ---------- Hilfen ---------- */
const app = document.getElementById('app');
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const mmss = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const wait = ms => new Promise(r => setTimeout(r, ms));
let toastT; function toast(m) { $('toast').textContent = m; clearTimeout(toastT); toastT = setTimeout(() => $('toast').textContent = '', 4500); }
let cleanup = []; // wird beim Verlassen einer Ansicht ausgeführt
function show(html) { cleanup.forEach(f => f()); cleanup = []; app.innerHTML = html; scrollTo(0, 0); }
function show2(html) { app.innerHTML = html; scrollTo(0, 0); }
function url(blob) { const u = URL.createObjectURL(blob); cleanup.push(() => URL.revokeObjectURL(u)); return u; }
function on(id, ev, fn) {
  $(id).addEventListener(ev, async e => { try { await fn(e); } catch (err) {
    console.error(err);
    toast(err?.name === 'QuotaExceededError' ? 'Der Speicher des Geräts ist voll.' : 'Das hat nicht geklappt: ' + (err?.message || err));
  } });
}
// Löschen braucht zwei Tipps
function confirmTap(id, fn) {
  let armed = false;
  on(id, 'click', async () => { if (armed) return fn(); const b = $(id), t = b.textContent; armed = true; b.textContent = 'Wirklich löschen?'; setTimeout(() => { armed = false; if (b.isConnected) b.textContent = t; }, 3500); });
}
let lock; async function awake(yes) { try { if (yes) lock = await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch { } }
const hash = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('av:' + s)))].map(b => b.toString(16).padStart(2, '0')).join('');

const DEFAULTS = { practice: 'Aufklärungsvideos', areas: ['Erkrankung & Behandlung', 'Operationen'] };
const TOPICS = [['Hörgeräteversorgung', 0], ['Schlafapnoe (OSAS): Therapieoptionen', 0], ['Allergiebehandlung', 0], ['Adenotonsillotomie (ATO) bei Kindern', 1], ['Nasenscheidewandkorrektur', 1], ['Nasenmuschelverkleinerung', 1], ['Nasennebenhöhlenoperation', 1]];
const settings = async () => ({ ...DEFAULTS, ...(await get('meta', 'settings')) });
const logoImg = s => /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(s.logo || '') ? `<img class="logo" src="${s.logo}" alt="Praxislogo">` : '';
const films = async () => (await all('films')).sort((a, b) => a.order - b.order);
const newFilm = (title, area, order) => ({ id: uid(), title, area, order, visible: true, script: '', dur: 0, thumb: '', hasVideo: false, pics: [] });
const save = f => put('films', f.id, f);

/* ---------- Patientenansicht ---------- */
async function home() {
  const s = await settings(), list = (await films()).filter(f => f.visible && f.hasVideo);
  const areas = [...new Set([...s.areas, ...list.map(f => f.area)])];
  show(`<header class="head"><div class="brand">${logoImg(s)}<div><h1>${esc(s.practice)}</h1><p>Tippen Sie auf ein Thema, um das Video zu starten.</p></div></div><button id="adm">Praxis</button></header>
  <div class="body">${areas.map(a => { const l = list.filter(f => f.area === a); return l.length ? `<h2>${esc(a)}</h2><div class="tiles">${l.map(f => `<button class="tile" data-id="${f.id}"><div class="th" ${f.thumb ? `style="background-image:url(${f.thumb})"` : ''}></div><b>${esc(f.title)}</b><span>${mmss(f.dur)} Minuten</span></button>`).join('')}</div>` : ''; }).join('') || '<h2>Noch keine Filme vorhanden</h2><p>Über „Praxis“ oben rechts können Filme aufgenommen oder eingefügt werden.</p>'}</div>`);
  on('adm', 'click', pin);
  app.querySelectorAll('.tile').forEach(b => b.onclick = () => play(b.dataset.id, home));
}

async function play(id, back) {
  const f = await get('films', id), blob = await get('blobs', id), s = await settings();
  if (!blob) return toast('Der Film wurde nicht gefunden.');
  const pics = [];
  for (const p of f.pics) { const b = await get('blobs', p.id); if (b && p.end > p.start) pics.push({ ...p, blob: b }); }
  show(`<div class="stage" id="st"><video id="v" playsinline></video><figure><img id="pi" alt=""><figcaption id="pc"></figcaption></figure>${logoImg(s)}
  <div class="bar top"><button id="bk">Zurück zum Menü</button></div>
  <div class="bar"><button id="pp" class="p">Pause</button><input id="sk" type="range" min="0" max="${f.dur || 1}" step="0.1" value="0" aria-label="Position"><span id="tm"></span></div></div>`);
  const v = $('v'), urls = new Map(pics.map(p => [p.id, url(p.blob)])); let cur = null;
  v.src = url(blob); awake(true); cleanup.push(() => { v.pause(); v.removeAttribute('src'); awake(false); });
  const toggle = () => v.paused ? v.play() : v.pause();
  on('bk', 'click', back); on('pp', 'click', toggle); v.onclick = toggle;
  v.onplay = () => $('pp').textContent = 'Pause'; v.onpause = () => $('pp').textContent = 'Weiter';
  on('sk', 'input', e => { v.currentTime = +e.target.value; });
  v.ontimeupdate = () => {
    const t = v.currentTime, p = pics.find(p => t >= p.start && t < p.end) || null;
    $('sk').value = t; $('tm').textContent = mmss(t) + ' / ' + mmss(f.dur);
    if (p !== cur) { cur = p; $('st').classList.toggle('pic', !!p); if (p) { $('pi').src = urls.get(p.id); $('pc').textContent = p.credit || ''; } }
  };
  v.onerror = () => toast('Dieses Videoformat kann das Gerät nicht abspielen. Bitte MP4 verwenden.');
  v.onended = () => {
    const d = document.createElement('div'); d.className = 'end';
    d.innerHTML = '<h1>Haben Sie noch Fragen?</h1><p>Dieses Video ersetzt nicht das persönliche Gespräch.<br>Besprechen Sie Ihre Fragen gleich mit Ihrer Ärztin oder Ihrem Arzt.</p><button id="eb">Zurück zum Menü</button>';
    $('st').append(d); on('eb', 'click', back);
    const t = setTimeout(back, 12000); cleanup.push(() => clearTimeout(t));
  };
  v.play().catch(() => { });
}

/* ---------- PIN ---------- */
async function pin() {
  const h = await get('meta', 'pin');
  show(`<form class="pin" id="fm"><h1>${h ? 'PIN eingeben' : 'PIN festlegen'}</h1><p>${h ? 'Dieser Bereich ist für das Praxisteam.' : 'Mindestens 4 Ziffern. Bitte notieren: Eine vergessene PIN lässt sich nicht zurücksetzen.'}</p>
  <input id="pn" type="password" inputmode="numeric" autocomplete="off" aria-label="PIN"><p class="row"><button class="p">Weiter</button><button type="button" id="ca">Abbrechen</button></p></form>`);
  $('pn').focus(); on('ca', 'click', home);
  on('fm', 'submit', async e => {
    e.preventDefault(); const p = $('pn').value;
    if (!h) { if (!/^\d{4,}$/.test(p)) return toast('Bitte mindestens 4 Ziffern eingeben.'); await put('meta', 'pin', await hash(p)); return admin(); }
    if (await hash(p) === h) return admin();
    $('pn').value = ''; toast('Die PIN stimmt nicht.');
  });
}

/* ---------- Praxisbereich ---------- */
async function admin() {
  const s = await settings(), l = await films(), recs = await openRecs();
  show(`<header class="head"><h1>Praxisbereich</h1><button id="hm">Zur Patientenansicht</button></header><div class="body">
  ${recs.length ? '<h2>Nicht übernommene Aufnahmen</h2><p class="hint">Diese Aufnahmen wurden unterbrochen, bevor sie übernommen wurden.</p>' : ''}${recs.map((r, i) => `<div class="item"><div><b>${esc(r.title)}</b><br><small>${esc(new Date(r.at).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }))} Uhr · ${mmss(r.dur)} Min.</small></div>
  <div class="row"><button class="p" id="rs${i}">Wiederherstellen</button><button class="x" id="rx${i}">Verwerfen</button></div></div>`).join('')}
  <h2>Filme</h2>${l.map(f => `<div class="item"><div><b>${esc(f.title)}</b><br><small>${esc(f.area)} · ${f.hasVideo ? mmss(f.dur) + ' Min.' : 'noch kein Film'}${f.script ? ' · Skript vorhanden' : ''}</small></div>
  <label style="margin:0"><input type="checkbox" data-v="${f.id}" ${f.visible ? 'checked' : ''}> sichtbar</label>
  <div class="row"><button data-up="${f.id}" aria-label="Nach oben">↑</button><button data-e="${f.id}">Bearbeiten</button><button class="rec" data-r="${f.id}">Aufnehmen</button></div></div>`).join('')}
  <p><button class="p" id="nw">Neues Thema</button></p>
  <h2>Auf andere Geräte übertragen</h2><p class="hint">Das Paket enthält alle Filme, Skripte und Bilder. Per AirDrop oder Quick Share senden, auf dem anderen Gerät in „Dateien“ sichern und dort hier laden. Es dient auch als Sicherungskopie.</p>
  <div class="row"><button id="xp">Paket mit allen Filmen erstellen</button><label class="btn" style="margin:0">Paket laden<input type="file" id="ip"></label></div>
  <h2>Praxis</h2><label for="pr">Name auf der Startseite</label><input id="pr" value="${esc(s.practice)}">
  <label for="ar">Bereiche (einer pro Zeile)</label><textarea id="ar" style="min-height:90px">${esc(s.areas.join('\n'))}</textarea>
  <label>Praxislogo</label><p class="hint">Erscheint auf der Startseite und während jedes Films oben rechts. Am besten als PNG.</p>
  <div class="row">${logoImg(s)}<label class="btn" style="margin:0">Logo auswählen<input type="file" id="lg" accept="image/*"></label>${s.logo ? '<button class="x" id="lx">Logo entfernen</button>' : ''}</div>
  <p><button class="p" id="sv">Speichern</button></p><p class="hint" id="sp"></p></div>`);
  on('hm', 'click', home);
  recs.forEach((r, i) => { on('rs' + i, 'click', () => restoreRec(r)); confirmTap('rx' + i, async () => { await dropRec(r.key); await admin(); }); });
  on('nw', 'click', async () => { const f = newFilm('Neues Thema', s.areas[0], (l.at(-1)?.order ?? 0) + 1); await save(f); edit(f.id); });
  on('sv', 'click', async () => { await put('meta', 'settings', { ...await settings(), practice: $('pr').value.trim() || DEFAULTS.practice, areas: $('ar').value.split('\n').map(x => x.trim()).filter(Boolean) }); toast('Gespeichert'); });
  on('lg', 'change', async e => { const x = e.target.files[0]; if (!x) return; await put('meta', 'settings', { ...await settings(), logo: await readLogo(x) }); await admin(); toast('Logo gespeichert'); });
  if (s.logo) on('lx', 'click', async () => { await put('meta', 'settings', { ...await settings(), logo: '' }); admin(); });
  packButton('xp', () => makePack(l.map(f => f.id), true), 'Aufklaerungsvideos.avpaket');
  on('ip', 'change', async e => { const x = e.target.files[0]; if (!x) return; toast('Paket wird geladen …'); const n = await loadPack(x); await admin(); toast(n + ' Themen übernommen'); });
  app.querySelectorAll('[data-v]').forEach(c => c.onchange = async () => { const f = await get('films', c.dataset.v); f.visible = c.checked; await save(f); });
  app.querySelectorAll('[data-e]').forEach(b => b.onclick = () => edit(b.dataset.e));
  app.querySelectorAll('[data-r]').forEach(b => b.onclick = () => prepare(b.dataset.r));
  app.querySelectorAll('[data-up]').forEach(b => b.onclick = async () => { const i = l.findIndex(f => f.id === b.dataset.up); if (i < 1) return; [l[i], l[i - 1]] = [l[i - 1], l[i]]; await Promise.all(l.map((f, n) => save({ ...f, order: n }))); admin(); });
  const e = await navigator.storage?.estimate?.(); if (e && $('sp')) $('sp').textContent = `Belegter Speicher: ${(e.usage / 1e9).toFixed(2)} GB, verfügbar etwa ${((e.quota - e.usage) / 1e9).toFixed(0)} GB`;
}

// Logo auf höchstens 800 × 400 Pixel verkleinern und als PNG ablegen
async function readLogo(file) {
  const i = new Image(), u = URL.createObjectURL(file);
  try {
    await new Promise((ok, no) => { i.onload = ok; i.onerror = () => no(Error('Dieses Bildformat ist nicht lesbar. Bitte PNG oder JPG verwenden.')); i.src = u; });
    const w = i.naturalWidth || 800, h = i.naturalHeight || 400, k = Math.min(800 / w, 400 / h, 1), c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  } finally { URL.revokeObjectURL(u); }
}

/* Skriptdatei lesen: Text oder Word (.docx) */
async function readScript(file) {
  if (!/\.docx$/i.test(file.name)) { if (/\.(doc|pdf|pages|rtf|odt)$/i.test(file.name)) throw Error('Bitte als Word-Datei (.docx) oder Text (.txt) speichern.'); return (await file.text()).trim(); }
  const buf = await file.arrayBuffer(), d = new DataView(buf), dec = new TextDecoder();
  let e = buf.byteLength - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw Error('Die Word-Datei ist nicht lesbar.');
  let p = d.getUint32(e + 16, true);
  for (let n = d.getUint16(e + 10, true); n--;) {
    const nl = d.getUint16(p + 28, true), name = dec.decode(new Uint8Array(buf, p + 46, nl));
    if (name === 'word/document.xml') {
      const o = d.getUint32(p + 42, true), start = o + 30 + d.getUint16(o + 26, true) + d.getUint16(o + 28, true);
      let b = new Blob([new Uint8Array(buf, start, d.getUint32(p + 20, true))]);
      if (d.getUint16(p + 10, true) === 8) b = await new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
      const x = new DOMParser().parseFromString(await b.text(), 'application/xml'), W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
      return [...x.getElementsByTagNameNS(W, 'p')].map(q => [...q.getElementsByTagNameNS(W, '*')].map(r => r.localName === 't' ? r.textContent : r.localName === 'br' ? '\n' : '').join('')).join('\n').trim();
    }
    p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  throw Error('Die Word-Datei enthält keinen Text.');
}

/* Dauer und Vorschaubild ermitteln */
async function inspect(blob, dur) {
  const v = document.createElement('video'), u = URL.createObjectURL(blob); v.muted = true; v.playsInline = true; v.preload = 'auto';
  try {
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(Error('Dieses Videoformat kann das Gerät nicht abspielen. Bitte MP4 verwenden.')); setTimeout(() => no(Error('Der Film lässt sich nicht laden.')), 20000); v.src = u; v.load(); });
    if (!dur) dur = isFinite(v.duration) ? v.duration : 0;
    await Promise.race([new Promise(r => { v.onseeked = r; v.currentTime = Math.min(2, dur / 2 || 0.1); }), wait(4000)]);
    const c = document.createElement('canvas'); c.width = 480; c.height = 270;
    const k = Math.max(480 / v.videoWidth, 270 / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k;
    c.getContext('2d').drawImage(v, (480 - w) / 2, (270 - h) / 2, w, h);
    return { dur, thumb: c.toDataURL('image/jpeg', .75) };
  } finally { v.removeAttribute('src'); URL.revokeObjectURL(u); }
}
async function storeVideo(id, blob, dur, cues) {
  const f = await get('films', id), info = await inspect(blob, dur);
  await put('blobs', id, blob);
  Object.assign(f, info, { hasVideo: true });
  for (const [n, t] of cues || []) if (f.pics[n - 1]) Object.assign(f.pics[n - 1], t);
  await save(f); navigator.storage?.persist?.();
}

async function edit(id) {
  const f = await get('films', id), s = await settings();
  let lib = []; try { lib = await (await fetch('bilder/liste.json')).json(); } catch { }
  const thumbs = await Promise.all(f.pics.map(p => get('blobs', p.id)));
  const areas = [...new Set([...s.areas, f.area])];
  show(''); // alte Bildadressen freigeben, bevor neue entstehen
  show2(`<header class="head"><h1>${esc(f.title)}</h1><button id="bk">Fertig</button></header><div class="body">
  <label for="ti">Titel</label><input id="ti" value="${esc(f.title)}"><label for="ae">Bereich</label><select id="ae">${areas.map(a => `<option ${a === f.area ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select>
  <h2>Film</h2><p>${f.hasVideo ? `Vorhanden, ${mmss(f.dur)} Minuten.` : 'Noch kein Film.'}</p><div class="row"><button class="rec" id="rc">${f.hasVideo ? 'Neu aufnehmen' : 'Film aufnehmen'}</button><label class="btn" style="margin:0">Videodatei einfügen<input type="file" id="vf" accept="video/*"></label>${f.hasVideo ? '<button id="pl">Ansehen</button><button id="ex">Film als Video sichern</button><button id="xo">Als Paket weitergeben</button>' : ''}</div>
  <h2>Skript</h2><p class="hint">Einfügen, tippen oder eine Datei laden (Word .docx oder .txt). Mit <b>[Bild 1]</b> im Text erscheint beim Aufnehmen das erste Bild automatisch an dieser Stelle.</p>
  <p><label class="btn" style="margin:0">Skriptdatei laden<input type="file" id="sf" accept=".docx,.txt,.md,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document"></label></p>
  <textarea id="sc" aria-label="Skript">${esc(f.script)}</textarea><p class="hint" id="wl"></p>
  <h2>Bilder</h2><p class="hint">Beginn und Ende in Sekunden. Solange ein Bild zu sehen ist, wird der Sprecher klein in der Ecke gezeigt.</p>
  <div class="pics">${f.pics.map((p, i) => `<div class="item"><img src="${thumbs[i] ? url(thumbs[i]) : ''}" alt=""><div><b>Bild ${i + 1}</b> ${esc(p.name)}<br><small>${esc(p.credit)}</small></div><div class="row">von <input type="number" min="0" data-s="${i}" value="${Math.round(p.start)}" aria-label="Beginn"> bis <input type="number" min="0" data-n="${i}" value="${Math.round(p.end)}" aria-label="Ende"><button class="x" data-d="${i}">Entfernen</button></div></div>`).join('')}</div>
  <div class="row" style="margin-top:14px"><label class="btn" style="margin:0">Eigenes Bild einfügen<input type="file" id="pf" accept="image/*"></label>${lib.length ? '<button id="lb">Aus Bildersammlung wählen</button>' : ''}</div>
  <div class="tiles" id="ll" style="margin-top:16px" hidden>${lib.map((b, i) => `<button class="tile" data-l="${i}"><img src="bilder/${esc(b.datei)}" alt="" loading="lazy" style="width:100%;height:180px;object-fit:contain;background:#fff;border:1px solid var(--line)"><b style="font-size:18px">${esc(b.name)}</b><span style="font-size:14px">${esc(b.nachweis)}</span></button>`).join('')}</div>
  <h2>Thema löschen</h2><button class="x" id="rm">Thema mit Film löschen</button></div>`);
  const words = () => { const n = $('sc').value.replace(/\[Bild \d+\]/gi, '').split(/\s+/).filter(Boolean).length; $('wl').textContent = n ? `${n} Wörter, gesprochen etwa ${mmss(n / 130 * 60)} Minuten` : ''; }; words();
  const keep = async () => {
    f.title = $('ti').value.trim() || f.title; f.area = $('ae').value; f.script = $('sc').value;
    app.querySelectorAll('[data-s]').forEach(e => f.pics[e.dataset.s].start = +e.value); app.querySelectorAll('[data-n]').forEach(e => f.pics[e.dataset.n].end = +e.value);
    await save(f);
  };
  for (const e of app.querySelectorAll('input:not([type=file]),select,textarea')) e.addEventListener('change', keep);
  let t; on('sc', 'input', () => { words(); clearTimeout(t); t = setTimeout(keep, 800); }); cleanup.push(() => clearTimeout(t));
  const addPic = async (blob, name, credit) => { await keep(); const p = { id: uid(), name, credit, start: 0, end: 0 }; await put('blobs', p.id, blob); f.pics.push(p); await save(f); edit(id); };
  on('bk', 'click', async () => { await keep(); admin(); });
  on('rc', 'click', async () => { await keep(); prepare(id); });
  on('vf', 'change', async e => { const x = e.target.files[0]; if (!x) return; await keep(); toast('Film wird gespeichert …'); await storeVideo(id, x); toast('Film gespeichert'); edit(id); });
  on('sf', 'change', async e => { const x = e.target.files[0]; e.target.disabled = false; if (!x) return; $('sc').value = await readScript(x); words(); await keep(); toast('Skript übernommen'); });
  on('pf', 'change', e => { const x = e.target.files[0]; if (x) return addPic(x, x.name, ''); });
  if (lib.length) on('lb', 'click', () => { $('ll').hidden = !$('ll').hidden; });
  app.querySelectorAll('[data-l]').forEach(b => b.onclick = async () => { const x = lib[b.dataset.l]; await addPic(await (await fetch('bilder/' + x.datei)).blob(), x.name, x.nachweis); });
  app.querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { await keep(); const [p] = f.pics.splice(b.dataset.d, 1); await del('blobs', p.id); await save(f); edit(id); });
  if (f.hasVideo) {
    on('pl', 'click', async () => { await keep(); play(id, () => edit(id)); });
    const blob = await get('blobs', id); // vorab laden, damit Teilen direkt auf den Tipp folgt
    const t = blob.type || 'video/mp4', nm = f.title.replace(/[^\wäöüÄÖÜß -]/g, '');
    on('ex', 'click', () => shareFile(blob, nm + (t.includes('webm') ? '.webm' : t.includes('quicktime') ? '.mov' : '.mp4')));
    packButton('xo', () => makePack([id], false), nm + '.avpaket');
  }
  confirmTap('rm', async () => { for (const p of f.pics) await del('blobs', p.id); await del('blobs', id); await del('films', id); admin(); });
}

/* ---------- Übertragung auf andere Geräte ----------
   Paket = "AVP1" + Länge des Inhaltsverzeichnisses (4 Byte) + Verzeichnis (JSON) + alle Filme und Bilder hintereinander */
async function makePack(ids, withSettings) {
  const list = [], parts = [], files = [];
  for (const id of ids) {
    const f = await get('films', id); list.push(f);
    for (const k of [...(f.hasVideo ? [id] : []), ...f.pics.map(p => p.id)]) { const b = await get('blobs', k); if (b) { files.push({ k, size: b.size, type: b.type }); parts.push(b); } }
  }
  const head = new TextEncoder().encode(JSON.stringify({ films: list, files, settings: withSettings ? await settings() : null }));
  const len = new DataView(new ArrayBuffer(4)); len.setUint32(0, head.length);
  return new Blob(['AVP1', len.buffer, head, ...parts], { type: 'application/octet-stream' });
}
async function loadPack(file) {
  if (await file.slice(0, 4).text() !== 'AVP1') throw Error('Das ist kein Filmpaket dieser App.');
  const n = new DataView(await file.slice(4, 8).arrayBuffer()).getUint32(0), h = JSON.parse(await file.slice(8, 8 + n).text());
  if (8 + n + h.files.reduce((a, x) => a + x.size, 0) !== file.size) throw Error('Das Paket ist unvollständig. Bitte noch einmal übertragen.');
  let pos = 8 + n;
  for (const x of h.files) { await put('blobs', x.k, new Blob([await file.slice(pos, pos + x.size).arrayBuffer()], { type: x.type })); pos += x.size; }
  const mine = await films();
  for (const f of h.films) {
    if (!/^[a-z0-9]+$/.test(f.id) || !/^(data:image\/jpeg;base64,[A-Za-z0-9+/=]*)?$/.test(f.thumb)) throw Error('Das Paket ist beschädigt.');
    // ein gleichnamiges, noch leeres Thema wird ersetzt
    for (const m of mine) if (m.id !== f.id && m.title === f.title && !m.hasVideo && !m.script && !m.pics.length) await del('films', m.id);
    await save(f);
  }
  if (h.settings) await put('meta', 'settings', h.settings);
  navigator.storage?.persist?.(); return h.films.length;
}
async function shareFile(blob, name) {
  const file = new File([blob], name, { type: blob.type.split(';')[0] });
  if (navigator.canShare?.({ files: [file] })) { try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; if (e.name !== 'NotAllowedError' && e.name !== 'DataError') throw e; } }
  const a = document.createElement('a'); a.href = url(file); a.download = name; a.click();
}
// Erst zusammenstellen, dann teilen: Das iPad erlaubt Teilen nur direkt nach einem Tipp.
function packButton(id, make, name) {
  let pack; on(id, 'click', async () => {
    const b = $(id); if (pack) return shareFile(pack, name);
    b.disabled = true; b.textContent = 'Paket wird erstellt …';
    try { pack = await make(); b.textContent = 'Paket jetzt senden oder sichern'; } finally { b.disabled = false; }
  });
}

/* ---------- Aufnahme ---------- */
// Laufende Aufnahmen liegen in Teilen im Speicher "blobs" unter "rec/<Aufnahme>/<Nummer>",
// jeder Teil mit Film, Dauer und Bildzeiten bis dahin. So übersteht eine Aufnahme Neuladen und Absturz.
const recRange = k => IDBKeyRange.bound(`rec/${k}`, `rec/${k}\uffff`);
let saving = Promise.resolve(); // Teile werden streng nacheinander gesichert
const dropRec = async key => { await saving; await tx('blobs', 'readwrite', o => o.delete(recRange(key + '/'))); };
async function openRecs() {
  const last = new Map();
  for (const k of await tx('blobs', 'readonly', o => o.getAllKeys(recRange('')))) last.set(k.split('/')[1], k);
  const recs = await Promise.all([...last].map(async ([key, k]) => ({ ...(await get('blobs', k)), key, first: k.endsWith('/000000') })));
  return recs.filter(r => !r.first || r.blob.size > 5000); // nur der Dateikopf, noch kein Bild
}
async function restoreRec(r) {
  const parts = (await tx('blobs', 'readonly', o => o.getAll(recRange(r.key + '/')))).map(p => p.blob);
  let id = r.film;
  if (!(await get('films', id))) { // Thema inzwischen gelöscht
    const f = newFilm(r.title, (await settings()).areas[0] || DEFAULTS.areas[0], ((await films()).at(-1)?.order ?? 0) + 1); await save(f); id = f.id;
  }
  review(id, new Blob(parts, { type: parts[0].type.split(';')[0] }), r.dur, r.cues, r.key);
}

function prepare(id) {
  show(`<header class="head"><h1>Vor der Aufnahme</h1><button id="bk">Zurück</button></header><div class="body">
  <div class="tip"><h3>Ton</h3><ul><li>Am besten ein Ansteckmikrofon verwenden. Es sitzt nah am Mund und nimmt kaum Raumhall auf.</li><li>Ein Konferenzmikrofon reicht, wenn es direkt vor Ihnen steht. Vorher eine kurze Probe aufnehmen.</li><li>Fenster und Tür schließen, Telefon und Benachrichtigungen stumm schalten.</li></ul></div>
  <div class="tip"><h3>Licht</h3><ul><li>Frontal zum Fenster sitzen. Tageslicht ist weich.</li><li>Alternativ ein bis zwei LED-Softboxen oder ein Ringlicht, leicht seitlich vor Ihnen und etwas über Augenhöhe.</li><li>Kein Licht von hinten und kein direktes Deckenlicht.</li></ul></div>
  <div class="tip"><h3>Bild</h3><ul><li>Gerät im Querformat auf ein Stativ stellen, Kamera auf Augenhöhe.</li><li>Aufrecht sitzen, auf einem Stuhl, der nicht dreht oder wippt.</li><li>Ausschnitt ab Brustmitte oder Taille. Ein aufgeräumtes Stück Schreibtisch und die Hände dürfen zu sehen sein.</li><li>Etwa eine Armlänge bis 1,5 Meter Abstand, ruhiger Hintergrund.</li><li>Keine Patientendaten, Bildschirme oder Akten im Bild.</li></ul></div>
  <button class="rec" id="go">Kamera öffnen</button></div>`);
  on('bk', 'click', () => edit(id)); on('go', 'click', () => record(id));
}

async function record(id) {
  const f = await get('films', id), pref = { speed: 45, size: 38, ...(await get('meta', 'prompter')) };
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('Dieser Browser kann nicht aufnehmen. Bitte die App über https öffnen.');
  const script = esc(f.script || 'Noch kein Skript vorhanden.').replace(/\[Bild (\d+)\]/gi, '<mark data-c="$1">Bild $1</mark>');
  show(`<div class="stage recd"><video id="cam" autoplay muted playsinline></video><div class="prompt"><div id="tx" style="font-size:${pref.size}px">${script}</div></div><div class="count" id="ct"></div>
  <div class="bar ctl"><button id="bk">Abbrechen</button><button class="rec" id="go" disabled>Aufnahme starten</button><button id="pa" hidden>Pause</button><b id="tm">0:00</b>
  <label>Tempo<input type="range" id="sp" min="10" max="140" value="${pref.speed}"></label><label>Schrift<input type="range" id="sz" min="22" max="72" value="${pref.size}"></label>
  <label>Mikrofon<select id="mi"></select></label><label>Tonpegel<div id="lvl"><i id="lv"></i></div></label></div></div>`);
  let stream, rec, ac, alive = true, state = 'idle', y = 72, elapsed = 0, last = 0, chunks = [], discard = false, hint = ''; const cues = new Map(), key = uid();
  const tx = $('tx'), stopAll = () => { alive = false; discard = true; if (rec && rec.state !== 'inactive') rec.stop(); stream?.getTracks().forEach(t => t.stop()); ac?.close().catch(() => { }); awake(false); };
  cleanup.push(stopAll);
  async function open(mic) {
    stream?.getTracks().forEach(t => t.stop());
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } }, audio: mic ? { deviceId: { exact: mic } } : true });
    if (!alive) return s.getTracks().forEach(t => t.stop());
    stream = s; $('cam').srcObject = s;
    for (const t of s.getTracks()) t.onended = () => { if (alive && stream === s) lost(); };
    ac ||= new (window.AudioContext || webkitAudioContext)(); ac.resume(); const an = ac.createAnalyser(); an.fftSize = 1024; ac.createMediaStreamSource(s).connect(an); analyser = an;
    const now = s.getAudioTracks()[0]?.getSettings().deviceId, ds = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput');
    if (!alive) return;
    $('mi').innerHTML = ds.map((d, i) => `<option value="${esc(d.deviceId)}" ${d.deviceId === now ? 'selected' : ''}>${esc(d.label || 'Mikrofon ' + (i + 1))}</option>`).join(''); $('go').disabled = false;
  }
  // Kamera oder Mikrofon ist weg, etwa durch einen Anruf
  function lost() {
    if (state === 'done') return;
    if (state === 'idle' || state === 'count') { prepare(id); return toast('Kamera oder Mikrofon wurde unterbrochen. Bitte die Kamera neu öffnen.'); }
    finish(LOST);
  }
  const LOST = 'Kamera oder Mikrofon wurde unterbrochen, zum Beispiel durch einen Anruf. Die Aufnahme bis dahin ist erhalten. Bitte das Ende prüfen.';
  function finish(why = '') { hint ||= why; $('go').disabled = $('pa').disabled = true; state = 'done'; if (rec.state !== 'inactive') rec.stop(); }
  // Fehler beim Sichern stoppen nur die Sicherung, die Aufnahme läuft im Arbeitsspeicher weiter
  let safe = true, no = 0;
  function secure(data) {
    const part = { film: id, title: f.title, at: Date.now(), dur: elapsed, cues: [...cues].map(([n, c]) => [n, { ...c }]) }, k = `rec/${key}/${String(no++).padStart(6, '0')}`;
    saving = saving.then(async () => {
      if (!safe || discard) return;
      await put('blobs', k, { ...part, blob: new Blob([await data.arrayBuffer()], { type: data.type || rec.mimeType }) });
    }).catch(e => { console.error(e); if (safe && alive) toast('Die Aufnahme läuft weiter, wird aber nicht mehr zwischengespeichert. Bitte Speicherplatz prüfen.'); safe = false; });
  }
  let analyser; const buf = new Float32Array(1024), place = () => { tx.style.transform = `translateY(${y}px)`; }; place();
  function frame(now) {
    if (!alive) return; const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
    if (analyser) { analyser.getFloatTimeDomainData(buf); $('lv').style.width = Math.min(100, Math.max(...buf.map(Math.abs)) * 130) + '%'; }
    if (state === 'rec') {
      elapsed += dt; if (y > -tx.offsetHeight + 72) y -= +$('sp').value * dt; place(); $('tm').textContent = mmss(elapsed);
      for (const m of tx.querySelectorAll('mark:not([data-ok])')) if (m.offsetTop + y <= 82) { m.dataset.ok = 1; for (const c of cues.values()) c.end = Math.min(c.end, elapsed); cues.set(+m.dataset.c, { start: elapsed, end: elapsed + 10 }); }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  on('bk', 'click', async () => { stopAll(); await dropRec(key); prepare(id); });
  on('sz', 'input', e => { tx.style.fontSize = e.target.value + 'px'; });
  for (const k of ['sp', 'sz']) on(k, 'change', () => put('meta', 'prompter', { speed: +$('sp').value, size: +$('sz').value }));
  on('mi', 'change', e => open(e.target.value));
  on('pa', 'click', () => { if (state === 'rec') { rec.pause(); state = 'pause'; $('pa').textContent = 'Weiter'; } else { rec.resume(); state = 'rec'; $('pa').textContent = 'Pause'; } });
  on('go', 'click', async () => {
    if (state !== 'idle') return finish();
    state = 'count'; app.firstElementChild.classList.add('live'); $('go').disabled = $('mi').disabled = true; awake(true);
    for (const n of [3, 2, 1]) { $('ct').textContent = n; await wait(1000); if (!alive) return; }
    $('ct').textContent = '';
    const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
    // Chrome gibt MP4-Daten nur an Schlüsselbildern heraus, ohne Vorgabe etwa alle 5 Sekunden
    rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5e6, audioBitsPerSecond: 128000, videoKeyFrameIntervalDuration: 2000 });
    rec.ondataavailable = e => { if (e.data.size && !discard) { chunks.push(e.data); secure(e.data); } };
    rec.onstop = () => { if (discard) return; if (state !== 'done') hint ||= LOST; review(id, new Blob(chunks, { type: (rec.mimeType || type).split(';')[0] }), elapsed, cues, key, hint); };
    rec.onerror = () => { hint ||= 'Die Aufnahme wurde unterbrochen. Bitte das Ende prüfen.'; };
    rec.start(2000); state = 'rec'; $('go').disabled = false; $('go').textContent = 'Aufnahme beenden'; $('pa').hidden = false;
  });
  try { await open(); } catch (e) { if (alive) toast(e.name === 'NotAllowedError' ? 'Bitte den Zugriff auf Kamera und Mikrofon erlauben.' : 'Kamera oder Mikrofon nicht gefunden.'); }
}

function review(id, blob, dur, cues, key, hint) {
  show(`<div class="stage"><video id="v" playsinline controls style="height:calc(100% - 90px)"></video>${hint ? `<div class="bar top warn" role="alert">${esc(hint)}</div>` : ''}<div class="bar"><button class="p" id="ok">Film übernehmen</button><button id="ag">Verwerfen und neu aufnehmen</button><span>${mmss(dur)} Minuten</span></div></div>`);
  $('v').src = url(blob);
  on('ok', 'click', async () => { $('ok').disabled = true; try { await storeVideo(id, blob, dur, cues); } catch (e) { $('ok').disabled = false; throw e; } await dropRec(key); toast('Film gespeichert'); edit(id); });
  on('ag', 'click', async () => { await dropRec(key); record(id); });
}

/* ---------- Start ---------- */
(async () => {
  if (!(await get('meta', 'init'))) { for (const [i, [t, a]] of TOPICS.entries()) await save(newFilm(t, DEFAULTS.areas[a], i)); await put('meta', 'init', true); }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
  home();
})().catch(e => { app.textContent = 'Die App kann auf diesem Gerät nichts speichern (' + e.message + '). Bitte nicht im privaten Modus öffnen.'; });
