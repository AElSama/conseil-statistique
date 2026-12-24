"""Génère donnees.js : toutes les données fictives du site.

Aucune donnée réelle n'entre ici. La graine est fixée : relancer le script
redonne exactement le même fichier.

    pip install numpy contourpy
    python demos/generer_donnees.py
"""
import json
from pathlib import Path

import numpy as np
from contourpy import contour_generator

rng = np.random.default_rng(2027)
L, H = 1200, 720


# 1. Territoire imaginaire : une altitude, ses courbes de niveau, 1 500 foyers
def altitude(x, y):
    bosses = [(700, 330, 250, 190, 1.0), (930, 250, 130, 120, .62), (560, 520, 150, 100, .5),
              (860, 520, 150, 90, .48), (1080, 420, 80, 80, .28), (480, 250, 90, 80, .3)]
    z = sum(a * np.exp(-((x - cx) / sx) ** 2 - ((y - cy) / sy) ** 2) for cx, cy, sx, sy, a in bosses)
    return z + .035 * np.sin(x / 47) * np.cos(y / 39) + .02 * np.sin((x + y) / 23)


gx, gy = np.arange(0, L + 1, 8), np.arange(0, H + 1, 8)
grille = contour_generator(gx, gy, altitude(gx[None, :], gy[:, None]))
niveaux = [.22, .36, .5, .64, .78, .92, 1.06, 1.2]
courbes = ["".join("M" + "L".join(f"{x:.0f} {y:.0f}" for x, y in ligne) + "Z"
                   for ligne in grille.lines(n) if len(ligne) > 6) for n in niveaux]

foyers = []
while len(foyers) < 1500:
    x, y = rng.uniform(0, L), rng.uniform(0, H)
    z = float(altitude(x, y))
    if z > .27 and rng.random() < .35 + .5 * np.exp(-((z - .55) / .3) ** 2):
        favorable = rng.random() < 1 / (1 + np.exp(-(1.9 * (.72 - z) + (x - 760) / 420)))
        foyers.append([round(x), round(y), int(favorable)])

# 2. Enquête : 640 répondants, les plus âgés et les plus assidus répondent davantage
ages = ["15 à 29 ans", "30 à 44 ans", "45 à 59 ans", "60 ans et plus"]
visites = ["Au moins une visite par mois", "Moins souvent"]
effectifs = [[34, 52], [61, 62], [83, 59], [196, 93]]
proba = [[.74, .76], [.62, .66], [.45, .5], [.31, .36]]
favorables = [[int(rng.binomial(effectifs[a][v], proba[a][v])) for v in range(2)] for a in range(4)]
enquete = dict(ages=ages, visites=visites, effectifs=effectifs, favorables=favorables,
               margeAge=[.28, .27, .23, .22], margeVisite=[.35, .65], population=8000)

# 3. Suivi mensuel : 3 sites, 24 mois, deux relevés manquants (None)
saison = np.array([1.05, 1.02, 1.08, 1.0, .95, .88, .62, .45, 1.06, 1.14, 1.12, .93])
sites = {"Centre": (9200, 1.05), "Gare": (4100, 1.16), "Plateau": (2600, .93)}
suivi = {}
for nom, (base, evolution) in sites.items():
    v, p = [], []
    for annee in range(2):
        for m in range(12):
            t = base * saison[m] * (1 + (evolution - 1) * annee) * rng.normal(1, .035)
            v.append(int(round(t, -1)))
            p.append(int(round(t * rng.normal(1.42 - .06 * annee, .04), -1)))
    suivi[nom] = dict(visites=v, prets=p)
suivi["Gare"]["visites"][17] = None      # juin 2025 : compteur d'entrées en panne
suivi["Plateau"]["prets"][2] = None      # mars 2024 : export non transmis

sortie = Path(__file__).resolve().parent.parent / "donnees.js"
sortie.write_text(
    "// Fichier généré par demos/generer_donnees.py. Données entièrement fictives.\n"
    + "".join(f"const {n} = {json.dumps(d, ensure_ascii=False, separators=(',', ':'))};\n" for n, d in
              [("TERRITOIRE", dict(courbes=courbes, foyers=foyers)), ("ENQUETE", enquete), ("SUIVI", suivi)]),
    encoding="utf-8")
