// EURES: publiczna europejska baza ofert, zawiera też oferty polskich urzędów pracy. Zwraca pracodawców z ofertami z badań klinicznych.
const ADRES = 'https://europa.eu/eures/api/jv-searchengine/public/jv-search/search';
const SZUKAJ = [['badań klinicznych', 3], ['badania kliniczne', 2], ['badaniach klinicznych', 2], ['clinical trial', 3], ['clinical research', 2], ['pharmacovigilance', 1], ['farmakoterapii bezpieczeństwo leków', 1], ['GCP', 1], ['biostatystyk', 1]];
const PASUJE = /badani\p{L}*\s+klinicz\p{L}*|badań\s+klinicz\p{L}*|clinical (trial|research|stud|data|operation|project)\p{L}*|pharmacovigil\p{L}*|farmakowigil\p{L}*|biostat\p{L}*|\bGCP\b/iu; // w tytule
const WOJ = { PL21: 'małopolskie', PL22: 'śląskie', PL41: 'wielkopolskie', PL42: 'zachodniopomorskie', PL43: 'lubuskie', PL51: 'dolnośląskie', PL52: 'opolskie', PL61: 'kujawsko-pomorskie', PL62: 'warmińsko-mazurskie', PL63: 'pomorskie', PL71: 'łódzkie', PL72: 'świętokrzyskie', PL81: 'lubelskie', PL82: 'podkarpackie', PL84: 'podlaskie', PL91: 'mazowieckie', PL92: 'mazowieckie', PL9: 'mazowieckie' };
const MALE = /^(w|we|i|z|ze|im|na|do|dla|przy|oraz|sp|s|a|o)$/iu;
const ladnie = s => s !== s.toUpperCase() ? s : s.toLowerCase().replace(/\p{L}+/gu, (w, i) => i && MALE.test(w) ? w : w[0].toUpperCase() + w.slice(1));
const firma = s => ladnie(s.replace(/["„”]/g, '').replace(/\s+/g, ' ').trim()).replace(/\s+(spółka z ograniczoną odpowiedzialnością|spółka akcyjna|spółka komandytowa|sp\.? ?z ?o\.? ?o\.?|s\.a\.)\s*$/iu, '').slice(0, 75);

async function strona(slowo, nr) {
  const r = await fetch(ADRES, { method: 'POST', signal: AbortSignal.timeout(25e3), headers: { 'Content-Type': 'application/json', 'User-Agent': 'CTEC-jobs/1.0 (+https://www.ct-ec.eu/jobs/)' }, body: JSON.stringify({
    resultsPerPage: 50, page: nr, sortSearch: 'BEST_MATCH', keywords: [{ keyword: slowo, specificSearchCode: 'EVERYWHERE' }], publicationPeriod: null, occupationUris: [], skillUris: [], requiredExperienceCodes: [], positionScheduleCodes: [], sectorCodes: [], educationAndQualificationLevelCodes: [], positionOfferingCodes: [], locationCodes: ['pl'], euresFlagCodes: [], otherBenefitsCodes: [], requiredLanguages: [], minNumberPost: null, sessionId: 'ctec', requestLanguage: 'pl' }) });
  if (!r.ok) throw new Error('HTTP ' + r.status); return (await r.json()).jvs || [];
}
module.exports = async (miasta, dzis) => {
  const zb = new Map();
  for (const [s, n] of SZUKAJ) for (let i = 1; i <= n; i++) { const j = await strona(s, i); j.forEach(x => zb.set(x.id, x)); await new Promise(r => setTimeout(r, 400)); if (j.length < 50) break; }
  const wyn = new Map();
  for (const j of zb.values()) {
    const tytul = String(j.title || '').replace(/\s+/g, ' ').replace(/\s*\((k\/m(\/n)?|m\/k|nr \d+|o)\)/giu, '').trim().slice(0, 190), e = String(j.employer?.name || '').trim(), P = j.locationMap?.PL, data = new Date(j.creationDate || 0).toISOString().slice(0, 10);
    if (!tytul || !e || !P || !PASUJE.test(tytul) || (Date.parse(dzis) - Date.parse(data)) / 864e5 > 120) continue;
    const nazwa = firma(e); let m = miasta(tytul + ' ' + e); if (!m.length) m = [...new Set(P.map(k => WOJ[k] || WOJ[String(k).slice(0, 4)]).filter(Boolean))].map(w => 'woj. ' + w);
    if (!wyn.has(nazwa)) wyn.set(nazwa, { nazwa, stan: '', zrodlo: 'EURES', oferty: [], ok: true, ostatnio: dzis });
    const f = wyn.get(nazwa); if (!f.oferty.some(o => o.tytul === tytul)) f.oferty.push({ tytul: tytul[0].toUpperCase() + tytul.slice(1), url: 'https://europa.eu/eures/portal/jv-se/jv-details/' + encodeURIComponent(j.id) + '?lang=pl', miasta: m, data, inne: Object.keys(j.locationMap).length > 1, widziana: dzis });
  }
  return { sprawdzone: zb.size, firmy: [...wyn.values()] };
};
