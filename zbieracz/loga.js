// Zbiera logotypy firm z ich własnych stron (ikony, które firma sama wskazuje przeglądarkom) i zapisuje do folderu loga jako PNG 128x128.
// Te same zasady co zbieracz: robots.txt, przedstawia się, odmowa = pominięcie (na stronie zostają wtedy inicjały).
const fs = require('fs'), path = require('path');
let pw; try { pw = require('playwright-core'); } catch { pw = require('playwright'); }
const ROOT = path.join(__dirname, '..'), KAT = path.join(ROOT, 'loga'), SPIS = path.join(KAT, 'spis.json'), UA = 'CTEC-jobs/1.0 (+https://www.ct-ec.eu/jobs/)', DZIS = new Date().toISOString().slice(0, 10), KONIEC = Date.now() + (+process.env.MIN || 14) * 60e3;
const norma = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); // tak samo jak w oferty.php
const POMIN = /^(angelius|neurologiczny nzoz|linden|uniwersytecki szpital kliniczny$|leo pharma|instytut matki i dziecka|cwbk pomorski|cwbk szczecin|cwbk poznań)/; // znaleziona ikona nie jest logotypem
const TYLKO_NAGLOWEK = /^(precision for medicine|biostat|grafton)$/; // ikona tych stron nie jest logotypem, bierzemy logo z nagłówka
const wiek = d => (Date.parse(DZIS) - Date.parse(d)) / 864e5;
const get = (u, ms = 15e3) => fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(ms) });
const OBCE = /myworkdayjobs\.com|smartrecruiters\.com|greenhouse\.io|lever\.co|ashbyhq\.com|teamtailor\.com|icims\.com|traffit|pracujunas|psbk\.abm|elevato|eightfold/; // to logo systemu, nie firmy
async function wolno(u) { try { const r = await get(new URL('/robots.txt', u), 8e3); if (!r.ok) return r.status < 500; const t = await r.text(); if (/<html/i.test(t.slice(0, 400))) return true;
  let dla = false, reg = false, zak = false; for (const l of t.split(/\r?\n/)) { const m = l.replace(/#.*/, '').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/); if (!m) continue; const k = m[1].toLowerCase(); if (k === 'user-agent') { if (reg) { dla = false; reg = false; } if (m[2] === '*' || /^ctec/i.test(m[2])) dla = true; } else { reg = true; if (dla && k === 'disallow' && m[2] === '/') zak = true; } } return !zak; } catch { return true; } }
async function ikony(u) {
  const r = await get(u); if (!r.ok) throw Error('HTTP ' + r.status); const h = (await r.text()).slice(0, 600000), K = [], abs = x => { try { return new URL(x.replace(/&amp;/g, '&'), r.url).href; } catch { return ''; } };
  for (const m of h.matchAll(/<link\b[^>]*>/gi)) { const a = n => (m[0].match(new RegExp(n + '\\s*=\\s*("([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i')) || []).slice(2).find(Boolean) || '', rel = a('rel').toLowerCase(), href = abs(a('href')); if (!href || !/icon/.test(rel) || /mask-icon/.test(rel)) continue;
    const w = parseInt(a('sizes')) || (/apple/.test(rel) ? 180 : /\.svg/i.test(href) ? 170 : 32); K.push([href, w + (/apple/.test(rel) ? 20 : 0)]); }
  K.push([abs('/apple-touch-icon.png'), 60], [abs('/favicon.ico'), 20]);
  let n = 0; for (const m of h.matchAll(/<img\b[^>]*>/gi)) { if (!/logo/i.test(m[0]) || /partner|client|award|footer|iso|unia|fundusz|bip/i.test(m[0])) continue; const x = (m[0].match(/\s(?:data-src|src)\s*=\s*["']([^"']+)/i) || [])[1]; if (x && !/^data:/.test(x) && n++ < 2) K.push([abs(x), 10 - n]); } // zapas: logo z nagłówka strony
  return K.filter(k => k[0]).sort((a, b) => b[1] - a[1]).slice(0, 9).map(k => k[0]);
}
const RYSUJ = async ({ src, svg, min, zrzut, szer = 7 }) => { const m = new Image(); m.src = src; try { await m.decode(); } catch { return null; } if (!svg && Math.max(m.naturalWidth, m.naturalHeight) < min) return null;
            const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d', { willReadFrequently: true }), W = m.naturalWidth || 128, H = m.naturalHeight || 128; if (W / H > szer || H / W > 3) return null;
            const s = Math.min(128 / W, 128 / H); g.imageSmoothingQuality = 'high'; g.drawImage(m, (128 - W * s) / 2, (128 - H * s) / 2, W * s, H * s);
            const q = g.getImageData(0, 0, 128, 128).data; let n = 0, jas = 0; for (let i = 0; i < q.length; i += 4) if (q[i + 3] > 100) { n++; jas += (q[i] * .3 + q[i + 1] * .59 + q[i + 2] * .11); } if (n < 200) return null; const j = jas / n;
            if (n > (zrzut ? 0 : 16000) && j > 250) return null; // pusty biały kwadrat
            g.globalCompositeOperation = 'destination-over'; let rog = ''; if (zrzut) { const t = document.createElement('canvas'); t.width = t.height = 1; const h = t.getContext('2d'); h.drawImage(m, 0, 0, 1, 1, 0, 0, 1, 1); const z = h.getImageData(0, 0, 1, 1).data; if (z[3] > 200) rog = `rgb(${z[0]},${z[1]},${z[2]})`; }
            g.fillStyle = rog || (n < 0.93 * W * s * H * s && n < 15500 && j > 215 ? '#0B1F44' : '#fff'); g.fillRect(0, 0, 128, 128); return c.toDataURL('image/png').split(',')[1]; };
// logo z nagłówka strony (także SVG wpisane w kod), gdy firma nie podaje ikony
async function naglowek(b, p, u) {
  const c = await b.newContext({ userAgent: UA, viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }); try { const q = await c.newPage(), o = await q.goto(u, { waitUntil: 'domcontentloaded', timeout: 25e3 }); if (!o || o.status() >= 400) throw Error('HTTP ' + (o ? o.status() : '?')); await q.waitForTimeout(3000);
    const ok = await q.evaluate(() => { const zly = /partner|client|klient|award|\biso\b|unia|fundusz|bip|cookie|consent|onetrust/i, op = e => [e.id, e.getAttribute('class'), e.getAttribute('alt'), e.getAttribute('src'), e.getAttribute('aria-label'), e.getAttribute('title')].join(' ');
      for (const e of [...document.querySelectorAll('img,svg'), ...[...document.querySelectorAll('[class*=logo],[id*=logo],a[class*=brand]')].filter(e => [e, ...e.querySelectorAll('*')].some(x => [null, '::before', '::after'].some(z => /url\(/.test(getComputedStyle(x, z).backgroundImage))))]) { const r = e.getBoundingClientRect(); if (r.width < 24 || r.height < 14 || r.width > 600 || r.height > 260 || r.top < 0 || r.top > 260 || r.left > 900 || r.width / r.height > 11) continue; const a = e.closest('a'), dom = a && new URL(a.href, location.href).hostname === location.hostname && new URL(a.href, location.href).pathname.length < 5, t = [e, e.parentElement, a, a && a.parentElement].filter(Boolean).map(op).join(' ');
        if (zly.test(t) || !(/logo|brand/i.test(t) || dom)) continue; e.setAttribute('data-ctec-logo', '1'); return true; } return false; });
    if (!ok) { console.log('nagłówek bez logo', u, await q.evaluate(() => [...document.querySelectorAll('img,svg')].slice(0, 7).map(e => { const r = e.getBoundingClientRect(); return [e.tagName, (e.getAttribute('src') || '').slice(-50), e.getAttribute('alt'), ...[r.left, r.top, r.width, r.height].map(Math.round)].join(' '); }).join(' ; '))); return null; } const d = await q.locator('[data-ctec-logo]').first().screenshot({ timeout: 8000 }); return await p.evaluate(RYSUJ, { src: 'data:image/png;base64,' + d.toString('base64'), svg: false, min: 32, zrzut: true, szer: 11 });
  } finally { await c.close(); } }
// otwarta baza Wikidata/Wikimedia Commons: logo tylko, gdy oficjalna strona w bazie to ta sama domena; dla firmy bez znanego adresu tylko jedno dokładne trafienie w nazwę
const dom = u => { try { return new URL(u).hostname.replace(/^www\./, '').split('.').slice(-2).join('.'); } catch { return ''; } };
let kol = Promise.resolve(); const wd = q => { const w = kol.then(async () => { await new Promise(r => setTimeout(r, 400)); const r = await get('https://www.wikidata.org/w/api.php?format=json&' + new URLSearchParams(q)); if (!r.ok) throw Error('Wikidata ' + r.status); return r.json(); }); kol = w.catch(() => {}); return w; };
async function wikidata(nazwa, adresy) {
  const q = nazwa.replace(/\s+(polska|poland|private)$/i, ''), ids = (await wd({ action: 'wbsearchentities', search: q, language: 'en', uselang: 'en', type: 'item', limit: 7 })).search || []; if (!ids.length) return null;
  const E = Object.values((await wd({ action: 'wbgetentities', ids: ids.map(x => x.id).join('|'), props: 'claims|labels|aliases|descriptions' })).entities || {}), w = (e, k) => (e.claims?.[k] || []).filter(x => x.rank !== 'deprecated' && !x.qualifiers?.P582).sort((a, b) => (b.rank === 'preferred') - (a.rank === 'preferred')).map(x => x.mainsnak?.datavalue?.value).filter(Boolean);
  const T = E.filter(e => adresy.length ? w(e, 'P856').some(x => adresy.some(a => dom(a) === dom(x))) : [...Object.values(e.labels || {}), ...Object.values(e.aliases || {}).flat()].some(x => norma(x.value) === norma(q)) && w(e, 'P856').length && /compan|pharma|biotech|firm|business|corporation|enterprise|hospital|research organi[sz]ation/i.test(e.descriptions?.en?.value || ''));
  if (!T.length || (!adresy.length && T.length > 1)) return null; return { adres: w(T[0], 'P856')[0], logo: w(T[0], 'P154')[0] }; }
// Himalayas (otwarte API, z którego i tak bierzemy oferty) podaje logo pracodawcy
async function himalayas(p, nazwa) { const r = await get('https://himalayas.app/jobs/api/search?q=' + encodeURIComponent(nazwa)); if (!r.ok) return null; const o = ((await r.json()).jobs || []).find(o => (/^(beone|beigene)/i.test(nazwa) ? o.companySlug === 'beonemedicines' : norma(o.companyName || '') === norma(nazwa)) && /^https:\/\/cdn-images\.himalayas\.app\//.test(o.companyLogo || '')); if (!o) return null;
  const x = await get(o.companyLogo); if (!x.ok) return null; const d = Buffer.from(await x.arrayBuffer()), ty = (x.headers.get('content-type') || '').split(';')[0]; return /^image\/(png|jpeg|svg\+xml|webp)$/.test(ty) ? p.evaluate(RYSUJ, { src: `data:${ty};base64,` + d.toString('base64'), svg: /svg/.test(ty), min: 48, szer: 11 }) : null; }
async function commons(p, plik) { const r = await get('https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(plik) + '?width=330'); if (!r.ok) return null; const d = Buffer.from(await r.arrayBuffer()), ty = (r.headers.get('content-type') || '').split(';')[0]; return /^image\/(png|jpeg|svg\+xml|webp)$/.test(ty) ? p.evaluate(RYSUJ, { src: `data:${ty};base64,` + d.toString('base64'), svg: /svg/.test(ty), min: 48, szer: 11 }) : null; }
(async () => {
  fs.mkdirSync(KAT, { recursive: true }); let S = {}; try { S = JSON.parse(fs.readFileSync(SPIS, 'utf8')); } catch {}
  const Z = new Map(), ZAP = {}, dod = (n, u) => { const k = norma(n.replace(/\s*\([^)]*\)$/, '')); if (k && !POMIN.test(k) && /^https:/.test(u) && !OBCE.test(new URL(u).hostname) && (!/(^|\.)abm\.gov\.pl$/.test(new URL(u).hostname) || /^agencja/.test(k)) && !Z.has(k)) Z.set(k, new URL(u).origin + '/'); };
  try { for (const [n, u] of Object.entries(JSON.parse(fs.readFileSync(path.join(__dirname, 'loga-adresy.json'), 'utf8')))) { const [a, ...z] = [].concat(u); dod(n, a); ZAP[norma(n)] = z; } } catch (e) { console.log('loga-adresy.json', e.message); }
  for (const f of JSON.parse(fs.readFileSync(path.join(ROOT, 'firmy.json'), 'utf8')).firmy) if (f.url) dod(f.nazwa.replace(/^CWBK [^,]*, /, 'CWBK '), f.url), dod(f.nazwa, f.url);
  // firmy, które mają teraz oferty na stronie, a nie znamy ich adresu (np. nowe z Jooble)
  const NAZ = new Map(); try { const d = await (await get('https://www.ct-ec.eu/jobs/oferty.php', 30e3)).json(); for (const j of d.jobs || []) { const n = String(j.company || '').replace(/\s*\([^)]*\)$/, ''), k = norma(n); if (k && !POMIN.test(k)) { NAZ.set(k, n); if (!Z.has(k)) Z.set(k, ''); } } } catch (e) { console.log('lista ofert', e.message); for (const k of Object.keys(S)) if (!Z.has(k) && !S[k].adres) Z.set(k, ''); }
  const L = [...Z].filter(([k, u]) => !S[k] || S[k].adres !== u || (!S[k].plik && S[k].wer !== 3) || (S[k].plik ? wiek(S[k].dnia) > 60 : wiek(S[k].dnia) > 7)); console.log('firm', Z.size, 'do sprawdzenia', L.length);
  const b = await pw.chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let i = 0;
  await Promise.all(Array.from({ length: 10 }, async () => {
    const p = await b.newPage({ viewport: { width: 128, height: 128 } });
    while (i < L.length && Date.now() < KONIEC) { let [k, u] = L[i++]; const u0 = u, N = NAZ.get(k) || k, zapisz = png => { plik = require('crypto').createHash('sha1').update(k).digest('hex').slice(0, 12) + '.png'; fs.writeFileSync(path.join(KAT, plik), Buffer.from(png, 'base64')); stan = 'ok'; }; let stan = 'brak dużej ikony', plik = S[k]?.plik || '';
      let W = null, bylo = false, odmowa = new Set();
      if (!u) { try { W = await wikidata(N, []); } catch (e) { console.log(k, e.message); } if (W && /^https?:/.test(W.adres)) u = new URL(W.adres.replace(/^http:/, 'https:')).origin + '/'; else { try { const png = await himalayas(p, N); if (png) { zapisz(png); console.log('himalayas', k); } } catch {} S[k] = { adres: '', dnia: DZIS, stan: stan === 'ok' ? 'ok' : 'nieznany adres', wer: 3, ...(plik && { plik }) }; continue; } }
      try { if (!await wolno(u)) throw Error('robots');
        let lista = [], err;  if (!TYLKO_NAGLOWEK.test(k)) for (const a of [u, ...(ZAP[k] || [])]) { try { lista.push(...await ikony(a)); } catch (e) { err = e; if (/HTTP/.test(e.message)) odmowa.add(a); } } if (!lista.length && err) throw err;
        szukaj: for (const min of [48, 32]) for (const x of lista) { // małe ikony tylko, gdy nie ma większej
          if (!/^https:/.test(x)) continue; let r; try { r = await get(x); } catch { continue; } if (!r.ok || /w-logo-blue|wp-includes|\bbip\b/i.test(r.url + x)) continue; const d = Buffer.from(await r.arrayBuffer()); if (d.length < 80 || d.length > 1.5e6) continue;
          const svg = /svg/.test(r.headers.get('content-type') || '') || /^\s*(<\?xml[^>]*>\s*)?(<!--.*?-->\s*)?(<!DOCTYPE svg[^>]*>\s*)?<svg/s.test(d.slice(0, 600).toString()), ty = svg ? 'image/svg+xml' : d[0] === 0x89 ? 'image/png' : d[0] === 0xff ? 'image/jpeg' : d.slice(8, 12).toString() === 'WEBP' ? 'image/webp' : d[0] === 0 && d[2] === 1 ? 'image/x-icon' : ''; if (!ty) continue;
          const png = await p.evaluate(RYSUJ, { src: `data:${ty};base64,` + d.toString('base64'), svg, min });
          if (!png) continue; zapisz(png); bylo = true; break szukaj; }
      } catch (e) { stan = String(e.message).slice(0, 50); }
      if (!bylo && stan !== 'robots') for (const a of [u, ...(ZAP[k] || [])]) { if (bylo || odmowa.has(a)) continue; try { const png = await naglowek(b, p, a); if (png) { zapisz(png); bylo = true; console.log('nagłówek', k); } } catch (e) { console.log('nagłówek', k, a, String(e.message).slice(0, 60)); } }
      if (!bylo) try { W = W || await wikidata(N, [u, ...(ZAP[k] || [])]); const png = W?.logo && await commons(p, W.logo); if (png) { zapisz(png); bylo = true; console.log('commons', k, W.logo); } } catch (e) { console.log('commons', k, String(e.message).slice(0, 60)); }
      if (!bylo && NAZ.has(k)) try { const png = await himalayas(p, k === 'beone medicines' ? 'BeiGene' : N); if (png) { zapisz(png); bylo = true; console.log('himalayas', k); } } catch (e) { console.log('himalayas', k, String(e.message).slice(0, 60)); }
      if (!bylo && NAZ.has(k)) try { const r = await get('https://commons.wikimedia.org/w/api.php?format=json&action=query&list=search&srnamespace=6&srlimit=6&srsearch=' + encodeURIComponent(N.split(/\s+/).slice(0, 4).join(' ') + ' logo')); console.log('do przejrzenia', k, ((await r.json()).query?.search || []).map(x => x.title).join(' ; ')); } catch {}
      S[k] = { adres: u0, dnia: DZIS, stan, wer: 3, ...(plik && { plik }) }; }
    await p.close(); }));
  await b.close(); for (const k of Object.keys(S)) if (!Z.has(k)) delete S[k];
  const O = Object.fromEntries(Object.entries(S).sort(([a], [b]) => a < b ? -1 : 1)); fs.writeFileSync(SPIS, JSON.stringify(O, null, 1) + '\n');
  const uz = new Set(Object.values(O).map(x => x.plik)); for (const f of fs.readdirSync(KAT)) if (/^[0-9a-f]{12}\.png$/.test(f) && !uz.has(f)) fs.unlinkSync(path.join(KAT, f));
  console.log('logotypów', uz.size, 'bez:', Object.entries(O).filter(([, x]) => !x.plik).map(([k, x]) => k + ' (' + x.stan + ')').join(', '));
})().catch(e => { console.log('loga:', e.message); });
