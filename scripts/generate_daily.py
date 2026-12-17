"""
Pokinder — Générateur de batch quotidien (Jalon 2)
Usage :
  python scripts/generate_daily.py --count 5
  python scripts/generate_daily.py --count 1 --append
"""

from __future__ import annotations

import argparse
import random
import time

from pokinder_core import (
    APPROVED_PATH,
    ASSETS_DIR,
    HISTORY_PATH,
    PENDING_PATH,
    POPULAR_GEN1_3,
    design_fusion_spec,
    generate_front_png,
    load_json,
    save_json,
    slugify,
)


def collect_used_pairs() -> set[tuple[str, str]]:
    used: set[tuple[str, str]] = set()
    for path in (PENDING_PATH, APPROVED_PATH, HISTORY_PATH):
        items = load_json(path, [])
        if isinstance(items, list):
            for it in items:
                parents = it.get("parents") if isinstance(it, dict) else None
                if isinstance(parents, list) and len(parents) == 2:
                    used.add(tuple(sorted([str(parents[0]), str(parents[1])])))
    return used


def pick_unique_pairs(count: int, used: set[tuple[str, str]]) -> list[tuple[tuple[str, str, int], tuple[str, str, int]]]:
    chosen = []
    attempts = 0
    while len(chosen) < count and attempts < 500:
        attempts += 1
        a, b = random.sample(POPULAR_GEN1_3, 2)
        key = tuple(sorted([a[0], b[0]]))
        if key in used:
            continue
        used.add(key)
        chosen.append((a, b))
    return chosen


def main() -> None:
    parser = argparse.ArgumentParser(description="Génère les fusions quotidiennes Pokinder.")
    parser.add_argument("--count", type=int, default=5, help="Nombre de fusions à générer (défaut: 5)")
    parser.add_argument("--append", action="store_true", help="Ajoute au batch existant au lieu de le remplacer")
    args = parser.parse_args()

    count = max(1, min(args.count, 10))
    used_pairs = collect_used_pairs()
    pairs = pick_unique_pairs(count, used_pairs)

    if not pairs:
        raise SystemExit("Aucune nouvelle paire disponible dans le pool.")

    existing_pending = load_json(PENDING_PATH, []) if args.append else []
    generated: list[dict] = []

    for idx, (p1, p2) in enumerate(pairs, start=1):
        print(f"\n=== [{idx}/{len(pairs)}] Fusion : {p1[0]} x {p2[0]} ===")
        try:
            spec = design_fusion_spec(p1, p2)
            uid = f"{slugify(spec['name'])}-{int(time.time()) % 100000}-{random.randint(10, 99)}"
            front_filename = f"{uid}_front.png"
            front_path = ASSETS_DIR / front_filename

            print(f"  -> Nom inventé : {spec['name']} ({' / '.join(spec.get('types', []))})")
            print(f"  -> Génération PNG 3D transparent : {front_filename}...")
            generate_front_png(spec["prompts"]["front"], front_path)

            card = {
                "id": uid,
                "name": spec["name"],
                "parents": spec["parents"],
                "types": spec["types"],
                "category": spec["category"],
                "signature_move": spec["signature_move"],
                "fx_color": spec.get("fx_color", "#38bdf8"),
                "lore": spec.get("lore", ""),
                "stats": spec["stats"],
                "image_front": f"./data/assets/{front_filename}",
                "image_back": None,
                "animation_gif": None,
                "prompts": spec["prompts"],
                "created_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            }
            generated.append(card)
            print(f"  [OK] {card['name']} prêt pour Pokinder !")
        except Exception as exc:
            print(f"  [ERREUR] Échec pour {p1[0]} x {p2[0]} : {exc}")

    if not generated:
        raise SystemExit("Aucune créature n'a pu être générée — vérifie GEMINI_API_KEY et les logs.")

    final_pending = generated + existing_pending if args.append else generated
    save_json(PENDING_PATH, final_pending)
    print(f"\nTerminé : {len(generated)} créature(s) enregistrée(s) dans {PENDING_PATH}.")


if __name__ == "__main__":
    main()
