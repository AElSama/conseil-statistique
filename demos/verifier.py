"""Recalcule en Python les chiffres affichés par défaut sur le site (scripts.js les calcule en JavaScript)."""
import json
import math
from pathlib import Path

import numpy as np

lignes = (Path(__file__).resolve().parent.parent / "donnees.js").read_text(encoding="utf-8").splitlines()
D = {l.split()[1]: json.loads(l.split(" = ", 1)[1].rstrip(";")) for l in lignes if l.startswith("const")}

f = np.array(D["TERRITOIRE"]["foyers"])
print(f"Territoire : {len(f)} foyers, {f[:, 2].mean():.1%} favorables")

N, e, z, p = 8000, .04, 1.959964, .5
n0 = z * z * p * (1 - p) / e ** 2
n = math.ceil(n0 / (1 + (n0 - 1) / N))
print(f"Plan : {n} réponses, {math.ceil(n / .3)} personnes à inviter")

E = D["ENQUETE"]
n, y = np.array(E["effectifs"], float), np.array(E["favorables"], float)
brut = y.sum() / n.sum()
w = np.ones((4, 2))
for _ in range(500):
    w *= (np.array(E["margeAge"]) * n.sum() / (w * n).sum(1))[:, None]
    w *= (np.array(E["margeVisite"]) * n.sum() / (w * n).sum(0))[None, :]
red = (w * y).sum() / (w * n).sum()
neff = (w * n).sum() ** 2 / (w * w * n).sum()
for nom, q, m in (("brut", brut, n.sum()), ("redressé", red, neff)):
    d = z * math.sqrt(q * (1 - q) / m)
    print(f"Enquête {nom} : {q:.1%} [{q-d:.1%} ; {q+d:.1%}], n efficace {m:.0f}")
print(f"Poids de {w.min():.2f} à {w.max():.2f}")

for mesure in ("visites", "prets"):
    s = [D["SUIVI"][k][mesure] for k in D["SUIVI"]]
    mois = [m for m in range(12) if all(x[m] is not None and x[m + 12] is not None for x in s)]
    a, b = (sum(x[m + k] for x in s for m in mois) for k in (0, 12))
    print(f"Suivi {mesure} : {len(mois)} mois comparables, {a} puis {b}, {b/a-1:+.1%}")
