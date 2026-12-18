"""
Pokinder — Générateur de batch quotidien (V4)
- Sauvegarde les 12 attaques cohérentes (PokéAPI + Gemini)
- Archive automatiquement les créatures non swipées de l'ancien pending.json dans history.json
  avant de le remplacer, afin qu'AUCUNE créature générée ne soit jamais perdue.
"""

from __future__ import annotations

import argparse
import random
import time
from pathlib import Path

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


def archive_previous_pending(old_pending: list[dict]) -> None:
    """Conserve les anciennes cartes non swipées dans history.json pour qu'elles restent visibles dans Matchs."""
    if not old_pending:
        return
    history = load_json(HISTORY_PATH, [])
    approved = load_json(APPROVED_PATH, [])
    known_ids = {x.get("id") for x in history if isinstance(x, dict)} | {
        x.get("id") for x in approved if isinstance(x, dict)
    }
    added = 0
    for item in old_pending:
        if isinstance(item, dict) and item.get("id") and item["id"] not in known_ids:
            history.insert(0, {**item, "status": item.get("status") or "pending"})
            added += 1
    if added:
        save_json(HISTORY_PATH, history[:500])
        print(f"[Archive] {added} ancienne(s) créature(s) de pending.json sauvegardée(s) dans history.json.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Génère les fusions quotidiennes Pokinder.")
    parser.add_argument("--count", type=int, default=3, help="Nombre de fusions à générer (défaut: 3, max: 3)")
    parser.add_argument("--append", action="store_true", help="Ajoute au batch existant au lieu de le remplacer")
    args = parser.parse_args()

    daily_cache = Path("/tmp/pokinder_daily_generated.json")
    existing_pending = load_json(PENDING_PATH, [])
    if daily_cache.exists():
        cached = load_json(daily_cache, [])
        if isinstance(cached, list) and cached:
            if not args.append:
                archive_previous_pending(existing_pending)
            known = {x.get("id") for x in existing_pending if isinstance(x, dict)}
            final_pending = [c for c in cached if c.get("id") not in known] + existing_pending if args.append else cached
            save_json(PENDING_PATH, final_pending)
            print(f"[Pokinder] Ré-application propre de {len(cached)} créature(s) en cache sur {PENDING_PATH}.")
            return

    count = max(1, min(args.count, 3))
    used_pairs = collect_used_pairs()
    pairs = pick_unique_pairs(count, used_pairs)

    if not pairs:
        raise SystemExit("Aucune nouvelle paire disponible dans le pool.")

    existing_pending = load_json(PENDING_PATH, [])
    if not args.append:
        archive_previous_pending(existing_pending)

    generated: list[dict] = []

    for idx, (p1, p2) in enumerate(pairs, start=1):
        print(f"\n=== [{idx}/{len(pairs)}] Fusion : {p1[0]} x {p2[0]} ===")
        try:
            spec = design_fusion_spec(p1, p2)
            uid = f"{slugify(spec['name'])}-{int(time.time()) % 100000}-{random.randint(10, 99)}"
            front_filename = f"{uid}_front.png"
            front_path = ASSETS_DIR / front_filename

            print(f"  -> Nom inventé : {spec['name']} ({' / '.join(spec.get('types', []))})")
            print(f"  -> Attaques générées : {len(spec.get('moves', []))}")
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
                "moves": spec.get("moves", []),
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
        raise SystemExit("Aucune créature n'a pu être générée — vérifie FAL_KEY / GEMINI_API_KEY, IMAGE_PROVIDER et les logs.")

    save_json(daily_cache, generated)
    final_pending = generated + existing_pending if args.append else generated
    save_json(PENDING_PATH, final_pending)
    print(f"\nTerminé : {len(generated)} créature(s) enregistrée(s) dans {PENDING_PATH}.")


if __name__ == "__main__":
    main()
