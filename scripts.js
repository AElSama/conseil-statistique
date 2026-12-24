{
const $ = id => document.getElementById(id);
const nb = (x, d = 0) => x.toLocaleString('fr-FR', {minimumFractionDigits: d, maximumFractionDigits: d});
const pc = (x, d = 1) => nb(100 * x, d) + ' %';
const Z = 1.959964;
const somme = t => t.reduce((a, b) => a + b, 0);
const borne = (x, a, b) => Math.min(b, Math.max(a, x));

// Conserve les saisies si la page se recharge (dans cet onglet seulement).
const champs = [...document.querySelectorAll('input,select,textarea:not([readonly])')];
const coche = c => c.type === 'checkbox';
try {
  const s = JSON.parse(sessionStorage.getItem('saisies') || '{}');
  for (const c of champs) if (c.id in s) coche(c) ? c.checked = s[c.id] : c.value = s[c.id];
} catch {}
addEventListener('input', () => {
  try { sessionStorage.setItem('saisies', JSON.stringify(Object.fromEntries(champs.map(c => [c.id, coche(c) ? c.checked : c.value])))); } catch {}
});

// Intervalle sur un axe horizontal allant de a à b.
function axe(p, d, a, b, repere, texte) {
  const x = v => borne(100 * (v - a) / (b - a), 0, 100);
  return `<i style="left:${x(p - d)}%;width:${x(p + d) - x(p - d)}%"></i><span style="left:${x(repere)}%"></span><b style="left:${x(p)}%"></b><em style="left:${x(repere)}%">${texte}</em>`;
}

// ---------- Carte et tirage ----------
const foyers = TERRITOIRE.foyers, vrai = somme(foyers.map(f => f[2])) / foyers.length;
const rond = (f, r) => `M${f[0] - r} ${f[1]}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
$('carte').innerHTML = TERRITOIRE.courbes.map((d, i) => `<path class="courbe${i ? '' : ' cote'}" d="${d}"/>`).join('')
  + `<path class="tous" d="${foyers.map(f => rond(f, 2)).join('')}"/><path class="non" id="c-non"/><path class="oui" id="c-oui"/>`;
let tirages = 0, justes = 0;
function tirer() {
  const n = +$('taille').value, t = foyers.slice();
  for (let i = 0; i < n; i++) { const j = i + Math.floor(Math.random() * (t.length - i)); [t[i], t[j]] = [t[j], t[i]]; }
  const e = t.slice(0, n), p = somme(e.map(f => f[2])) / n;
  const d = Z * Math.sqrt(p * (1 - p) / (n - 1) * (1 - n / foyers.length));
  tirages++; if (Math.abs(p - vrai) <= d) justes++;
  $('c-oui').setAttribute('d', e.filter(f => f[2]).map(f => rond(f, 5)).join(''));
  $('c-non').setAttribute('d', e.filter(f => !f[2]).map(f => rond(f, 4)).join(''));
  $('hero-axe').innerHTML = axe(p, d, .3, .75, vrai, `Vraie valeur : ${pc(vrai)}`);
  $('hero-texte').innerHTML = `<strong>Estimation : ${pc(p, 0)} de foyers favorables, à ${nb(100 * d, 0)} points près.</strong> `
    + (tirages === 1 ? `L'intervalle à 95 % ${justes ? 'contient' : 'manque'} la vraie valeur.` : `Sur ${tirages} tirages, ${justes} intervalle${justes > 1 ? 's' : ''} à 95 % contien${justes > 1 ? 'nent' : 't'} la vraie valeur.`);
}
const taille = () => { $('taille-v').textContent = $('taille').value; tirages = justes = 0; tirer(); };
$('taille').addEventListener('input', taille);
$('tirer').addEventListener('click', tirer);

// ---------- Graphique en courbes, avec lecture au survol ----------
function courbes(svg, o) {
  const boite = svg.parentNode, l = svg.clientWidth, h = 300, g = 46, dr = o.droite, ht = 18, b = 30;
  if (!l) return;
  const n = o.x.length, X = i => g + (l - g - dr) * (o.x[i] - o.x[0]) / (o.x[n - 1] - o.x[0]);
  const Y = v => h - b - (h - b - ht) * v / o.max;
  let s = '';
  for (let k = 0; k <= 4; k++) { const v = o.max * k / 4;
    s += `<line x1="${g}" x2="${l - dr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--trait)"/><text x="${g - 8}" y="${Y(v) + 5}" text-anchor="end">${o.fy(v)}</text>`; }
  o.reperes.forEach(i => { if (l > 480 || o.reperes.indexOf(i) % 2 === 0) s += `<text x="${X(i)}" y="${h - 6}" text-anchor="middle">${o.fx(i)}</text>`; });
  for (const c of o.series) {
    let d = '', pose = false;
    c.y.forEach((v, i) => { if (v == null) { pose = false; return; } d += `${pose ? 'L' : 'M'}${X(i)} ${Y(v)}`; pose = true; });
    s += `<path d="${d}" fill="none" stroke="var(--${c.couleur})" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (c.nom) s += `<text class="fort" x="${l - dr + 8}" y="${Y(c.y[n - 1]) + 5 + (c.dy || 0)}">${c.nom}</text>`;
  }
  if (o.trou != null) s += `<text class="fort" x="${X(o.trou)}" y="${Y(0) - 10}" text-anchor="middle">relevé manquant</text><line x1="${X(o.trou)}" x2="${X(o.trou)}" y1="${Y(0) - 28}" y2="${ht}" stroke="var(--doux)" stroke-dasharray="3 4"/>`;
  if (o.point) { const [i, v, t] = o.point; s += `<circle cx="${X(i)}" cy="${Y(v)}" r="7" fill="var(--rose)" stroke="var(--terre)" stroke-width="2"/><text class="fort" x="${X(i) + 12}" y="${Y(v) - 10}">${t}</text>`; }
  svg.innerHTML = s + `<line class="vise" y1="${ht}" y2="${h - b}" stroke="var(--encre)" visibility="hidden"/>`;
  let bulle = boite.querySelector('.bulle');
  if (!bulle) { bulle = document.createElement('div'); bulle.className = 'bulle'; bulle.hidden = true; boite.append(bulle); }
  const vise = svg.querySelector('.vise');
  svg.onpointermove = e => {
    const px = e.clientX - svg.getBoundingClientRect().left;
    let i = 0; for (let k = 1; k < n; k++) if (Math.abs(X(k) - px) < Math.abs(X(i) - px)) i = k;
    vise.setAttribute('x1', X(i)); vise.setAttribute('x2', X(i)); vise.setAttribute('visibility', 'visible');
    bulle.innerHTML = o.bulle(i); bulle.hidden = false;
    bulle.style.left = borne(X(i) + 12, 0, l - bulle.offsetWidth) + 'px';
  };
  svg.onpointerleave = () => { bulle.hidden = true; vise.setAttribute('visibility', 'hidden'); };
}

// ---------- Plan de sondage ----------
const valide = (id, defaut) => { const c = $(id), v = parseFloat(c.value); return Number.isFinite(v) ? borne(v, +c.min, +c.max) : defaut; };
function sondage() {
  const N = Math.round(valide('s-pop', 8000)), e = valide('s-marge', 4) / 100, z = +$('s-conf').value, taux = valide('s-taux', 30) / 100;
  const n0 = z * z * .25 / (e * e), n = Math.min(N, Math.ceil(n0 / (1 + (n0 - 1) / N) - 1e-9)), inv = Math.ceil(n / taux - 1e-9);
  $('s-n').textContent = nb(n);
  $('s-texte').textContent = inv > N
    ? `Il faudrait inviter ${nb(inv)} personnes, plus que la population de ${nb(N)}. Il faut accepter une marge plus large, ou améliorer le taux de réponse par des relances.`
    : `Avec ${nb(100 * taux)} % de réponses, il faut inviter ${nb(inv)} personnes sur ${nb(N)}.`;
  const marge = m => 100 * z * Math.sqrt(.25 / m * Math.max(0, (N - m) / (N - 1)));
  const fin = Math.min(N, Math.ceil(n * 2.2 / 200) * 200);
  const x = Array.from({length: 79}, (_, i) => fin * (i + 2) / 80);
  let ip = 0; x.forEach((v, i) => { if (Math.abs(v - n) < Math.abs(x[ip] - n)) ip = i; });
  x[ip] = n;
  courbes($('s-graphe'), {x, droite: 20, max: Math.ceil(marge(x[0]) / 4) * 4, fy: v => nb(v), fx: i => nb(x[i]), reperes: [18, 38, 58, 78],
    series: [{y: x.map(marge), couleur: 'brun'}], point: [ip, marge(n), `${nb(n)} réponses, ± ${nb(marge(n), 1)}`],
    bulle: i => `${nb(x[i])} réponses<br>± ${nb(marge(x[i]), 1)} points`});
}
['s-pop', 's-marge', 's-conf', 's-taux'].forEach(i => $(i).addEventListener('input', sondage));

// ---------- Enquête redressée ----------
function enquete() {
  const {ages, visites, effectifs: n, favorables: y, margeAge, margeVisite} = ENQUETE;
  const T = somme(n.flat()), A = [0, 1, 2, 3], V = [0, 1], w = A.map(() => [1, 1]);
  const parAge = $('e-age').checked, parVis = $('e-vis').checked;
  for (let k = 0; k < 200; k++) {
    if (parAge) A.forEach(a => { const r = margeAge[a] * T / somme(V.map(v => w[a][v] * n[a][v])); V.forEach(v => w[a][v] *= r); });
    if (parVis) V.forEach(v => { const r = margeVisite[v] * T / somme(A.map(a => w[a][v] * n[a][v])); A.forEach(a => w[a][v] *= r); });
  }
  const tot = f => somme(A.flatMap(a => V.map(v => f(a, v))));
  const p0 = tot((a, v) => y[a][v]) / T, sw = tot((a, v) => w[a][v] * n[a][v]);
  const p1 = tot((a, v) => w[a][v] * y[a][v]) / sw, neff = sw * sw / tot((a, v) => w[a][v] ** 2 * n[a][v]);
  const demi = (p, m) => Z * Math.sqrt(p * (1 - p) / m), d0 = demi(p0, T), d1 = demi(p1, neff);
  const avis = (p, d) => p - d > .5 ? 'une majorité est favorable' : p + d < .5 ? 'une minorité est favorable' : 'on ne peut pas trancher';
  $('e-p').textContent = pc(p1);
  $('e-texte').textContent = parAge || parVis
    ? `Réponses brutes : ${pc(p0)}, ${avis(p0, d0)}. Après redressement : ${avis(p1, d1)}, avec un intervalle de ${pc(p1 - d1)} à ${pc(p1 + d1)}.`
    : `Sans redressement, ce sont les réponses brutes : ${avis(p0, d0)}. Or les répondants ne ressemblent pas aux usagers.`;
  $('e-inter').innerHTML = `<span>Brut</span><div class="axe brut">${axe(p0, d0, .35, .7, .5, '')}</div><span>Redressé</span><div class="axe">${axe(p1, d1, .35, .7, .5, 'Seuil de 50 %')}</div>`;
  const barre = (r, c) => `<span><i class="${c}" style="width:calc((100% - 4em)*${r / .75})"></i>${pc(r, 0)}</span>`;
  const ligne = (t, r, q) => `<b>${t}</b><div>${barre(r, 'brun')}${barre(q, 'rose')}</div>`;
  $('e-barres').innerHTML = ages.map((t, a) => ligne(t, somme(n[a]) / T, margeAge[a])).join('')
    + visites.map((t, v) => ligne(t, somme(A.map(a => n[a][v])) / T, margeVisite[v])).join('');
  $('e-poids').innerHTML = ages.map((t, a) => `<tr><td>${t}</td><td>${nb(w[a][0], 2)}</td><td>${nb(w[a][1], 2)}</td></tr>`).join('');
}
['e-age', 'e-vis'].forEach(i => $(i).addEventListener('change', enquete));

// ---------- Tableau de bord ----------
const mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const court = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
function suivi() {
  const site = $('t-site').value, mes = $('t-mes').value, nom = mes === 'visites' ? 'visites' : 'prêts';
  const s = (site ? [site] : Object.keys(SUIVI)).map(k => SUIVI[k][mes]);
  const total = Array.from({length: 24}, (_, i) => s.some(x => x[i] == null) ? null : somme(s.map(x => x[i])));
  const a = total.slice(0, 12), b = total.slice(12), ok = mois.map((_, m) => m).filter(m => a[m] != null && b[m] != null);
  const sa = somme(ok.map(m => a[m])), sb = somme(ok.map(m => b[m])), evo = sb / sa - 1, trou = total.indexOf(null);
  $('t-evo').textContent = (evo > 0 ? '+' : evo < 0 ? '−' : '') + pc(Math.abs(evo));
  $('t-quoi').textContent = `de ${nom} en 2025`;
  $('t-texte').textContent = `De ${nb(sa)} à ${nb(sb)} ${nom}, sur ${ok.length} mois comparables. `
    + (trou < 0 ? 'Tous les relevés sont présents.' : `Le relevé de ${mois[trou % 12]} ${trou < 12 ? 2024 : 2025} manque${site ? '' : ' pour un site'} : ce mois est écarté des deux années, sinon l'évolution serait fausse.`);
  $('t-titre').textContent = `${mes === 'visites' ? 'Visites' : 'Prêts'} par mois, ${site ? 'site ' + site : 'tous les sites'}`;
  const pas = [500, 1000, 2000, 2500, 5000, 10000].find(p => p * 4 >= Math.max(...total)), proche = Math.abs(a[11] - b[11]) / (pas * 4) < .08;
  const val = v => v == null ? 'manquant' : nb(v);
  courbes($('t-graphe'), {x: mois.map((_, i) => i), droite: 48, max: pas * 4, fy: v => nb(v), fx: i => court[i], reperes: mois.map((_, i) => i), trou: trou < 0 ? null : trou % 12,
    series: [{y: a, couleur: 'brun', nom: '2024', dy: proche ? (a[11] > b[11] ? -9 : 9) : 0}, {y: b, couleur: 'rose', nom: '2025', dy: proche ? (a[11] > b[11] ? 9 : -9) : 0}],
    bulle: i => `<b>${mois[i]}</b><br>2024 : ${val(a[i])}<br>2025 : ${val(b[i])}`});
  $('t-table').innerHTML = mois.map((t, i) => `<tr><td>${t}</td><td>${val(a[i])}</td><td>${val(b[i])}</td></tr>`).join('');
}
['t-site', 't-mes'].forEach(i => $(i).addEventListener('change', suivi));

// ---------- Message de contact ----------
$('besoin').addEventListener('submit', async e => {
  e.preventDefault();
  const v = id => $(id).value.trim() || 'à préciser', m = $('b-message');
  m.value = `Bonjour,\n\nQuestion à trancher : ${v('b-question')}\nDonnées disponibles : ${v('b-donnees')}\nDate limite : ${v('b-date')}\n\nCordialement,`;
  m.hidden = false;
  try { await navigator.clipboard.writeText(m.value); $('b-etat').textContent = 'Message copié. Il reste à l\'envoyer par e-mail.'; }
  catch { m.focus(); m.select(); $('b-etat').textContent = 'La copie automatique est bloquée : copiez le texte ci-dessous.'; }
});

taille(); enquete();
const ro = new ResizeObserver(() => { sondage(); suivi(); });
ro.observe($('s-graphe'));
}
