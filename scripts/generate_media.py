"""
Pokinder — Traitement des événements mobile (GitHub Actions repository_dispatch)
v5 :
  - pokinder_generate_back / pokinder_generate_gif
  - pokinder_approve / pokinder_reject (bascule Like <-> Dislike)
  - pokinder_generate_custom : lance une fusion aléatoire ou ciblée (2 parents choisis) depuis l'appli
  - pokinder_update_card : sauvegarde les modifications rapides (nom, catégorie, lore, stats, attaque signature)
"""

from __future__ import annotations

import json
import os
import random
import time
from pathlib import Path

from pokinder_core import (
    APPROVED_PATH,
    ASSETS_DIR,
    HISTORY_PATH,
    PENDING_PATH,
    POPULAR_GEN1_3,
    ROOT,
    design_fusion_spec,
    generate_attack_webp,
    generate_back_png,
    generate_front_png,
    load_json,
    save_json,
    slugify,
)


def resolve_local_asset(rel_url: str | None) -> Path | None:
    if not rel_url:
        return None
    cleaned = rel_url.split("?")[0].lstrip("./")
    p = ROOT / cleaned
    return p if p.exists() else None


def find_card(card_id: str, *collections: list[dict]) -> dict | None:
    for collection in collections:
        for item in collection:
            if item.get("id") == card_id:
                return item
    return None


def sync_card_fields(card_id: str, updates: dict, *collections: list[dict]) -> None:
    for collection in collections:
        for item in collection:
            if item.get("id") == card_id:
                item.update(updates)


def ensure_back_asset(card: dict) -> str:
    existing = resolve_local_asset(card.get("image_back"))
    if existing:
        return card["image_back"].split("?")[0]

    back_name = f"{card['id']}_back.png"
    back_path = ASSETS_DIR / back_name
    # Réutilisation directe en cas de retry git push (évite un double appel API)
    if back_path.exists() and back_path.stat().st_size > 1000:
        print(f"[Pokinder] Réutilisation de l'asset DOS déjà généré -> {back_name}")
        return f"./data/assets/{back_name}"

    front_path = resolve_local_asset(card.get("image_front"))
    if not front_path:
        raise FileNotFoundError(f"Asset face introuvable pour {card['id']}")
    back_prompt = (card.get("prompts") or {}).get(
        "back",
        "True three-quarter back battle view in lost profile, preserving exact design and colors.",
    )
    print(f"[Pokinder] Génération vue de DOS -> {back_name}")
    generate_back_png(front_path, back_prompt, back_path)
    return f"./data/assets/{back_name}"


def ensure_attack_asset(card: dict) -> str:
    existing = resolve_local_asset(card.get("animation_gif"))
    if existing:
        return card["animation_gif"].split("?")[0]

    webp_name = f"{card['id']}_attack.webp"
    webp_path = ASSETS_DIR / webp_name
    # Réutilisation directe en cas de retry git push (évite un double appel API)
    if webp_path.exists() and webp_path.stat().st_size > 1000:
        print(f"[Pokinder] Réutilisation de l'animation déjà générée -> {webp_name}")
        return f"./data/assets/{webp_name}"

    front_path = resolve_local_asset(card.get("image_front"))
    if not front_path:
        raise FileNotFoundError(f"Asset face introuvable pour {card['id']}")
    gif_prompt = (card.get("prompts") or {}).get(
        "gif",
        f"Creature performs its signature battle attack {card.get('signature_move', '')} with glowing energy.",
    )
    print(f"[Pokinder] Génération animation d'attaque -> {webp_name}")
    generate_attack_webp(front_path, gif_prompt, webp_path)
    return f"./data/assets/{webp_name}"


def upsert_history(card: dict, status: str) -> None:
    history = load_json(HISTORY_PATH, [])
    entry = {
        **card,
        "status": status,
        "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }
    history = [entry] + [x for x in history if x.get("id") != card.get("id")]
    save_json(HISTORY_PATH, history[:500])


def lookup_parent(name: str) -> tuple[str, str, int]:
    for entry in POPULAR_GEN1_3:
        if entry[0].lower() == name.strip().lower():
            return entry
    return (name.strip(), slugify(name), 1)


CUSTOM_CACHE_PATH = Path("/tmp/pokinder_custom_generated.json")


def handle_custom_fusion(payload: dict, pending: list[dict], approved: list[dict], history: list[dict]) -> None:
    # En cas de retry après conflit git push, réutiliser les créatures déjà générées sans rappeler l'IA
    if CUSTOM_CACHE_PATH.exists():
        cached = load_json(CUSTOM_CACHE_PATH, [])
        if isinstance(cached, list) and cached:
            known = {x.get("id") for x in pending if isinstance(x, dict)}
            to_add = [c for c in cached if c.get("id") not in known]
            if to_add:
                save_json(PENDING_PATH, to_add + pending)
                print(f"[Pokinder] Ré-application propre de {len(to_add)} fusion(s) en cache sur pending.json.")
            return

    mode = payload.get("mode", "random")
    count = max(1, min(int(payload.get("count") or 3), 3))

    pairs: list[tuple[tuple[str, str, int], tuple[str, str, int]]] = []
    if mode == "manual" and payload.get("parent_a") and payload.get("parent_b"):
        pairs.append((lookup_parent(payload["parent_a"]), lookup_parent(payload["parent_b"])))
    else:
        used: set[tuple[str, str]] = set()
        for col in (pending, approved, history):
            for it in col:
                p = it.get("parents") if isinstance(it, dict) else None
                if isinstance(p, list) and len(p) == 2:
                    used.add(tuple(sorted([str(p[0]), str(p[1])])))
        attempts = 0
        while len(pairs) < count and attempts < 400:
            attempts += 1
            a, b = random.sample(POPULAR_GEN1_3, 2)
            key = tuple(sorted([a[0], b[0]]))
            if key in used:
                continue
            used.add(key)
            pairs.append((a, b))

    generated: list[dict] = []
    for idx, (p1, p2) in enumerate(pairs, start=1):
        print(f"\n=== [{idx}/{len(pairs)}] Fusion à la demande : {p1[0]} x {p2[0]} ===")
        try:
            spec = design_fusion_spec(p1, p2)
            uid = f"{slugify(spec['name'])}-{int(time.time()) % 100000}-{random.randint(10, 99)}"
            front_filename = f"{uid}_front.png"
            front_path = ASSETS_DIR / front_filename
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
            print(f"  [OK] {card['name']} généré !")
        except Exception as exc:
            print(f"  [ERREUR] Échec pour {p1[0]} x {p2[0]} : {exc}")

    if not generated:
        raise SystemExit("Aucune fusion n'a pu être générée — vérifie FAL_KEY, les variables modèles et les logs.")

    save_json(CUSTOM_CACHE_PATH, generated)
    save_json(PENDING_PATH, generated + pending)
    print(f"\n[OK] {len(generated)} fusion(s) ajoutée(s) à pending.json.")


def main() -> None:
    event_type = os.getenv("EVENT_TYPE", "").strip()
    payload = json.loads(os.getenv("EVENT_PAYLOAD", "{}") or "{}")
    auto_gif_on_approve = (os.getenv("AUTO_GIF_ON_APPROVE") or "false").strip().lower() == "true"

    print(f"[Pokinder] Événement : {event_type}")

    pending = load_json(PENDING_PATH, [])
    approved = load_json(APPROVED_PATH, [])
    history = load_json(HISTORY_PATH, [])

    if event_type == "pokinder_generate_custom":
        handle_custom_fusion(payload, pending, approved, history)
        return

    card_id = payload.get("id")
    if not card_id:
        raise SystemExit("Payload sans 'id'.")

    card = find_card(card_id, pending, approved, history)
    if not card:
        print(f"[Pokinder] Carte '{card_id}' introuvable. Ignoré.")
        return

    if event_type == "pokinder_update_card":
        allowed_fields = ("name", "category", "lore", "signature_move", "stats", "tcg_card")
        updates = {k: payload[k] for k in allowed_fields if k in payload and payload[k] is not None}
        if updates:
            sync_card_fields(card_id, updates, pending, approved, history)
            save_json(PENDING_PATH, pending)
            save_json(APPROVED_PATH, approved)
            save_json(HISTORY_PATH, history)
            print(f"[OK] Fiche '{card_id}' mise à jour : {list(updates.keys())}")

    elif event_type == "pokinder_generate_back":
        back_url = ensure_back_asset(card)
        sync_card_fields(card_id, {"image_back": back_url}, pending, approved, history)
        save_json(PENDING_PATH, pending)
        save_json(APPROVED_PATH, approved)
        save_json(HISTORY_PATH, history)
        print(f"[OK] Vue de dos prête : {back_url}")

    elif event_type == "pokinder_generate_gif":
        anim_url = ensure_attack_asset(card)
        sync_card_fields(card_id, {"animation_gif": anim_url}, pending, approved, history)
        save_json(PENDING_PATH, pending)
        save_json(APPROVED_PATH, approved)
        save_json(HISTORY_PATH, history)
        print(f"[OK] Animation prête : {anim_url}")

    elif event_type == "pokinder_approve":
        updates: dict = {
            "status": "approved",
            "approved_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        }
        if auto_gif_on_approve:
            try:
                updates["animation_gif"] = ensure_attack_asset(card)
            except Exception as exc:
                print(f"[WARN] Animation non générée : {exc}")

        merged = {**card, **updates}
        approved = [merged] + [x for x in approved if x.get("id") != card_id]
        pending = [x for x in pending if x.get("id") != card_id]

        save_json(APPROVED_PATH, approved)
        save_json(PENDING_PATH, pending)
        upsert_history(merged, "approved")
        print(f"[OK] {merged['name']} exporté vers approved.json !")

    elif event_type == "pokinder_delete_asset":
        kind = (payload.get("kind") or "").strip().lower()
        if kind not in ("back", "gif"):
            raise SystemExit(f"Type d'asset à supprimer invalide : '{kind}' (attendu: back ou gif).")

        field = "image_back" if kind == "back" else "animation_gif"
        candidates: list[Path] = []
        existing = resolve_local_asset(card.get(field))
        if existing:
            candidates.append(existing)
        if kind == "back":
            candidates.append(ASSETS_DIR / f"{card_id}_back.png")
        else:
            candidates.extend([
                ASSETS_DIR / f"{card_id}_attack.webp",
                ASSETS_DIR / f"{card_id}_attack.gif",
                ASSETS_DIR / f"{card_id}_attack.png",
            ])

        deleted_files: list[str] = []
        seen_paths: set[str] = set()
        for p in candidates:
            key = str(p.resolve())
            if key in seen_paths:
                continue
            seen_paths.add(key)
            if p.exists() and p.is_file():
                p.unlink()
                deleted_files.append(p.name)

        sync_card_fields(card_id, {field: None}, pending, approved, history)
        save_json(PENDING_PATH, pending)
        save_json(APPROVED_PATH, approved)
        save_json(HISTORY_PATH, history)
        print(f"[OK] Asset {kind.upper()} supprimé pour '{card_id}' (fichiers retirés : {deleted_files or 'aucun'}).")

    elif event_type == "pokinder_reject":
        pending = [x for x in pending if x.get("id") != card_id]
        approved = [x for x in approved if x.get("id") != card_id]
        save_json(PENDING_PATH, pending)
        save_json(APPROVED_PATH, approved)
        upsert_history(card, "rejected")
        print(f"[OK] {card.get('name')} passé en rejeté dans history.json.")

    else:
        print(f"[WARN] Événement inconnu : {event_type}")


if __name__ == "__main__":
    main()
