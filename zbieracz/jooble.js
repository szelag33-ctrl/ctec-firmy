// Jooble (oficjalne API, polski klucz w sekrecie JOOBLE_KEY, limit 100 zapytań na dobę): tytuł, firma, miejsce i link do Jooble.
// Klucz jest częścią adresu, dlatego nigdy nie trafia do dziennika ani do pliku.
const fs = require('fs'), path = require('path'), KLUCZ = (process.env.JOOBLE_KEY || '').trim(), WYJ = path.join(__dirname, 'oferty-jooble.json'), DZIS = new Date().toISOString().slice(0, 10);
const SZUKAJ = [['badania kliniczne', 4], ['badań klinicznych', 4], ['koordynator badań klinicznych', 2], ['monitor badań klinicznych', 1], ['clinical research', 3], ['clinical trial', 3], ['clinical research associate', 2], ['clinical trial associate', 1], ['clinical project manager', 1], ['clinical operations', 1], ['clinical data', 1], ['pharmacovigilance', 2], ['drug safety', 1], ['regulatory affairs', 2], ['rejestracja leków', 1], ['biostatistician', 1], ['statistical programmer', 1], ['medical writer', 1], ['study start-up', 1], ['site contracts clinical', 1], ['TMF', 1], ['medical science liaison', 1], ['medical advisor', 1], ['GCP', 1]];
const PEWNE = /badani\p{L}*[\s-]+(klinicz|lek)\p{L}*|clinical (research|trial|stud|data|operation|project|develop|program|quality|supply|pharmac|scien|monitor|document|site|system|regulat|safety|contract|budget|coord|lead|outsourc|bio|statist|evaluat)\p{L}*|\bCRAs?\b|\bCRC\b|\bCTA\b(?=.*(clinical|study|trial|badań))|pharmacovigil|farmakowigil|nadzor\p{L}* nad bezpiecze\p{L}* .*lek|drug safety|patient safety|biostat|statistical programm|medical (writ|monitor|science liaison|advis|affairs)|\be?TMF\b|study (start|coordinat|manager|nurse|lead)|site (activation|contract|monitor)|start-?up specialist|badacz\p{L}* klinicz|rejestracj\p{L}* (lek|produkt\p{L}* lecznicz)/iu;
const REG = /regulatory (affairs|submission|operation|strateg|intelligen|specialist|manager|associate|cmc)/i, MED = /pharma|farmac|medic|clinical|klinicz|biotech|drug|lecznicz|wyrob\p{L}* medyczn|health|life science/iu;
const NIE = /przedstawiciel|sales|sprzedaż|handlow|marketing|account manager|clinical (application|sales|account|education|specialist sales)|kelner|kierowc|weteryn|veterin|pacjent\p{L}* do badań|uczestnik|ochotnik|wolontariusz|zdrow\p{L}* ochotnik|tester/iu;
const norm = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const wiek = d => (Date.parse(DZIS) - Date.parse(d)) / 864e5, kl = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
(async () => {
  if (!KLUCZ) return console.log('brak klucza JOOBLE_KEY: źródło pominięte');
  const zb = new Map(); let zap = 0, ok = 0, bezFirmy = 0; const odrz = [];
  petla: for (const [s, n] of SZUKAJ) for (let i = 1; i <= n; i++) {
    let r, d; zap++; try { r = await fetch('https://pl.jooble.org/api/' + encodeURIComponent(KLUCZ), { method: 'POST', signal: AbortSignal.timeout(25e3), headers: { 'Content-Type': 'application/json', 'User-Agent': 'CTEC-jobs/1.0 (+https://www.ct-ec.eu/jobs/)' }, body: JSON.stringify({ keywords: s, location: 'Polska', page: String(i), ResultOnPage: 50 }) }); } catch (e) { console.log(s, 'brak odpowiedzi', e.name); break; }
    if (!r.ok) { console.log(`${s}: HTTP ${r.status}`); if ([403, 404, 429].includes(r.status)) break petla; break; }
    try { d = await r.json(); } catch { console.log(s, 'zła odpowiedź'); break; } ok++; const J = d.jobs || []; if (i === 1) console.log(`${s}: razem ${d.totalCount}, na stronie ${J.length}`);
    for (const j of J) if (!zb.has(String(j.id))) zb.set(String(j.id), j); await new Promise(r => setTimeout(r, 1200)); if (!J.length || zb.size >= 5000 || i * J.length >= d.totalCount) break;
  }
  if (!ok) { console.log('Jooble nie odpowiada, zostają poprzednie oferty'); return; }
  const O = [], mam = new Set();
  for (const j of zb.values()) {
    const tytul = norm(j.title).replace(/\s*\((k\/m(\/[nxd])?|m\/k(\/[nxd])?|[fmkwdxn](\/[fmkwdxn])+)\)/giu, '').slice(0, 180), firma = norm(j.company).slice(0, 70), opis = norm(j.snippet), data = String(j.updated || '').slice(0, 10), url = String(j.link || '').replace(/^http:/, 'https:'), miejsce = norm(j.location);
    const pas = PEWNE.test(tytul) || (REG.test(tytul) && MED.test(opis + ' ' + firma + ' ' + tytul));
    if (!pas || NIE.test(tytul)) { odrz.push(`${tytul} | ${firma}`); continue; } if (!firma) { bezFirmy++; continue; }
    if (!/^https:\/\/([\w-]+\.)?jooble\.org\/[^\s"'<>]+$/.test(url) || url.includes(KLUCZ) || !(wiek(data) <= 60)) continue;
    const k = kl(firma) + '|' + kl(tytul) + '|' + kl(miejsce); if (mam.has(k)) continue; mam.add(k);
    O.push({ tytul: tytul[0].toUpperCase() + tytul.slice(1), firma, miejsce, data: data > DZIS ? DZIS : data, zdalna: /zdaln|remote|home.?(office|based)/i.test([tytul, miejsce, j.type].join(' ')) || /(praca (w pełni |całkowicie )?zdalna|fully remote|100% (zdaln|remote))/i.test(opis), url });
  }
  O.sort((a, b) => b.data.localeCompare(a.data) || a.tytul.localeCompare(b.tytul));
  fs.writeFileSync(WYJ, JSON.stringify({ zaktualizowano: DZIS, oferty: O }, null, 1) + '\n');
  console.log(`zapytań ${zap}, ogłoszeń ${zb.size}, pasuje ${O.length}, bez nazwy firmy ${bezFirmy}`); console.log('ODRZUCONE (próbka):'); odrz.filter(x => /klin|clinic|trial|study|regul|medic|lek|farm|pharm/i.test(x)).slice(0, 90).forEach(x => console.log('  ' + x));
})().catch(e => { console.log('Jooble: błąd', e.name); process.exit(0); });
