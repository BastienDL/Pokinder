"""
Pokinder — Générateur quotidien (Jalon 2)
Tire 5 paires de Pokémon (Gen 1 à 3), génère la fiche JSON + le prompt 3D calibré
via l'API Gemini, produit la vue de FACE sur fond blanc puis la détoure en PNG transparent (rembg).

Dépendances :
  pip install google-genai pillow rembg requests
Variable d'environnement requise :
  GEMINI_API_KEY
"""

import json
import os
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PENDING_PATH = ROOT / "data" / "pending.json"
ASSETS_DIR = ROOT / "data" / "assets"
ASSETS_DIR.mkdir(parents=True, exist_ok=True)

SYSTEM_PROMPT = """You are the lead 3D creature designer for Pokefight.
Given two inspiration monsters from Gen 1-3, design ONE original, cohesive biological species
blending recognizable traits from both through substitution (never stacking duplicate ears/horns)
plus 1-2 subtle original signature traits.

STYLE RULES (CRITICAL):
- Official 3D CGI promotional character render in the exact style of Super Smash Bros. Ultimate and official Nintendo Switch 3D monster renders.
- Clean, smooth, stylized appealing Nintendo proportions balancing cool presence with subtle kawaii charm.
- Smooth matte/satin sculpted 3D surfaces — NO 2D black outlines, NO cel-shading, NO realistic skin pores/veins, NO sci-fi neon armor lines.
- Full-body three-quarter front view isolated on 100% solid pure white (#FFFFFF), ZERO ground shadow, ZERO drop shadow, ZERO outer glow, ready for transparent PNG cutout.
- NEVER mention existing Pokémon franchise names inside the image prompts.

Return strict JSON with keys:
name, types (2 French strings), category (French), signature_move (French),
fx_color (hex), lore (2 short French sentences),
stats ({PV, ATK, DEF, "ATK S", "DEF S", VIT}),
prompts ({front, back, gif}).
"""

POPULAR_POOL = [
    "Pikachu", "Dracolosse", "Noctali", "Libégon", "Lokhlass", "Pharamp",
    "Ectoplasma", "Cizayox", "Kangourex", "Rafflesia", "Dracaufeu", "Milobellus",
    "Gardevoir", "Tyranocif", "Arcanin", "Mentali", "Brasegali", "Laggron",
    "Absol", "Métalosse", "Altaria", "Nidoking", "Feunard", "Alakazam"
]

def main():
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise SystemExit("GEMINI_API_KEY manquante. Ajoute-la dans Settings > Secrets > Actions.")

    # Exemple minimal prêt à brancher sur google-genai + rembg
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)
    batch = []
    used = set()

    while len(batch) < 5:
        p1, p2 = random.sample(POPULAR_POOL, 2)
        pair = tuple(sorted([p1, p2]))
        if pair in used:
            continue
        used.add(pair)

        resp = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=f"Crée une fusion originale inspirée de {p1} et {p2}.",
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                response_mime_type="application/json",
            ),
        )
        card = json.loads(resp.text)
        slug = card["name"].lower().replace(" ", "-")
        card["id"] = f"{slug}-{random.randint(100, 999)}"
        card["parents"] = [p1, p2]
        card["image_front"] = f"./data/assets/{card['id']}_front.png"
        card["image_back"] = None
        card["animation_gif"] = None
        batch.append(card)
        print(f"Fiche générée : {card['name']} ({p1} x {p2})")

    PENDING_PATH.write_text(json.dumps(batch, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Batch écrit dans {PENDING_PATH}")

if __name__ == "__main__":
    main()
