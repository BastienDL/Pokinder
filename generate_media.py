"""
Pokinder — Traitement des événements déclenchés depuis l'appli mobile :
- pokinder_approve        : archive dans approved.json + génère vue de dos (PNG transparent) + animation WebP/GIF
- pokinder_generate_back  : génère la vue de dos (profil perdu) à partir de l'image de face
- pokinder_generate_gif   : génère l'animation d'attaque à partir de l'image de face
"""

import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PENDING_PATH = ROOT / "data" / "pending.json"
APPROVED_PATH = ROOT / "data" / "approved.json"

def main():
    event_type = os.getenv("EVENT_TYPE", "")
    payload_raw = os.getenv("EVENT_PAYLOAD", "{}")
    payload = json.loads(payload_raw)
    print(f"[Pokinder] Event reçu : {event_type} -> {payload}")

    if event_type == "pokinder_approve":
        approved = json.loads(APPROVED_PATH.read_text(encoding="utf-8")) if APPROVED_PATH.exists() else []
        pending = json.loads(PENDING_PATH.read_text(encoding="utf-8")) if PENDING_PATH.exists() else []
        match = next((x for x in pending if x.get("id") == payload.get("id")), None)
        if match and not any(x.get("id") == match["id"] for x in approved):
            match["star"] = bool(payload.get("star", False))
            approved.insert(0, match)
            APPROVED_PATH.write_text(json.dumps(approved, ensure_ascii=False, indent=2), encoding="utf-8")
            print(f"[Pokinder] {match['name']} ajouté à approved.json")

    # Point d'extension : brancher ici l'appel image-to-image (vue de dos + rembg)
    # et l'appel vidéo-to-WebP/GIF sur fond noir.

if __name__ == "__main__":
    main()
