// Zbiera logotypy firm z ich własnych stron (ikony, które firma sama wskazuje przeglądarkom) i zapisuje do folderu loga jako PNG 128x128.
// Te same zasady co zbieracz: robots.txt, przedstawia się, odmowa = pominięcie (na stronie zostają wtedy inicjały).
const fs = require('fs'), path = require('path');
let pw; try { pw = require('playwright-core'); } catch { pw = require('playwright'); }
const ROOT = path.join(__dirname, '..'), KAT = path.join(ROOT, 'loga'), SPIS = path.join(KAT, 'spis.json'), UA = 'CTEC-jobs/1.0 (+https://www.ct-ec.eu/jobs/)', DZIS = new Date().toISOString().slice(0, 10), KONIEC = Date.now() + (+process.env.MIN || 12) * 60e3;
const norma = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); // tak samo jak w oferty.php
const POMIN = /^(angelius|neurologiczny nzoz|precision for medicine|linden|biostat|cwbk poznań)/; // znaleziona ikona nie jest logotypem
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
(async () => {
  fs.mkdirSync(KAT, { recursive: true }); let S = {}; try { S = JSON.parse(fs.readFileSync(SPIS, 'utf8')); } catch {}
  const Z = new Map(), ZAP = {}, dod = (n, u) => { const k = norma(n.replace(/\s*\([^)]*\)$/, '')); if (k && !POMIN.test(k) && /^https:/.test(u) && !OBCE.test(new URL(u).hostname) && (!/(^|\.)abm\.gov\.pl$/.test(new URL(u).hostname) || /^agencja/.test(k)) && !Z.has(k)) Z.set(k, new URL(u).origin + '/'); };
  try { for (const [n, u] of Object.entries(JSON.parse(fs.readFileSync(path.join(__dirname, 'loga-adresy.json'), 'utf8')))) { const [a, ...z] = [].concat(u); dod(n, a); ZAP[norma(n)] = z; } } catch (e) { console.log('loga-adresy.json', e.message); }
  for (const f of JSON.parse(fs.readFileSync(path.join(ROOT, 'firmy.json'), 'utf8')).firmy) if (f.url) dod(f.nazwa.replace(/^CWBK [^,]*, /, 'CWBK '), f.url), dod(f.nazwa, f.url);
  const L = [...Z].filter(([k, u]) => !S[k] || S[k].adres !== u || (!S[k].plik && S[k].wer !== 2) || (S[k].plik ? wiek(S[k].dnia) > 60 : wiek(S[k].dnia) > 7)); console.log('firm', Z.size, 'do sprawdzenia', L.length);
  const b = await pw.chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let i = 0;
  await Promise.all(Array.from({ length: 10 }, async () => {
    const p = await b.newPage({ viewport: { width: 128, height: 128 } });
    while (i < L.length && Date.now() < KONIEC) { const [k, u] = L[i++]; let stan = 'brak dużej ikony', plik = S[k]?.plik || '';
      try { if (!await wolno(u)) throw Error('robots');
        let lista = [], err; for (const a of [u, ...(ZAP[k] || [])]) { try { lista.push(...await ikony(a)); } catch (e) { err = e; } } if (!lista.length) throw err;
        szukaj: for (const min of [48, 32]) for (const x of lista) { // małe ikony tylko, gdy nie ma większej
          if (!/^https:/.test(x)) continue; let r; try { r = await get(x); } catch { continue; } if (!r.ok || /w-logo-blue|wp-includes|\bbip\b/i.test(r.url + x)) continue; const d = Buffer.from(await r.arrayBuffer()); if (d.length < 80 || d.length > 1.5e6) continue;
          const svg = /svg/.test(r.headers.get('content-type') || '') || /^\s*(<\?xml[^>]*>\s*)?(<!--.*?-->\s*)?(<!DOCTYPE svg[^>]*>\s*)?<svg/s.test(d.slice(0, 600).toString()), ty = svg ? 'image/svg+xml' : d[0] === 0x89 ? 'image/png' : d[0] === 0xff ? 'image/jpeg' : d.slice(8, 12).toString() === 'WEBP' ? 'image/webp' : d[0] === 0 && d[2] === 1 ? 'image/x-icon' : ''; if (!ty) continue;
          const png = await p.evaluate(async ({ src, svg, min }) => { const m = new Image(); m.src = src; try { await m.decode(); } catch { return null; } if (!svg && Math.max(m.naturalWidth, m.naturalHeight) < min) return null;
            const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d', { willReadFrequently: true }), W = m.naturalWidth || 128, H = m.naturalHeight || 128; if (W / H > 7 || H / W > 3) return null;
            const s = Math.min(128 / W, 128 / H); g.imageSmoothingQuality = 'high'; g.drawImage(m, (128 - W * s) / 2, (128 - H * s) / 2, W * s, H * s);
            const q = g.getImageData(0, 0, 128, 128).data; let n = 0, jas = 0; for (let i = 0; i < q.length; i += 4) if (q[i + 3] > 100) { n++; jas += (q[i] * .3 + q[i + 1] * .59 + q[i + 2] * .11); } if (n < 200) return null; const j = jas / n;
            if (n > 16000 && j > 250) return null; // pusty biały kwadrat
            g.globalCompositeOperation = 'destination-over'; g.fillStyle = n < 0.93 * W * s * H * s && n < 15500 && j > 215 ? '#0B1F44' : '#fff'; g.fillRect(0, 0, 128, 128); return c.toDataURL('image/png').split(',')[1]; }, { src: `data:${ty};base64,` + d.toString('base64'), svg, min });
          if (!png) continue; plik = require('crypto').createHash('sha1').update(k).digest('hex').slice(0, 12) + '.png'; fs.writeFileSync(path.join(KAT, plik), Buffer.from(png, 'base64')); stan = 'ok'; break szukaj; }
      } catch (e) { stan = String(e.message).slice(0, 50); }
      S[k] = { adres: u, dnia: DZIS, stan, wer: 2, ...(plik && { plik }) }; }
    await p.close(); }));
  await b.close(); for (const k of Object.keys(S)) if (!Z.has(k)) delete S[k];
  const O = Object.fromEntries(Object.entries(S).sort(([a], [b]) => a < b ? -1 : 1)); fs.writeFileSync(SPIS, JSON.stringify(O, null, 1) + '\n');
  const uz = new Set(Object.values(O).map(x => x.plik)); for (const f of fs.readdirSync(KAT)) if (/^[0-9a-f]{12}\.png$/.test(f) && !uz.has(f)) fs.unlinkSync(path.join(KAT, f));
  console.log('logotypów', uz.size, 'bez:', Object.entries(O).filter(([, x]) => !x.plik).map(([k, x]) => k + ' (' + x.stan + ')').join(', '));
})().catch(e => { console.log('loga:', e.message); });
