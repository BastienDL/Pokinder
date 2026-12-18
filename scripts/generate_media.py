"""
Pokinder — Traitement des événements mobile (GitHub Actions repository_dispatch)
v3 :
  - AUTO_GIF_ON_APPROVE = false par défaut (économie de budget : le GIF ne se lance que sur clic confirmé)
  - pokinder_reject conserve la fiche complète dans history.json pour la page Matchs
  - pokinder_generate_back / pokinder_generate_gif mettent à jour pending.json, approved.json et history.json
"""

from __future__ import annotations

import json
import os
import time
from pathlib import Path

from pokinder_core import (
    APPROVED_PATH,
    ASSETS_DIR,
    HISTORY_PATH,
    PENDING_PATH,
    ROOT,
    generate_attack_webp,
    generate_back_png,
    load_json,
    save_json,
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

    front_path = resolve_local_asset(card.get("image_front"))
    if not front_path:
        raise FileNotFoundError(f"Asset face introuvable pour {card['id']}")

    back_name = f"{card['id']}_back.png"
    back_path = ASSETS_DIR / back_name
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

    front_path = resolve_local_asset(card.get("image_front"))
    if not front_path:
        raise FileNotFoundError(f"Asset face introuvable pour {card['id']}")

    webp_name = f"{card['id']}_attack.webp"
    webp_path = ASSETS_DIR / webp_name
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


def main() -> None:
    event_type = os.getenv("EVENT_TYPE", "").strip()
    payload = json.loads(os.getenv("EVENT_PAYLOAD", "{}") or "{}")
    # Par défaut FALSE pour éviter de consommer du budget vidéo sur chaque swipe droit
    auto_gif_on_approve = (os.getenv("AUTO_GIF_ON_APPROVE") or "false").strip().lower() == "true"

    card_id = payload.get("id")
    print(f"[Pokinder] Événement : {event_type} | id={card_id}")
    if not card_id:
        raise SystemExit("Payload sans 'id'.")

    pending = load_json(PENDING_PATH, [])
    approved = load_json(APPROVED_PATH, [])
    history = load_json(HISTORY_PATH, [])
    card = find_card(card_id, pending, approved, history)

    if not card:
        print(f"[Pokinder] Carte '{card_id}' introuvable. Ignoré.")
        return

    if event_type == "pokinder_generate_back":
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
