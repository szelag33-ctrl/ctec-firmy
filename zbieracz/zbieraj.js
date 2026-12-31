// Obchodzi publiczne strony kariery firm z firmy.json i zapisuje do strony.json oferty związane z badaniami klinicznymi w Polsce.
// Zasady: przestrzega robots.txt, przedstawia się, nie omija zabezpieczeń (odmowa = pominięcie), nie wchodzi na portale z ogłoszeniami.
const fs = require('fs'), path = require('path');
let pw; try { pw = require('playwright-core'); } catch { pw = require('playwright'); } const { chromium } = pw;
const ROOT = path.join(__dirname, '..'), UA = 'CTEC-jobs/1.0 (+https://www.ct-ec.eu/jobs/)';
const TYLKO = process.argv[2] ? new RegExp(process.argv[2], 'i') : null, WYJ = process.argv[3] || path.join(ROOT, 'strony.json');
const NARAZ = 14, MAX_STRON = 5, MAX_OFERT = 40, NA_FIRME = 1500e3, KONIEC = Date.now() + 65 * 60e3, DZIS = new Date().toISOString().slice(0, 10), STARE = 120;
const ZAKAZ = /(^|\.)(linkedin|pracuj|praca|indeed|jooble|facebook|instagram|youtube|twitter|x|google|olx|goldenline|glassdoor|aplikuj|gowork|rocketjobs|nofluffjobs|justjoin|mp)\.(com|pl|it)$/;

const KLIN = /clinical|\bCRAs?\b|\bCTAs?\b|\bCRC\b|trial|study (start|coord|manag|deliver|assoc)|site (activation|contract|monitor|manag|coord)|start.?up (spec|assoc|manag|lead)|\bSSU\b|regulatory|pharmacovig|drug safety|patient safety|biostat|statistical (program|monitor)|centrali[sz]ed.{0,14}monitor|clinical supply|\bSAS\b|\be?TMF\b|\bGCP\b|medical (monitor|writ|advis|affairs|scien)|feasib|epidemiologist|badani\p{L}*[\s-]+klinicz|badacz|farmakowigil|rejestracj\p{L}* lek/iu;
const TRESC = /badani\p{L}*\s+klinicz\p{L}*|clinical (trial|research|stud|operation|development)\p{L}*|\bGCP\b|protoko\p{L}* badania|pharmacovigilance/giu;
const ROLA = /koordynator|specjalist|asystent|pielęgniar|położn|lekarz|badacz|kierowni|dyrektor|menedżer|menadżer|manager|associate|co-?ordinator|specialist|scientist|monitor\b|\bCRA\b|\bCTA\b|\bCRC\b|analyst|analityk|director|\blead\b|\bhead\b|physician|nurse|programmer|programist|developer|engineer|inżynier|writer|statisti|statysty|officer|expert|ekspert|staż|intern\b|internship|trainee|technik|technician|laborant|diagnost|administrator|assistant|advis|doradc|rejestrator|recepcjon|farmaceut|pharmacist|partner|consultant|konsultant|researcher|naukow|biotechnolog|biolog|chemi[ks]|postdoc|adiunkt/iu;
const NIE = /^opcje|^IT |devops|cloud engineer|product owner|\bAI engineer|lead engineering|engineering excellence|software engineer.{0,12}r&d|^zostań|field technical|clinical (account |support |field )?(consultant|sales|application|education|solution|adoption|account|support specialist|specialist.{0,6}(electro|emea))|ultrasound|^staże i praktyki w|kurs\b|pakiet|szkole[nń]|zyskasz|zobacz więcej|sprawdź|statystyka w|cookie|polityk|regulamin|rodo|privacy|umów|umawia|rejestracja online|nasi (lekarze|specjaliści)|znajdź lekarza|cennik|poradni|przeczytaj|blog|webinar|konferenc|szkoleni|przetarg|zapytani\p{L}* ofert|employee spotlight|historia|dla (lekarz|pacjent)|case stud|whitepaper|spotkaj|poznaj|meet /iu;
const INNE = /\bphp\b|front.?end|full.?stack|webmaster|serwer|marketing|\bseo\b|grafik|copywriter|social media|content|prawn|kadr|płac|księg|ekonomist|socjolog|zarządu|recepcj|kierowc|sprząt|magazyn|kucharz|epidemiologiczn|zakup|sprzedaż|sales|account|business|finan|\bhr\b|payroll|legal|spawacz|elektryk|konserwator/iu; // przy ogólnym tytule: na pewno nie badania kliniczne
const KARIERA = /karier|career|oferty.{0,3}pracy|\/praca\b|^praca|rekrutac|recruit|\bjobs?\b|vacanc|open.positions|dołącz|join.(us|our)|pracuj.z|work.with.us|zatrudni|ogłoszenia.o.prac|wolne.(stanow|etat)|elevato|erecruiter|traffit|pracujunas|teamtailor|personio|recruitee|workable|bamboohr|talentlyft/iu;
const NIEKAR = /rekrutac\p{L}* (do badani|pacjent|uczestnik)|udział w bada|patient recruit|przetarg|studi(a|ów)|klauzul|\.pdf|mailto:|tel:|privacy|rodo/iu;
const ATS = /elevato\.net|erecruiter\.pl|traffit\.com|pracujunas\.pl|teamtailor\.com|personio\.(com|de)|recruitee\.com|workable\.com|bamboohr\.com|talentlyft\.com|smartrecruiters\.com|greenhouse\.io|lever\.co|ashbyhq\.com|emplo\.com|tomhrm\.com|hrlink|myworkdayjobs\.com|icims\.com/i;
const MIASTA = { Warszawa: 'Warszaw|Warsaw', Kraków: 'Krak[oó]w|Cracow', Gdańsk: 'Gda[nń]sk', Wrocław: 'Wroc[lł]aw', Poznań: 'Pozna[nń]', Łódź: '[LŁ][oó]d[zź]', Katowice: 'Katowic', Lublin: 'Lublin', Szczecin: 'Szczecin', Bydgoszcz: 'Bydgoszcz', Gdynia: 'Gdyni', Rzeszów: 'Rzesz[oó]w', Białystok: 'Bia[lł]ystok', Częstochowa: 'Częstochow', Kielce: 'Kielc', Toruń: 'Toru[nń]', Olsztyn: 'Olsztyn', Gliwice: 'Gliwic', Zabrze: 'Zabrz', Opole: 'Opol[eu]', Tarnów: 'Tarn[oó]w', Radom: 'Radom', Puławy: 'Puław', Siedlce: 'Siedlc', Sopot: 'Sopo[ct]', 'Zielona Góra': 'Zielon\\p{L}+ G[oó]r', Elbląg: 'Elbl[aą]g', Legnica: 'Legnic', Grudziądz: 'Grudzi[aą]d', Piaseczno: 'Piaseczn', 'Bielsko-Biała': 'Bielsk' };
const M = Object.entries(MIASTA).map(([m, w]) => [m, new RegExp('(?<!\\p{L})(' + w + ')', 'iu')]);
const miasta = t => M.filter(([, w]) => w.test(t)).map(([m]) => m);
const ZAGR = /\b(Germany|Spain|Italy|France|United Kingdom|\bUK\b|United States|\bUSA?\b|India|China|Japan|Hungary|Romania|Czech|Belgium|Netherlands|Switzerland|Denmark|Sweden|Ireland|Brazil|Mexico|Canada|Singapore|Austria|Portugal|Croatia|Zagreb|Bulgaria|Serbia|Ukraine|London|Basel|Boston)\b/i;
const norm = s => (s || '').replace(/\s+/g, ' ').trim();

/* robots.txt: najdłuższa pasująca reguła wygrywa */
const RB = {};
async function robots(u) {
  const o = new URL(u); if (!/^https?:$/.test(o.protocol) || ZAKAZ.test(o.hostname)) return false;
  if (!(o.origin in RB)) RB[o.origin] = (async () => {
    try {
      const r = await fetch(o.origin + '/robots.txt', { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(12e3) });
      if (r.status >= 500) return [[false, '/']]; if (!r.ok) return [];
      const t = await r.text(); if (/<html/i.test(t.slice(0, 500))) return [];
      const g = { '*': [], ctec: [] }; let kto = [], reg = false;
      for (const l of t.split(/\r?\n/)) { const m = l.replace(/#.*/, '').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/); if (!m) continue; const k = m[1].toLowerCase();
        if (k === 'user-agent') { if (reg) { kto = []; reg = false; } kto.push(m[2].toLowerCase()); }
        else if (k === 'allow' || k === 'disallow') { reg = true; if (!m[2]) continue; for (const a of kto) if (a === '*') g['*'].push([k === 'allow', m[2]]); else if (/^ctec/.test(a)) g.ctec.push([k === 'allow', m[2]]); } }
      return g.ctec.length ? g.ctec : g['*'];
    } catch { return []; }
  })();
  let w = [true, '']; for (const r of await RB[o.origin]) { const re = new RegExp('^' + r[1].replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\?\$$/, '$').replace(/\$(?!$)/g, '\\$')); if (re.test(o.pathname + o.search) && (r[1].length > w[1].length || (r[1].length === w[1].length && r[0]))) w = r; }
  return w[0];
}

/* mapa ofert, którą serwis rekrutacyjny sam wskazuje programom w robots.txt: adresy zawierają miejsce i stanowisko */
const WPL = /poland|polska|warsaw|warszaw|(?<![a-z])(krak[oó]?w|wroc[lł]?aw|gda[nń]?sk|pozna[nń]?|l[oó]d[zź]|katowice|POL|PL)(?![a-z])/i, EUZD = /(emea|europe)\b.*(remote|home.?based|virtual)|(remote|home.?based|virtual)\b.*(emea|europe)/i;
async function mapa(adresy) { // [adres tablicy na myworkdayjobs.com] -> { url, t, b, eu }
  const w = [], byly = new Set(); let ile = 0;
  for (const a of adresy) { const m = a.match(/^(https:\/\/[\w-]+\.wd\d+\.myworkdayjobs\.com)\/(?:[a-z]{2}-[A-Z]{2}\/)?([\w-]+)/); if (!m || byly.has(m[1] + m[2])) continue; byly.add(m[1] + m[2]);
    const u = `${m[1]}/${m[2]}/siteMap.xml`; if (!await robots(u)) continue;
    const zad = kolejka.then(async () => { if (odmowy > 0) return 'HTTP 429'; let za = false; try { const r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(40e3) }); za = r.status === 429; return r.ok ? await r.text() : 'HTTP ' + r.status; } catch (e) { return String(e.message); } finally { await przerwa(za); } }); kolejka = zad.catch(() => {});
    const t = await zad, L = [...new Set([...t.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x => x[1].replace(/&amp;/g, '&')))]; if (!L.length) { console.log('   mapa', u, t.slice(0, 40)); continue; } ile += L.length;
    for (const l of L) { const p = decodeURIComponent(new URL(l).pathname).split('/job/')[1]; if (!p) continue; const c = p.split('/'), miejsce = c.length > 1 ? c[0].replace(/-+/g, ' ') : '', ty = c[c.length - 1].replace(/_[^_]*$/, '').replace(/-+$/, '').replace(/---+/g, ' – ').replace(/--/g, ', ').replace(/-/g, ' ').trim(), pl = WPL.test(c.length > 1 ? c[0] : '') || /poland|polska/i.test(ty), eu = !pl && EUZD.test(miejsce + ' ' + ty);
      if ((pl || eu) && KLIN.test(ty) && !NIE.test(ty)) w.push({ u: l, t: ty, b: miejsce, eu }); }
  }
  return { w, ile };
}

/* serwisy typu careers.firma.com/…/search-results?keywords=Poland: pełna lista ofert z Polski z własnej wyszukiwarki serwisu, jednym zapytaniem */
async function wyszukiwarka(u) { // -> [{ u, t, b, data }] albo null, gdy to inny serwis
  try {
    if (!await robots(u)) return null; const n = { 'User-Agent': UA }, r = await fetch(u, { headers: n, signal: AbortSignal.timeout(25e3) }); if (!r.ok || !/phenom|phApp/.test(await r.text())) return null;
    const c = new URL(r.url), [, kraj, jez] = c.pathname.match(/^\/([\w-]+)\/([a-z]{2})\//) || []; if (!kraj || !await robots(c.origin + '/widgets')) return null;
    const q = await fetch(c.origin + '/widgets', { method: 'POST', headers: { ...n, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(25e3), body: JSON.stringify({ lang: `${jez}_${kraj}`, deviceType: 'desktop', country: kraj, pageName: 'search-results', ddoKey: 'refineSearch', sortBy: '', subsearch: '', from: 0, jobs: true, counts: true, all_fields: ['category', 'country', 'city'], size: 200, clearAll: false, jdsource: 'facets', isSliderEnable: false, pageId: 'page10', siteType: 'external', keywords: '', global: true, selected_fields: { country: ['Poland'] }, locationData: {} }) });
    if (!q.ok) return null; const J = (await q.json())?.refineSearch?.data?.jobs; if (!Array.isArray(J)) return null;
    const baza = u.replace(/\/search-results.*$/, '');
    return J.filter(j => j && typeof j.title === 'string' && /^[\w-]+$/.test(String(j.jobId))).map(j => ({ t: norm(j.title), b: [...new Set([].concat(j.multi_location?.length ? j.multi_location : j.cityStateCountry || j.location || ''))].join('; '), data: dzien(j.postedDate), k: /regulatory|clinical|pharmacovig|drug safety|patient safety|biostat|medical affairs/i.test(j.category || '') || /clinical (trial|research|stud|development|operation|data)|pharmacovig|\bCDISC\b|\bGCP\b/i.test([j.descriptionTeaser, ...[].concat(j.ml_skills || [])].join(' ')), u: `${baza}/job/${j.jobId}/${norm(j.title).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')}` })).filter(j => /Poland|Polska/i.test(j.b));
  } catch { return null; }
}

/* otwiera stronę i zbiera to, co widzi człowiek */
let kolejka = Promise.resolve(), odmowy = 0; // wspólny serwer wielu firm: po jednym, z przerwą; jedna mapa ofert na firmę na dobę; pierwsza odmowa = koniec na dziś
const przerwa = za => { if (za) odmowy++; return new Promise(r => setTimeout(r, za ? 0 : 8000)); };
async function otworz(ctx, u, czekaj) {
  if (!/myworkdayjobs\.com/.test(u)) return otworz1(ctx, u, czekaj);
  const w = kolejka.then(async () => { if (odmowy > 0) return { blad: 'HTTP 429' }; const x = await otworz1(ctx, u, czekaj); await przerwa(x.blad === 'HTTP 429'); return x; }); kolejka = w.catch(() => {}); return w;
}
async function otworz1(ctx, u, czekaj = 1500) {
  if (!await robots(u)) return { blad: 'robots' };
  const p = await ctx.newPage();
  try {
    const r = await p.goto(u, { waitUntil: 'domcontentloaded', timeout: 25e3 });
    if (!r || r.status() >= 400) return { blad: 'HTTP ' + (r ? r.status() : '?') };
    if (!await robots(p.url())) return { blad: 'robots' };
    await p.waitForLoadState('networkidle', { timeout: 6e3 }).catch(() => {}); await p.waitForTimeout(czekaj);
    if (/just a moment|attention required|security check|access denied/i.test(await p.title())) return { blad: 'zabezpieczenie' };
    const w = { strona: norm(await p.title()).slice(0, 90), url: p.url(), tytul: '', linki: [], nag: [], tekst: '', ld: [], data: '' };
    for (const f of p.frames()) {
      if (f !== p.mainFrame() && (!/^https?:/.test(f.url()) || !(KARIERA.test(f.url()) || ATS.test(f.url())) || !await robots(f.url()))) continue;
      const d = await f.evaluate(() => {
        const c = s => (s || '').replace(/\s+/g, ' ').trim(), menu = e => !!e.closest('nav,header,footer,[role=navigation],[class*=breadcrumb],[class*=cookie],[id*=cookie]');
        const L = [...document.querySelectorAll('a[href]')].slice(0, 1500).map(a => {
          const h = a.querySelector('h1,h2,h3,h4,h5,[class*=title],[class*=name]'); let t = c(h ? h.innerText : a.innerText) || c(a.getAttribute('aria-label') || a.title), b = '';
          const k = a.closest('li,tr,article,[class*=item],[class*=offer],[class*=job],[class*=card]');
          if (k && k.innerText.length < 700) { b = c(k.innerText); if (/^(aplikuj|zobacz|więcej|czytaj|szczegóły|sprawdź|apply|read|view|see|learn|details|more|dowiedz)/i.test(t) || !t) { const n = k.querySelector('h1,h2,h3,h4,h5,[class*=title],strong,b'); if (n) t = c(n.innerText); } }
          return { u: a.href, t: t.slice(0, 200), b: b.slice(0, 500), m: menu(a) };
        });
        const k = document.querySelector('main,article,[role=main]'), kl = (k && k.innerText.length > 400 ? k : document.body).cloneNode(true);
        kl.querySelectorAll('nav,header,footer,script,style,noscript,[class*=cookie],[id*=cookie],[class*=menu],[class*=related],aside').forEach(e => e.remove());
        const g = s => document.querySelector(s)?.getAttribute('content') || '';
        return { L, nag: [...document.querySelectorAll('h2,h3,h4,h5,summary,button,[role=button],[class*=accordion] [class*=title]')].filter(e => !menu(e) && !e.closest('a')).map(e => { let k = e, i = 0; while (k.parentElement && k.innerText.length < 250 && i++ < 4) k = k.parentElement; return { t: c(e.innerText).slice(0, 200), b: c(k.textContent).slice(0, 4000) }; }), tekst: c(kl.textContent).slice(0, 20000), h1: c(document.querySelector('h1')?.innerText), data: g('meta[property="article:published_time"]') || document.querySelector('time[datetime]')?.getAttribute('datetime') || '',
          ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => s.textContent) };
      }).catch(() => null);
      if (!d) continue; w.linki.push(...d.L); w.nag.push(...d.nag); w.tekst += ' ' + d.tekst; w.tytul = w.tytul || d.h1; w.data = w.data || d.data;
      for (const s of d.ld) try { const zb = x => { if (Array.isArray(x)) x.forEach(zb); else if (x && typeof x === 'object') { if ([].concat(x['@type']).includes('JobPosting')) w.ld.push(x); if (x['@graph']) zb(x['@graph']); if (x.itemListElement) zb(x.itemListElement); if (x.item) zb(x.item); } }; zb(JSON.parse(s)); } catch {}
    }
    return w;
  } catch (e) { return { blad: String(e.message).split('\n')[0].slice(0, 90) }; } finally { await p.close().catch(() => {}); }
}
const dzien = s => { const d = new Date(s || NaN); return isNaN(d) ? '' : d.toISOString().slice(0, 10); };
const wiek = d => (Date.parse(DZIS) - Date.parse(d)) / 864e5;
const MIES = { stycznia: 1, lutego: 2, marca: 3, kwietnia: 4, maja: 5, czerwca: 6, lipca: 7, sierpnia: 8, września: 9, października: 10, listopada: 11, grudnia: 12 };
const dataPL = t => { const m = t.match(/(\d{1,2}) (stycznia|lutego|marca|kwietnia|maja|czerwca|lipca|sierpnia|września|października|listopada|grudnia) (20\d\d)/i); return m ? `${m[3]}-${String(MIES[m[2].toLowerCase()]).padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };
const miejsceLD = x => [].concat(x.jobLocation || []).map(l => { const a = l?.address || {}; return typeof a === 'string' ? a : [a.addressLocality, a.addressCountry?.name || a.addressCountry].filter(Boolean).join(', '); }).join('; ');
const czyPL = s => /\bPL\b|\bPOL\b|Poland|Polska/i.test(s) || miasta(s).length > 0;

const NR = '(\\d{1,2})[.\\/-](\\d{1,2})[.\\/-](20\\d\\d)', TERMIN = /(termin\p{L}*|do dnia|składa\p{L}*|nadsyła\p{L}*|ważn\p{L}* do|aplikuj do|deadline|closing date|apply by|expires?)/giu;
function poTerminie(t) { // termin składania zgłoszeń minął?
  let ost = ''; for (const m of t.matchAll(TERMIN)) { const c = t.slice(m.index, m.index + 160), n = c.match(new RegExp(NR)), i = c.match(/20\d\d-\d\d-\d\d/), d = n ? `${n[3]}-${n[2].padStart(2, '0')}-${n[1].padStart(2, '0')}` : i ? i[0] : dataPL(c); if (d > ost) ost = d; }
  return ost !== '' && ost < DZIS;
}
async function firma(ctx, f, dawne = []) {
  const T0 = Date.now(), w = { nazwa: f.nazwa, stan: '', odwiedzone: 0, oferty: [] }, byly = new Set(), kol = [f.url, ...(f.strony || [])].map((u, i) => [u, i || f.strony ? 6 : 0]), kand = new Map(), global = !!f.swiat;
  const klucz = u => u.replace(/#(?!\/).*$/, '').replace(/\/$/, '');
  const host = new URL(f.url).hostname.replace(/^www\./, '').split('.').slice(-2).join('.');
  const WD = [f.url, ...(f.strony || [])].filter(u => /myworkdayjobs\.com/.test(u));
  const zMapy = [];
  if (WD.length) { // stron ofert nie otwieramy: mapa podaje stanowisko, miejsce i adres
    const m = await mapa(WD), nr = u => u.split('_').pop().replace(/[/?].*$/, ''); w.mapa = m.ile;
    for (let n = kol.length; n--;) if (/myworkdayjobs\.com/.test(kol[n][0])) kol.splice(n, 1);
    for (const x of m.w) { const o = dawne.find(o => /myworkdayjobs\.com/.test(o.url) && nr(o.url) === nr(x.u));
      zMapy.push(o ? { ...o } : { tytul: x.t.slice(0, 160), miasta: x.eu ? [] : miasta(x.b + ' ' + x.t), data: '', inne: false, ...(x.eu && { eu: true }), zdalna: /remote|home.?(office|based)|virtual/i.test(x.b + ' ' + x.t), url: x.u }); }
    if (m.ile) { w.odwiedzone = 1; w.kariera = true; } else w.stan = 'mapa ofert niedostępna';
  }
  const PH = [f.url, ...(f.strony || [])].find(u => /\/search-results\?keywords=/.test(u)), ph = PH && await wyszukiwarka(PH);
  if (ph) { // tytuł, dział albo zapowiedź o badaniach wystarcza; resztę sprawdzamy w treści oferty
    w.mapa = ph.length; w.odwiedzone++; w.kariera = true; w.stan = ''; kol.length = 0;
    for (const x of ph) { if (NIE.test(x.t) || !ROLA.test(x.t) || (x.data && wiek(x.data) > STARE)) continue;
      if (KLIN.test(x.t) || (x.k && !INNE.test(x.t))) zMapy.push({ tytul: x.t.slice(0, 160), miasta: miasta(x.b), data: x.data, inne: x.b.split('; ').some(l => !czyPL(l)), zdalna: /remote|home.?(office|based)|virtual/i.test(x.b + ' ' + x.t), url: x.u });
      else if (!INNE.test(x.t)) kand.set(x.u, x); }
  }
  while (kol.length && w.odwiedzone < (global ? 9 : MAX_STRON) && Date.now() - T0 < NA_FIRME) {
    kol.sort((a, b) => b[1] - a[1]); const [u, pkt] = kol.shift(); if (byly.has(klucz(u))) continue; byly.add(klucz(u));
    const s = await otworz(ctx, u, 2500); if (s.blad) { w.stan = w.stan || s.blad; if (/429/.test(s.blad)) break; continue; }
    w.odwiedzone++; w.tytul = w.tytul || s.strona; byly.add(klucz(s.url)); const kar = KARIERA.test(new URL(s.url).pathname + new URL(s.url).hostname) || pkt >= 3;
    w.kariera = w.kariera || kar;
    for (const x of s.ld) kand.set(x.url || s.url + '#' + x.title, { t: norm(x.title), u: x.url || s.url, ld: x, b: '' });
    if (kar) for (const h of s.nag) if (h.t.length >= 5 && h.t.length <= 120 && KLIN.test(h.t) && ROLA.test(h.t) && !NIE.test(h.t) && !s.linki.some(l => l.t === h.t)) kand.set(s.url + '#' + h.t, { t: h.t, u: s.url, b: '', nag: h.b });
    for (const l of s.linki) {
      let o; try { o = new URL(l.u); } catch { continue; } if (!/^https?:$/.test(o.protocol) || ZAKAZ.test(o.hostname)) continue;
      const swoj = o.hostname.endsWith(host) || ATS.test(o.hostname), k = klucz(l.u); if (byly.has(k) && !/#./.test(l.u)) continue;
      if (kar && !l.m && swoj && l.t.length >= 5 && l.t.length <= 160 && ROLA.test(l.t) && !NIE.test(l.t) && !/\.pdf$|szkoleni|\/kurs/i.test(o.pathname) && o.pathname.length > 1) { if (!kand.has(k)) kand.set(k, { t: l.t, u: l.u, b: l.b }); continue; }
      if (kar && swoj && (/^(następna|next|dalej|›|»|>|older|load more|pokaż więcej)/i.test(l.t) || (/^\d{1,2}$/.test(l.t) && +l.t > 1 && +l.t < 12)) && /page|strona|\bp=|offset|start|[&?/]\w*=?\d+/i.test(l.u)) { kol.push([l.u, 4]); continue; }
      const op = l.t.slice(0, 60) + ' ' + decodeURIComponent(o.pathname.replace(/%(?![0-9a-f]{2})/gi, '')) + ' ' + (ATS.test(o.hostname) ? o.hostname : '');
      if (l.t.length < 70 && KARIERA.test(op) && !NIEKAR.test(op + l.u) && (swoj || KARIERA.test(o.hostname + o.pathname))) {
        const wsz = /oferty.{0,3}pracy|aktualne|wszystkie|vacanc|open.positions|current|opportunit|search|view all|find|ogłoszenia/iu.test(op); kol.push([l.u, (ATS.test(o.hostname) ? 5 : 0) + (wsz ? 3 : 0) + (KARIERA.test(o.pathname) ? 2 : 1)]);
      }
    }
  }
  w.kandydatow = kand.size;
  const L = [...kand.values()].sort((a, b) => KLIN.test(b.t) - KLIN.test(a.t)).slice(0, global ? 70 : MAX_OFERT), po = new Set();
  // strona może przerwać („za dużo zapytań”): na zmianę oferty najdawniej potwierdzone i jeszcze nieznane, żeby każda doczekała się sprawdzenia
  const wid = new Map(dawne.map(o => [o.url, o.widziana || ''])), znane = L.filter(k => wid.has(k.u)).sort((a, b) => wid.get(a.u).localeCompare(wid.get(b.u))), inne = L.filter(k => !wid.has(k.u)); L.length = 0;
  while (znane.length || inne.length) { if (znane.length) L.push(znane.shift()); if (inne.length) L.push(inne.shift()); }
  let odm = 0, obce = 0; const nie = (t, p) => { if (KLIN.test(t)) console.log(`   - ${f.nazwa}: ${t.slice(0, 80)} [${p}]`); };
  for (const k of L) {
    if (Date.now() - T0 > NA_FIRME) { w.stan = w.stan || 'limit czasu'; break; }
    if (global && !k.eu && k.b && ZAGR.test(k.b) && !czyPL(k.b + ' ' + k.t) && !/\d+ (locations|lokaliz)/i.test(k.b)) { obce++; continue; }
    let { t, u } = k, ld = k.ld, tekst = k.nag || '', data = '', s = null;
    if (!k.nag && (!ld || !ld.description)) { s = await otworz(ctx, u, 800); if (s.blad) { nie(t, s.blad); if (/429|403/.test(s.blad)) { w.stan = s.blad; if (++odm > 2) break; } continue; } tekst = s.tekst; data = dzien(s.data); ld = s.ld.length === 1 ? s.ld[0] : ld; }
    if (ld) { tekst = tekst || norm(String(ld.description || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<[^>]+>/g, ' ')); data = dzien(ld.datePosted) || data; if (ld.validThrough && dzien(ld.validThrough) && dzien(ld.validThrough) < DZIS) continue; t = norm(ld.title) || t; }
    data = data || k.data || dataPL(k.b); if (data && wiek(data) > STARE) { nie(t, 'stare ' + data); continue; }
    if (/oferta (jest )?(nieaktualna|wygasła|zakończona)|rekrutacja zakończona|no longer (available|accepting)|job (has )?expired/i.test(tekst)) continue;
    if (poTerminie(tekst) || /archiwaln/i.test(u + ' ' + t)) { nie(t, 'po terminie'); continue; }
    const tr = (tekst.match(TRESC) || []).length; if (!KLIN.test(t) && (tr < 3 || INNE.test(t) || !(ld || data))) continue; // bez daty i danych oferty liczy się tylko tytuł           // sam tytuł albo wyraźny temat w treści
    if (!ROLA.test(t) || NIE.test(t)) continue;
    if (!ld && !(k.nag && !global) && !(KLIN.test(t) && !global && /ofert|prac[aey]|karier|career|job|rekrut|nabor/i.test(new URL(u).pathname)) && !/aplikuj|wyślij|cv\b|apply|wymagania|oczekujemy|oferujemy|requirements|responsibilit|obowiązk|qualifications|zakres zada/i.test(tekst)) { nie(t, 'to nie ogłoszenie'); continue; } // to musi być ogłoszenie
    const gd = ld ? miejsceLD(ld) : '', blisko = gd || [t, k.b, u].join(' '), pocz = tekst.slice(0, 1500);
    if (!k.eu && !global && !czyPL(gd + ' ' + blisko) && ZAGR.test(gd + ' ' + blisko + ' ' + tekst.slice(0, 6000)) && !czyPL(tekst)) { nie(t, 'zagranica'); continue; }
    if (k.eu ? !EUZD.test(k.b + ' ' + t) && !EUZD.test(gd + ' ' + (ld?.jobLocationType || '')) : gd ? !czyPL(gd) && !czyPL(tekst.slice(0, 400)) : global ? !(czyPL(blisko) || czyPL(pocz)) : (ZAGR.test(blisko) && !czyPL(blisko))) { nie(t, 'miejsce ' + gd.slice(0, 40)); continue; }
    if (global && !ld && !data) { nie(t, 'bez danych oferty'); continue; }
    const zU = (u.match(/\/job\/([a-z][a-z-]+)\//) || [])[1], inne = !!gd && gd.split('; ').some(x => x && !czyPL(x) && !/^remote$/i.test(x)) || (global && !!zU && !czyPL(zU.replace(/-/g, ' '))) || (ZAGR.test(t) && global); // oferta także w innych krajach
    let m = k.eu ? [] : miasta(blisko); if (!m.length && !k.eu) m = miasta(pocz).slice(0, 2); if (!m.length && !global) m = miasta(f.nazwa);
    const n = norm(t).toLowerCase() + m; if (po.has(n)) continue; po.add(n);
    const link = u.replace(/^http:/, 'https:'); if (!/^https:\/\/[^\s"'<>]+$/.test(link)) continue;
    w.oferty.push({ tytul: norm(t).replace(/\s*\|\s*praca\s*$/i, '').slice(0, 160), miasta: m, data: data || '', inne, ...(k.eu && { eu: true }), zdalna: !!k.eu || ld?.jobLocationType === 'TELECOMMUTE' || /zdaln|remote|home.?(office|based)|virtual/i.test([t, k.b, blisko].join(' ')) || (!m.length && /zdaln|remote|home.?(office|based)/i.test(pocz.slice(0, 500))), url: link });
  }
  const mamT = new Set(w.oferty.map(o => o.tytul.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()));
  w.oferty.push(...zMapy.filter(o => !mamT.has(o.tytul.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim())));
  if (obce) console.log(`   ${f.nazwa}: ${obce} ofert z listy tylko za granicą`);
  if (!w.odwiedzone) w.ok = false; else { w.ok = true; w.stan = /429|403/.test(w.stan) ? w.stan : w.kariera ? '' : 'nie znaleziono strony kariery'; }
  return w;
}

(async () => {
  const F = JSON.parse(fs.readFileSync(path.join(ROOT, 'firmy.json'), 'utf8')).firmy.filter(x => x.system === 'link' && !x.bez_ofert && /^https:/.test(x.url) && (!TYLKO || TYLKO.test(x.nazwa)));
  let st = { firmy: [] }; try { st = JSON.parse(fs.readFileSync(WYJ, 'utf8')); st.firmy = st.firmy.filter(f => f.zrodlo !== 'Jooble'); for (const f of st.firmy) f.oferty = f.oferty.filter(o => !/jooble\.org\/|\/\/www\.(linkedin|pracuj)\./.test(o.url)); } catch {}
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), wyn = []; let i = 0;
  await Promise.all(Array.from({ length: NARAZ }, async () => {
    while (i < F.length) { const f = F[i++], ctx = await b.newContext({ userAgent: UA, locale: 'pl-PL', viewport: { width: 1280, height: 900 } });
      await ctx.route('**/*', r => ['image', 'media', 'font'].includes(r.request().resourceType()) ? r.abort() : r.continue());
      const s = st.firmy.find(x => x.nazwa === f.nazwa);
      let w; if (Date.now() > KONIEC) w = { nazwa: f.nazwa, ok: false, stan: 'zabrakło czasu', oferty: [] };
      else try { w = await firma(ctx, f, s?.oferty); } catch (e) { w = { nazwa: f.nazwa, ok: false, stan: String(e.message).slice(0, 90), oferty: [] }; }
      await ctx.close().catch(() => {});
      // awaria strony: poprzednie oferty zostają najwyżej 7 dni
      if (w.ok) w.ostatnio = DZIS; else if (s && s.ostatnio && wiek(s.ostatnio) < 7) { w.oferty = s.oferty; w.ostatnio = s.ostatnio; }
      if (w.ok) { // niepełna odpowiedź strony: oferta znika dopiero po 3 dniach bez śladu
        for (const o of w.oferty) o.widziana = DZIS;
        const mam = new Set(w.oferty.map(o => o.url));
        for (const o of s?.oferty || []) { const kiedy = o.widziana || s.ostatnio; if (!mam.has(o.url) && !NIE.test(o.tytul) && kiedy && wiek(kiedy) < (/myworkdayjobs\.com/.test(o.url) ? 7 : /429|403|limit czasu/.test(w.stan) ? 10 : 3)) w.oferty.push({ ...o, widziana: kiedy }); }
      }
      for (const o of w.oferty) if (!o.data) { const p = s?.oferty.find(x => x.url === o.url); o.data = p?.data || ''; }
      delete w.kariera; wyn.push(w); console.log(`${w.ok ? 'OK ' : 'NIE'} ${f.nazwa} | stron ${w.odwiedzone || 0}, kandydatów ${w.kandydatow || 0}${w.mapa ? ', mapa ' + w.mapa : ''}, ofert ${w.oferty.length} ${w.stan}`); }
  }));
  await b.close(); const kol = F.map(f => wyn.find(w => w.nazwa === f.nazwa)).filter(Boolean);
  if (!TYLKO || TYLKO.test('EURES')) { // publiczna baza europejska; awaria: poprzednie oferty zostają najwyżej 7 dni
    let e; try { const w = await require('./eures.js')(miasta, DZIS); e = w.firmy; console.log(`OK  EURES | sprawdzone ${w.sprawdzone}, ofert ${e.reduce((a, f) => a + f.oferty.length, 0)}`); }
    catch (x) { e = st.firmy.filter(f => f.zrodlo === 'EURES' && wiek(f.ostatnio) < 7); console.log('NIE EURES', x.message); }
    const klucz = n => n.toLowerCase().replace(/\s*\([^)]*\)$/, '').trim();
    for (const f of e) { const w = kol.find(k => klucz(k.nazwa) === klucz(f.nazwa)); if (!w) kol.push(f); else { const t = new Set(w.oferty.map(o => o.tytul.toLowerCase())); w.oferty.push(...f.oferty.filter(o => !t.has(o.tytul.toLowerCase()))); w.ok = true; w.ostatnio = w.ostatnio || DZIS; } }
  }
  if (!TYLKO || TYLKO.test('MAILE')) try { // oferty z powiadomień: tytuł, firma, miasto i link do portalu; znikają po 21 dniach, bo portali nie czytamy
    const ADR = [[/^https:\/\/www\.pracuj\.pl\/praca\/[^?#\s"'<>]+,oferta,\d+$/, 'Pracuj.pl'], [/^https:\/\/www\.linkedin\.com\/jobs\/view\/\d+\/?$/, 'LinkedIn']]; let n = 0;
    const kl = n => n.toLowerCase().replace(/\s*\([^)]*\)$/, '').trim(), mam = new Set(kol.flatMap(f => f.oferty.map(o => kl(f.nazwa) + '|' + o.tytul.toLowerCase())));
    for (const o of JSON.parse(fs.readFileSync(path.join(__dirname, 'z-maili.json'), 'utf8')).oferty) {
      const a = ADR.find(([r]) => r.test(o.url)), k = kl(o.firma) + '|' + o.tytul.toLowerCase(); if (!a || !(wiek(o.data) <= 21) || mam.has(k)) continue; mam.add(k); n++;
      const nazwa = `${o.firma} (${a[1]})`; // jak przy Jooble: firma z działającą stroną dostaje ofertę do swojej listy, inaczej serwer pominąłby drugi wpis tej samej firmy
      let f = kol.find(x => x.ok && !/\((Pracuj\.pl|LinkedIn)\)$/.test(x.nazwa) && kl(x.nazwa) === kl(o.firma)) || kol.find(x => x.nazwa === nazwa); if (!f) kol.push(f = { nazwa, stan: '', zrodlo: 'powiadomienia', oferty: [], ok: true, ostatnio: DZIS });
      f.oferty.push({ tytul: o.tytul, url: o.url, miasta: o.miasta, data: o.data, inne: false, widziana: DZIS });
    }
    console.log('OK  powiadomienia | ofert', n);
  } catch (x) { console.log('NIE powiadomienia', x.message); }
  if (!TYLKO || TYLKO.test('JOOBLE')) try { // oferty z API Jooble (zbiera je jooble.js); ta sama oferta ze strony firmy ma pierwszeństwo
    const kl = n => n.toLowerCase().replace(/\s*\([^)]*\)$/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), mam = new Set(kol.flatMap(f => f.ok ? f.oferty.map(o => kl(f.nazwa) + '|' + kl(o.tytul)) : [])), J = JSON.parse(fs.readFileSync(path.join(__dirname, 'oferty-jooble.json'), 'utf8')); let n = 0;
    if (wiek(J.zaktualizowano) < 7) for (const o of J.oferty) { const k = kl(o.firma) + '|' + kl(o.tytul); if (!/^https:\/\/([\w-]+\.)?jooble\.org\//.test(o.url) || mam.has(k) || !(wiek(o.data) <= 60)) continue; mam.add(k); n++;
      const nazwa = `${o.firma} (Jooble)`; // firma z działającą stroną: oferta dochodzi do jej listy, bo serwer rozpoznaje firmy po nazwie
      let f = kol.find(x => x.ok && x.zrodlo !== 'Jooble' && !/\((Pracuj\.pl|LinkedIn)\)$/.test(x.nazwa) && kl(x.nazwa) === kl(o.firma)) || kol.find(x => x.nazwa === nazwa); if (!f) kol.push(f = { nazwa, stan: '', zrodlo: 'Jooble', oferty: [], ok: true, ostatnio: DZIS });
      f.oferty.push({ tytul: o.tytul, url: o.url, miasta: miasta(o.miejsce), data: o.data, inne: !!o.inne, zdalna: !!o.zdalna, widziana: DZIS }); }
    console.log('OK  Jooble | ofert', n);
  } catch (x) { console.log('NIE Jooble', x.message); }
  // ta sama oferta u kilku firm z grupy: zostaje u właściciela (firmy z polem swiat mają pierwszeństwo)
  const bylo = new Set(), sw = new Set(F.filter(f => f.swiat).map(f => f.nazwa));
  for (const w of [...kol].sort((a, b) => sw.has(b.nazwa) - sw.has(a.nazwa))) w.oferty = w.oferty.filter(o => !bylo.has(o.url) && bylo.add(o.url));
  fs.writeFileSync(WYJ, JSON.stringify({ zaktualizowano: new Date().toISOString(), ofert: kol.reduce((a, w) => a + w.oferty.length, 0), firmy: kol }, null, 1) + '\n');
  console.log('RAZEM ofert:', kol.reduce((a, w) => a + w.oferty.length, 0), 'firm z ofertami:', kol.filter(w => w.oferty.length).length, 'nie odpowiada:', kol.filter(w => !w.ok).length);
})();
