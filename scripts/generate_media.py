"""
Pokinder — Traitement des événements mobile (GitHub Actions repository_dispatch)
v5 :
  - pokinder_generate_back / pokinder_generate_gif
  - pokinder_approve / pokinder_reject (bascule Like <-> Dislike)
  - pokinder_generate_custom : lance une fusion aléatoire ou ciblée (2 parents choisis) depuis l'appli
  - pokinder_update_card : sauvegarde les modifications rapides (nom, catégorie, lore, stats, attaque signature)
"""

from __future__ import annotations

import io
import json
import os
import random
import shutil
import time
from pathlib import Path
from PIL import Image

from pokinder_core import (
    APPROVED_PATH,
    ASSETS_DIR,
    DELETE_PATH,
    HISTORY_PATH,
    PENDING_PATH,
    SUPERLIKES_PATH,
    POPULAR_GEN1_3,
    ROOT,
    _convert_mp4_to_webp,
    _fal_image_to_data_uri,
    _fal_remove_background,
    _has_real_transparency,
    _image_provider,
    _normalize_sprite_png,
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
        "True three-quarter back battle view in lost profile, body and head/snout MUST face toward the RIGHT (STRICTLY NEVER facing left), preserving exact design and colors.",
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


def _merge_card_records(existing: dict | None, incoming: dict) -> dict:
    """Fusionne deux copies d'une même créature sans perdre d'assets ni de métadonnées."""
    if not existing:
        return dict(incoming)
    merged = {**existing, **incoming}
    for field in (
        "image_front",
        "image_back",
        "animation_gif",
        "tcg_card",
        "prompts",
        "lore",
        "category",
        "signature_move", "anim_front", "anim_back",
        "fx_color",
    ):
        if not merged.get(field) and existing.get(field):
            merged[field] = existing[field]
    if (not isinstance(merged.get("moves"), list) or not merged.get("moves")) and isinstance(existing.get("moves"), list):
        merged["moves"] = existing["moves"]
    if (not isinstance(merged.get("stats"), dict) or not merged.get("stats")) and isinstance(existing.get("stats"), dict):
        merged["stats"] = existing["stats"]
    return merged


def _clean_asset_url(val: str | None) -> str | None:
    if not val or not isinstance(val, str):
        return None
    return val.split("?")[0]


def handle_replay_all(payload: dict, pending: list[dict], approved: list[dict], history: list[dict]) -> None:
    """Reset complet : remet 100% des Pokémon de la base dans pending.json et vide approved.json."""
    by_id: dict[str, dict] = {}
    for collection in (history, pending, approved):
        if not isinstance(collection, list):
            continue
        for item in collection:
            if not isinstance(item, dict) or not item.get("id"):
                continue
            cid = str(item["id"])
            by_id[cid] = _merge_card_records(by_id.get(cid), item)

    if not by_id:
        print("[Pokinder] Aucune créature en base à réinitialiser.")
        return

    now_iso = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    cleaned_by_id: dict[str, dict] = {}
    for cid, card in by_id.items():
        clean_card = dict(card)
        clean_card.pop("approved_at", None)
        clean_card.pop("at", None)
        clean_card["status"] = "pending"
        clean_card["image_front"] = _clean_asset_url(clean_card.get("image_front")) or f"./data/assets/{cid}_front.png"
        clean_card["image_back"] = _clean_asset_url(clean_card.get("image_back"))
        clean_card["animation_gif"] = _clean_asset_url(clean_card.get("animation_gif"))
        cleaned_by_id[cid] = clean_card

    requested_order = payload.get("order")
    ordered_cards: list[dict] = []
    if isinstance(requested_order, list) and requested_order:
        seen: set[str] = set()
        for cid in requested_order:
            key = str(cid)
            if key in cleaned_by_id and key not in seen:
                ordered_cards.append(cleaned_by_id[key])
                seen.add(key)
        for cid, card in cleaned_by_id.items():
            if cid not in seen:
                ordered_cards.append(card)
    else:
        ordered_cards = list(cleaned_by_id.values())
        random.shuffle(ordered_cards)

    new_history = [{**c, "status": "pending", "at": now_iso} for c in ordered_cards]

    deleted_ids = {str(x.get("id")) for x in load_json(DELETE_PATH, []) if isinstance(x, dict) and x.get("id")}
    ordered_cards = [c for c in ordered_cards if str(c.get("id")) not in deleted_ids]
    new_history = [c for c in new_history if str(c.get("id")) not in deleted_ids]
    save_json(PENDING_PATH, ordered_cards)
    save_json(APPROVED_PATH, [])
    save_json(SUPERLIKES_PATH, [])
    save_json(HISTORY_PATH, new_history[:500])
    print(f"[OK] Reset complet : {len(ordered_cards)} Pokémon replacés dans pending.json, approved.json vidé.")


def _process_imported_sprite(src_path: Path, out_path: Path) -> Path:
    """Détoure proprement (BiRefNet si opaque + FAL_KEY dispo, sinon local) et normalise en PNG RGBA 1024x1024."""
    raw_img = Image.open(src_path).convert("RGBA")
    if not _has_real_transparency(raw_img) and _image_provider() == "fal" and (os.getenv("FAL_KEY") or os.getenv("FAL_API_KEY")):
        try:
            data_uri = _fal_image_to_data_uri(src_path, bg_rgb=(255, 255, 255), max_side=1024)
            cutout_bytes = _fal_remove_background(data_uri)
            if cutout_bytes:
                raw_img = Image.open(io.BytesIO(cutout_bytes)).convert("RGBA")
        except Exception as exc:
            print(f"[WARN] Détourage BiRefNet ignoré lors de l'import ({exc}) — fallback local.")
    final_img = _normalize_sprite_png(raw_img)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    final_img.save(out_path, format="PNG", optimize=True)
    return out_path


def _safe_asset_path(rel_path: str | None) -> Path | None:
    if not rel_path or not isinstance(rel_path, str):
        return None
    candidate = (ROOT / rel_path.lstrip("./")).resolve()
    if not str(candidate).startswith(str(ASSETS_DIR.resolve())):
        raise SystemExit(f"Chemin source non autorisé : {rel_path}")
    return candidate


def handle_import_pokemon(payload: dict, pending: list[dict], approved: list[dict], history: list[dict]) -> None:
    """Importe un nouveau Pokémon complet (JSON + Face + optionnels Dos/Animation) dans Pokinder."""
    card_id = (payload.get("id") or "").strip()
    card_json_path = _safe_asset_path(payload.get("card_json_path"))
    front_src = _safe_asset_path(payload.get("front_path"))
    back_src = _safe_asset_path(payload.get("back_path"))
    gif_src = _safe_asset_path(payload.get("gif_path"))
    target_status = (payload.get("target_status") or "pending").strip().lower()

    cache_path = Path(f"/tmp/pokinder_import_card_{slugify(card_id or 'card')}.json")
    raw_card: dict | None = None

    if card_json_path and card_json_path.exists():
        raw_card = load_json(card_json_path, None)
        if isinstance(raw_card, dict):
            save_json(cache_path, raw_card)
    elif cache_path.exists():
        raw_card = load_json(cache_path, None)
    elif isinstance(payload.get("card"), dict):
        raw_card = dict(payload["card"])

    if not isinstance(raw_card, dict) or not raw_card.get("name"):
        raise SystemExit("Fiche JSON introuvable ou invalide pour pokinder_import_pokemon.")

    uid = card_id or str(raw_card.get("id") or "").strip()
    if not uid:
        uid = f"{slugify(str(raw_card['name']))}-{int(time.time()) % 100000}-{random.randint(10, 99)}"

    # 1) Image de FACE (obligatoire) -> détourage + PNG 1024x1024
    front_out = ASSETS_DIR / f"{uid}_front.png"
    if front_src and front_src.exists():
        print(f"[Pokinder] Import FACE -> {front_out.name}")
        _process_imported_sprite(front_src, front_out)
        if front_src != front_out and front_src.exists():
            front_src.unlink()
    elif not (front_out.exists() and front_out.stat().st_size > 1000):
        raise FileNotFoundError(f"Image FACE importée introuvable pour '{uid}'.")

    # 2) Image de DOS (optionnelle)
    back_rel: str | None = None
    back_out = ASSETS_DIR / f"{uid}_back.png"
    if back_src and back_src.exists():
        print(f"[Pokinder] Import DOS -> {back_out.name}")
        _process_imported_sprite(back_src, back_out)
        if back_src != back_out and back_src.exists():
            back_src.unlink()
        back_rel = f"./data/assets/{back_out.name}"
    elif back_out.exists() and back_out.stat().st_size > 1000:
        back_rel = f"./data/assets/{back_out.name}"

    # 3) Animation GIF / WebP / Vidéo MP4 (optionnelle)
    gif_rel: str | None = None
    if gif_src and gif_src.exists():
        ext = gif_src.suffix.lower()
        is_video = ext in (".mp4", ".webm", ".mov", ".m4v", ".ogv")
        out_name = f"{uid}_attack.gif" if ext == ".gif" else f"{uid}_attack.webp"
        gif_out = ASSETS_DIR / out_name
        if is_video:
            print(f"[Pokinder] Conversion vidéo importée {gif_src.name} -> {out_name} (ffmpeg)...")
            _convert_mp4_to_webp(gif_src, gif_out)
        elif gif_src != gif_out:
            shutil.copy2(gif_src, gif_out)
        if gif_src != gif_out and gif_src.exists():
            gif_src.unlink()
        gif_rel = f"./data/assets/{out_name}"
    else:
        for existing_ext in (".webp", ".gif"):
            cand = ASSETS_DIR / f"{uid}_attack{existing_ext}"
            if cand.exists() and cand.stat().st_size > 1000:
                gif_rel = f"./data/assets/{cand.name}"
                break

    # Nettoyer le fichier JSON temporaire du dépôt
    if card_json_path and card_json_path.exists():
        card_json_path.unlink()

    now_iso = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    card = {
        **raw_card,
        "id": uid,
        "name": str(raw_card.get("name") or "Fusion").strip(),
        "parents": raw_card.get("parents") if isinstance(raw_card.get("parents"), list) else [],
        "types": raw_card.get("types") if isinstance(raw_card.get("types"), list) and raw_card.get("types") else ["Normal"],
        "category": str(raw_card.get("category") or "Pokémon Fusion").strip(),
        "signature_move": str(raw_card.get("signature_move") or "Assaut Fusion").strip(),
        "fx_color": str(raw_card.get("fx_color") or "#38bdf8").strip(),
        "lore": str(raw_card.get("lore") or "").strip(),
        "stats": raw_card.get("stats") if isinstance(raw_card.get("stats"), dict) else {"PV": 80, "ATK": 80, "DEF": 80, "ATK S": 80, "DEF S": 80, "VIT": 80},
        "moves": raw_card.get("moves") if isinstance(raw_card.get("moves"), list) else [],
        "image_front": f"./data/assets/{front_out.name}",
        "image_back": back_rel,
        "animation_gif": gif_rel,
        "created_at": str(raw_card.get("created_at") or now_iso),
    }

    if target_status == "approved":
        card["status"] = "approved"
        card["approved_at"] = now_iso
        approved = [card] + [x for x in approved if x.get("id") != uid]
        pending = [x for x in pending if x.get("id") != uid]
        save_json(APPROVED_PATH, approved)
        save_json(PENDING_PATH, pending)
        upsert_history(card, "approved")
        print(f"[OK] {card['name']} importé directement dans approved.json !")
    else:
        card["status"] = "pending"
        card.pop("approved_at", None)
        pending = [card] + [x for x in pending if x.get("id") != uid]
        approved = [x for x in approved if x.get("id") != uid]
        save_json(PENDING_PATH, pending)
        save_json(APPROVED_PATH, approved)
        upsert_history(card, "pending")
        print(f"[OK] {card['name']} importé dans pending.json !")


def enforce_id_consistency(
    pending: list[dict],
    approved: list[dict],
    superlikes: list[dict],
    history: list[dict],
    deleted: list[dict],
) -> tuple[list[dict], list[dict], list[dict], list[dict]]:
    """Garde-fou d'unicité : aucun ID supprimé dans les listes actives, et aucun doublon pending/approved."""
    deleted_ids = {str(x.get("id")) for x in deleted if isinstance(x, dict) and x.get("id")}
    approved_ids = {str(x.get("id")) for x in approved if isinstance(x, dict) and x.get("id") and str(x.get("id")) not in deleted_ids}

    clean_approved = [x for x in approved if isinstance(x, dict) and x.get("id") and str(x.get("id")) not in deleted_ids]
    clean_pending = [
        x for x in pending
        if isinstance(x, dict) and x.get("id")
        and str(x.get("id")) not in deleted_ids
        and str(x.get("id")) not in approved_ids
    ]
    clean_superlikes = [x for x in superlikes if isinstance(x, dict) and x.get("id") and str(x.get("id")) not in deleted_ids]
    clean_history = [x for x in history if isinstance(x, dict) and x.get("id") and str(x.get("id")) not in deleted_ids]
    return clean_pending, clean_approved, clean_superlikes, clean_history


def main() -> None:
    event_type = os.getenv("EVENT_TYPE", "").strip()
    payload = json.loads(os.getenv("EVENT_PAYLOAD", "{}") or "{}")
    auto_gif_on_approve = (os.getenv("AUTO_GIF_ON_APPROVE") or "false").strip().lower() == "true"

    print(f"[Pokinder] Événement : {event_type}")

    pending = load_json(PENDING_PATH, [])
    approved = load_json(APPROVED_PATH, [])
    superlikes = load_json(SUPERLIKES_PATH, [])
    history = load_json(HISTORY_PATH, [])
    deleted = load_json(DELETE_PATH, [])

    if event_type == "pokinder_generate_custom":
        handle_custom_fusion(payload, pending, approved, history)
        return

    if event_type == "pokinder_replay_all":
        handle_replay_all(payload, pending, approved, history)
        return

    if event_type == "pokinder_import_pokemon":
        handle_import_pokemon(payload, pending, approved, history)
        return

    card_id = payload.get("id")
    if not card_id:
        raise SystemExit("Payload sans 'id'.")

    card = find_card(card_id, pending, approved, superlikes, history)
    if not card:
        print(f"[Pokinder] Carte '{card_id}' introuvable. Ignoré.")
        return

    if event_type == "pokinder_update_card":
        allowed_fields = ("name", "category", "lore", "signature_move", "stats", "tcg_card")
        updates = {k: payload[k] for k in allowed_fields if k in payload and payload[k] is not None}
        if updates:
            sync_card_fields(card_id, updates, pending, approved, superlikes, history)
            save_json(PENDING_PATH, pending)
            save_json(APPROVED_PATH, approved)
            save_json(HISTORY_PATH, history)
            print(f"[OK] Fiche '{card_id}' mise à jour : {list(updates.keys())}")

    elif event_type == "pokinder_generate_back":
        back_url = ensure_back_asset(card)
        sync_card_fields(card_id, {"image_back": back_url}, pending, approved, superlikes, history)
        pending, approved, superlikes, history = enforce_id_consistency(pending, approved, superlikes, history, deleted)
        save_json(PENDING_PATH, pending)
        save_json(APPROVED_PATH, approved)
        save_json(SUPERLIKES_PATH, superlikes)
        save_json(HISTORY_PATH, history)
        print(f"[OK] Vue de dos prête : {back_url}")

    elif event_type == "pokinder_generate_gif":
        anim_url = ensure_attack_asset(card)
        sync_card_fields(card_id, {"animation_gif": anim_url}, pending, approved, superlikes, history)
        pending, approved, superlikes, history = enforce_id_consistency(pending, approved, superlikes, history, deleted)
        save_json(PENDING_PATH, pending)
        save_json(APPROVED_PATH, approved)
        save_json(SUPERLIKES_PATH, superlikes)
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

    elif event_type == "pokinder_import_asset":
        kind = (payload.get("kind") or "").strip().lower()
        source_rel = (payload.get("source_path") or "").strip()
        if kind not in ("front", "back", "gif"):
            raise SystemExit(f"Type d'asset importé invalide : '{kind}' (attendu: front, back ou gif).")
        if not source_rel:
            raise SystemExit("Payload sans 'source_path'.")

        src_path = (ROOT / source_rel.lstrip("./")).resolve()
        if not str(src_path).startswith(str(ASSETS_DIR.resolve())):
            raise SystemExit(f"Chemin source non autorisé : {source_rel}")

        if kind == "gif":
            ext = src_path.suffix.lower()
            is_video = ext in (".mp4", ".webm", ".mov", ".m4v", ".ogv")
            out_name = f"{card_id}_attack.mp4" if is_video else (f"{card_id}_attack.gif" if ext == ".gif" else f"{card_id}_attack.webp")
            out_path = ASSETS_DIR / out_name

            if src_path.exists():
                if is_video:
                    import subprocess
                    print(f"[Pokinder] Optimisation vidéo MP4 (avec audio) {src_path.name} -> {out_name} (ffmpeg)...")
                    cmd = [
                        "ffmpeg", "-y", "-i", str(src_path),
                        "-vf", "scale='min(720,iw)':-2",
                        "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p",
                        "-c:a", "aac", "-b:a", "128k",
                        "-movflags", "+faststart",
                        str(out_path)
                    ]
                    res = subprocess.run(cmd, capture_output=True, text=True)
                    if res.returncode != 0 or not out_path.exists() or out_path.stat().st_size < 1000:
                        print(f"[Pokinder] Fallback copie directe MP4 (ffmpeg rc={res.returncode})")
                        shutil.copy2(src_path, out_path)
                elif src_path != out_path:
                    shutil.copy2(src_path, out_path)
                if src_path != out_path and src_path.exists():
                    src_path.unlink()
            elif not (out_path.exists() and out_path.stat().st_size > 1000):
                raise FileNotFoundError(f"Fichier importé introuvable : {source_rel}")

            for stale_ext in (".webp", ".gif", ".png", ".mp4"):
                stale = ASSETS_DIR / f"{card_id}_attack{stale_ext}"
                if stale != out_path and stale.exists():
                    stale.unlink()

            final_rel = f"./data/assets/{out_name}?v={int(time.time())}"
            sync_card_fields(card_id, {"animation_gif": final_rel}, pending, approved, superlikes, history)
            save_json(PENDING_PATH, pending)
            save_json(APPROVED_PATH, approved)
            save_json(HISTORY_PATH, history)
            print(f"[OK] Animation importée et prête : {final_rel}")
        else:
            out_name = f"{card_id}_{kind}.png"
            out_path = ASSETS_DIR / out_name
            if src_path.exists():
                _process_imported_sprite(src_path, out_path)
                if src_path != out_path and src_path.exists():
                    src_path.unlink()
            elif not (out_path.exists() and out_path.stat().st_size > 1000):
                raise FileNotFoundError(f"Image importée introuvable : {source_rel}")

            field = "image_front" if kind == "front" else "image_back"
            final_rel = f"./data/assets/{out_name}?v={int(time.time())}"
            sync_card_fields(card_id, {field: final_rel}, pending, approved, superlikes, history)
            save_json(PENDING_PATH, pending)
            save_json(APPROVED_PATH, approved)
            save_json(HISTORY_PATH, history)
            print(f"[OK] Image {kind.upper()} importée et normalisée : {final_rel}")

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

        sync_card_fields(card_id, {field: None}, pending, approved, superlikes, history)
        pending, approved, superlikes, history = enforce_id_consistency(pending, approved, superlikes, history, deleted)
        save_json(PENDING_PATH, pending)
        save_json(APPROVED_PATH, approved)
        save_json(SUPERLIKES_PATH, superlikes)
        save_json(HISTORY_PATH, history)
        print(f"[OK] Asset {kind.upper()} supprimé pour '{card_id}' (fichiers retirés : {deleted_files or 'aucun'}).")

    elif event_type == "pokinder_superlike":
        now_iso = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        updates: dict = {
            "status": "approved",
            "super_liked": True,
            "super_liked_at": now_iso,
            "approved_at": card.get("approved_at") or now_iso,
        }
        if auto_gif_on_approve:
            try:
                updates["animation_gif"] = ensure_attack_asset(card)
            except Exception as exc:
                print(f"[WARN] Animation non générée : {exc}")

        merged = {**card, **updates}
        approved = [merged] + [x for x in approved if x.get("id") != card_id]
        superlikes = [merged] + [x for x in superlikes if x.get("id") != card_id]
        pending = [x for x in pending if x.get("id") != card_id]
        pending, approved, superlikes, history = enforce_id_consistency(pending, approved, superlikes, history, deleted)

        save_json(APPROVED_PATH, approved)
        save_json(SUPERLIKES_PATH, superlikes)
        save_json(PENDING_PATH, pending)
        upsert_history(merged, "approved")
        print(f"[OK] {merged['name']} enregistré dans superlikes.json + approved.json !")

    elif event_type == "pokinder_delete_pokemon":
        now_iso = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        archived = {**card, "status": "deleted", "deleted_at": now_iso}
        deleted = [archived] + [x for x in deleted if x.get("id") != card_id]
        pending = [x for x in pending if x.get("id") != card_id]
        approved = [x for x in approved if x.get("id") != card_id]
        superlikes = [x for x in superlikes if x.get("id") != card_id]
        history = [x for x in history if x.get("id") != card_id]

        save_json(DELETE_PATH, deleted)
        save_json(PENDING_PATH, pending)
        save_json(APPROVED_PATH, approved)
        save_json(SUPERLIKES_PATH, superlikes)
        save_json(HISTORY_PATH, history)
        print(f"[OK] {card.get('name')} supprimé définitivement de l'appli et archivé dans delete.json.")

    elif event_type == "pokinder_reject":
        pending = [x for x in pending if x.get("id") != card_id]
        approved = [x for x in approved if x.get("id") != card_id]
        superlikes = [x for x in superlikes if x.get("id") != card_id]
        clean_rejected = {**card, "super_liked": False}
        clean_rejected.pop("super_liked_at", None)
        save_json(PENDING_PATH, pending)
        save_json(APPROVED_PATH, approved)
        save_json(SUPERLIKES_PATH, superlikes)
        upsert_history(clean_rejected, "rejected")
        print(f"[OK] {card.get('name')} passé en rejeté dans history.json.")

    else:
        print(f"[WARN] Événement inconnu : {event_type}")


if __name__ == "__main__":
    main()
