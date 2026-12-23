"""
Pokinder — Cœur IA & Pipeline Médias (Jalon 2)
- Designer JSON (texte)  : gemini-4-hydrogen (surchageable via GEMINI_TEXT_MODEL)
- Rendu 3D RGBA natif    : gemini-nano-banana-3 (surchageable via GEMINI_IMAGE_MODEL)
- Animation d'attaque    : gemini-omni-1.2-flash (surchageable via GEMINI_VIDEO_MODEL)
"""

from __future__ import annotations

import base64
import io
import json
import os
import re
import subprocess
import time
from pathlib import Path
from typing import Any

import requests
from PIL import Image
from google import genai
from google.genai import types

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
ASSETS_DIR = DATA_DIR / "assets"
PENDING_PATH = DATA_DIR / "pending.json"
APPROVED_PATH = DATA_DIR / "approved.json"
SUPERLIKES_PATH = DATA_DIR / "superlikes.json"
HISTORY_PATH = DATA_DIR / "history.json"
DELETE_PATH = DATA_DIR / "delete.json"

ASSETS_DIR.mkdir(parents=True, exist_ok=True)

# Modèles par défaut (Décembre 2026) — personnalisables dans GitHub Variables/Secrets
TEXT_MODEL = os.getenv("GEMINI_TEXT_MODEL") or "gemini-4-hydrogen"
IMAGE_MODEL = os.getenv("GEMINI_IMAGE_MODEL") or "gemini-nano-banana-3"
VIDEO_MODEL = os.getenv("GEMINI_VIDEO_MODEL") or "gemini-omni-1.2-flash"
VIDEO_DURATION = os.getenv("GEMINI_VIDEO_DURATION") or "3s"
VIDEO_RESOLUTION = os.getenv("GEMINI_VIDEO_RESOLUTION") or "720p"

# Pool de Pokémon populaires (Gen 1 à 3) : (Nom FR, slug PokéAPI, Gen)
POPULAR_GEN1_3: list[tuple[str, str, int]] = [
    ("Bulbizarre", "bulbasaur", 1),
    ("Florizarre", "venusaur", 1),
    ("Salamèche", "charmander", 1),
    ("Dracaufeu", "charizard", 1),
    ("Carapuce", "squirtle", 1),
    ("Tortank", "blastoise", 1),
    ("Papilusion", "butterfree", 1),
    ("Dardargnan", "beedrill", 1),
    ("Roucarnage", "pidgeot", 1),
    ("Arbok", "arbok", 1),
    ("Pikachu", "pikachu", 1),
    ("Raichu", "raichu", 1),
    ("Sablaireau", "sandslash", 1),
    ("Nidoqueen", "nidoqueen", 1),
    ("Nidoking", "nidoking", 1),
    ("Mélofée", "clefairy", 1),
    ("Goupix", "vulpix", 1),
    ("Feunard", "ninetales", 1),
    ("Rondoudou", "jigglypuff", 1),
    ("Mystherbe", "oddish", 1),
    ("Rafflesia", "vileplume", 1),
    ("Parasect", "parasect", 1),
    ("Aéromite", "venomoth", 1),
    ("Taupiqueur", "diglett", 1),
    ("Miaouss", "meowth", 1),
    ("Persian", "persian", 1),
    ("Psykokwak", "psyduck", 1),
    ("Akwakwak", "golduck", 1),
    ("Colossinge", "primeape", 1),
    ("Caninos", "growlithe", 1),
    ("Arcanin", "arcanine", 1),
    ("Tartard", "poliwrath", 1),
    ("Abra", "abra", 1),
    ("Alakazam", "alakazam", 1),
    ("Mackogneur", "machamp", 1),
    ("Empiflor", "victreebel", 1),
    ("Tentacruel", "tentacruel", 1),
    ("Grolem", "golem", 1),
    ("Galopa", "rapidash", 1),
    ("Ramoloss", "slowpoke", 1),
    ("Flagadoss", "slowbro", 1),
    ("Magnéton", "magneton", 1),
    ("Canarticho", "farfetchd", 1),
    ("Lamantine", "dewgong", 1),
    ("Grotadmorv", "muk", 1),
    ("Crustabri", "cloyster", 1),
    ("Fantominus", "gastly", 1),
    ("Spectrum", "haunter", 1),
    ("Ectoplasma", "gengar", 1),
    ("Onix", "onix", 1),
    ("Krabboss", "kingler", 1),
    ("Noadkoko", "exeggutor", 1),
    ("Osselait", "cubone", 1),
    ("Ossatueur", "marowak", 1),
    ("Kicklee", "hitmonlee", 1),
    ("Tygnon", "hitmonchan", 1),
    ("Smogogo", "weezing", 1),
    ("Rhinoféros", "rhydon", 1),
    ("Saquedeneu", "tangela", 1),
    ("Kangourex", "kangaskhan", 1),
    ("Staross", "starmie", 1),
    ("Insécateur", "scyther", 1),
    ("Élektek", "electabuzz", 1),
    ("Magmar", "magmar", 1),
    ("Scarabrute", "pinsir", 1),
    ("Tauros", "tauros", 1),
    ("Magicarpe", "magikarp", 1),
    ("Léviator", "gyarados", 1),
    ("Lokhlass", "lapras", 1),
    ("Évoli", "eevee", 1),
    ("Aquali", "vaporeon", 1),
    ("Voltali", "jolteon", 1),
    ("Pyroli", "flareon", 1),
    ("Porygon", "porygon", 1),
    ("Amonistar", "omastar", 1),
    ("Kabutops", "kabutops", 1),
    ("Ptéra", "aerodactyl", 1),
    ("Ronflex", "snorlax", 1),
    ("Artikodin", "articuno", 1),
    ("Électhor", "zapdos", 1),
    ("Sulfura", "moltres", 1),
    ("Minidraco", "dratini", 1),
    ("Dracolosse", "dragonite", 1),
    ("Mewtwo", "mewtwo", 1),
    ("Mew", "mew", 1),
    ("Germignon", "chikorita", 2),
    ("Méganium", "meganium", 2),
    ("Héricendre", "cyndaquil", 2),
    ("Typhlosion", "typhlosion", 2),
    ("Kaiminus", "totodile", 2),
    ("Aligatueur", "feraligatr", 2),
    ("Noarfang", "noctowl", 2),
    ("Migalos", "ariados", 2),
    ("Nostenfer", "crobat", 2),
    ("Lanturn", "lanturn", 2),
    ("Togepi", "togepi", 2),
    ("Togetic", "togetic", 2),
    ("Xatu", "xatu", 2),
    ("Wattouat", "mareep", 2),
    ("Pharamp", "ampharos", 2),
    ("Joliflor", "bellossom", 2),
    ("Marill", "marill", 2),
    ("Azumarill", "azumarill", 2),
    ("Simularbre", "sudowoodo", 2),
    ("Tarpaud", "politoed", 2),
    ("Cotovol", "jumpluff", 2),
    ("Capumain", "aipom", 2),
    ("Yanma", "yanma", 2),
    ("Axoloto", "wooper", 2),
    ("Maraiste", "quagsire", 2),
    ("Mentali", "espeon", 2),
    ("Noctali", "umbreon", 2),
    ("Cornèbre", "murkrow", 2),
    ("Roigada", "slowking", 2),
    ("Feuforêve", "misdreavus", 2),
    ("Qulbutoké", "wobbuffet", 2),
    ("Girafarig", "girafarig", 2),
    ("Foretress", "forretress", 2),
    ("Scorplane", "gligar", 2),
    ("Steelix", "steelix", 2),
    ("Cizayox", "scizor", 2),
    ("Caratroc", "shuckle", 2),
    ("Scarhino", "heracross", 2),
    ("Farfuret", "sneasel", 2),
    ("Teddiursa", "teddiursa", 2),
    ("Ursaring", "ursaring", 2),
    ("Volcaropod", "magcargo", 2),
    ("Cochignon", "piloswine", 2),
    ("Corayon", "corsola", 2),
    ("Octillery", "octillery", 2),
    ("Démanta", "mantine", 2),
    ("Airmure", "skarmory", 2),
    ("Démolosse", "houndoom", 2),
    ("Hyporoi", "kingdra", 2),
    ("Donphan", "donphan", 2),
    ("Porygon2", "porygon2", 2),
    ("Écrémeuh", "miltank", 2),
    ("Leuphorie", "blissey", 2),
    ("Raikou", "raikou", 2),
    ("Entei", "entei", 2),
    ("Suicune", "suicune", 2),
    ("Embrylex", "larvitar", 2),
    ("Tyranocif", "tyranitar", 2),
    ("Lugia", "lugia", 2),
    ("Ho-Oh", "ho-oh", 2),
    ("Celebi", "celebi", 2),
    ("Arcko", "treecko", 3),
    ("Jungko", "sceptile", 3),
    ("Poussifeu", "torchic", 3),
    ("Braségali", "blaziken", 3),
    ("Gobou", "mudkip", 3),
    ("Laggron", "swampert", 3),
    ("Grahyèna", "mightyena", 3),
    ("Linéon", "linoone", 3),
    ("Charmillon", "beautifly", 3),
    ("Ludicolo", "ludicolo", 3),
    ("Tengalice", "shiftry", 3),
    ("Hélédelle", "swellow", 3),
    ("Tarsal", "ralts", 3),
    ("Gardevoir", "gardevoir", 3),
    ("Maskadra", "masquerain", 3),
    ("Chapignon", "breloom", 3),
    ("Monaflèmit", "slaking", 3),
    ("Ninjask", "ninjask", 3),
    ("Munja", "shedinja", 3),
    ("Brouhabam", "exploud", 3),
    ("Hariyama", "hariyama", 3),
    ("Skitty", "skitty", 3),
    ("Ténéfix", "sableye", 3),
    ("Mysdibule", "mawile", 3),
    ("Galekid", "aron", 3),
    ("Galeking", "aggron", 3),
    ("Charmina", "medicham", 3),
    ("Élecsprint", "manectric", 3),
    ("Rosélia", "roselia", 3),
    ("Sharpedo", "sharpedo", 3),
    ("Wailord", "wailord", 3),
    ("Camérupt", "camerupt", 3),
    ("Chartor", "torkoal", 3),
    ("Kraknoix", "trapinch", 3),
    ("Libégon", "flygon", 3),
    ("Cacturne", "cacturne", 3),
    ("Altaria", "altaria", 3),
    ("Mangriff", "zangoose", 3),
    ("Séviper", "seviper", 3),
    ("Séléroc", "lunatone", 3),
    ("Solaroc", "solrock", 3),
    ("Colhomard", "crawdaunt", 3),
    ("Kaorine", "claydol", 3),
    ("Vacilys", "cradily", 3),
    ("Armaldo", "armaldo", 3),
    ("Milobellus", "milotic", 3),
    ("Morphéo", "castform", 3),
    ("Kecleon", "kecleon", 3),
    ("Branette", "banette", 3),
    ("Téraclope", "dusclops", 3),
    ("Tropius", "tropius", 3),
    ("Absol", "absol", 3),
    ("Oniglali", "glalie", 3),
    ("Kaimorse", "walrein", 3),
    ("Draby", "bagon", 3),
    ("Drattak", "salamence", 3),
    ("Terhal", "beldum", 3),
    ("Métalosse", "metagross", 3),
    ("Regirock", "regirock", 3),
    ("Regice", "regice", 3),
    ("Registeel", "registeel", 3),
    ("Latias", "latias", 3),
    ("Latios", "latios", 3),
    ("Kyogre", "kyogre", 3),
    ("Groudon", "groudon", 3),
    ("Rayquaza", "rayquaza", 3),
    ("Jirachi", "jirachi", 3),
    ("Deoxys", "deoxys-normal", 3),
]

# =============================================================================
# SYSTEM PROMPT MAÎTRE (calibré sur Noctégon, Pharalass & Ectoyox)
# =============================================================================
MASTER_SYSTEM_PROMPT = """You are the lead 3D creature designer for Pokefight, an indie monster-battler inspired by classic Nintendo RPGs.
Given two inspiration monsters (with their visual traits and types), design ONE original, cohesive, biologically believable creature species.

DESIGN RULES (STRICT — 55-60% PARENT 1 / 40-45% PARENT 2 ORGANIC HYBRID, ZERO COSPLAY):
1. PARENT 1 (55-60%) — LOCKED FACIAL GEOMETRY + CORE SKELETON:
   - PRESERVE FACIAL GEOMETRY (SHAPE, NOT ORIGINAL COLORS): Faithfully preserve Parent 1's exact canonical head silhouette, eye shape/placement, snout/beak/trunk/mouth (or mouthless face), ears, and iconic expression so Parent 1 is unmistakably recognizable at first glance EVEN when recolored and re-textured by Parent 2. NEVER replace Parent 1's face with Parent 2's head, NEVER bury the face under generic armor, and NEVER drift into a generic Western fantasy dragon, gargoyle, or realistic animal.
   - ADAPTABLE BASE SKELETON: Use Parent 1's posture and silhouette as the anatomical foundation, actively reshaped and mutated to accommodate Parent 2's biology.
2. PARENT 2 (40-45%) — COLOR PALETTE, LIVING MATERIAL & DEEP ANATOMICAL MUTATIONS:
   - MANDATORY COLOR & MATERIAL FUSION: Do NOT keep Parent 1's original skin/fur colors unaltered! Infuse Parent 1's body (and even its face) with Parent 2's main chromatic palette (or a bold blended palette) AND biological surface material (melting sludge, cracked eggshell, foliage/bark, shell plates, scales, rock, wool, crystal, flames, metal, mist).
   - TRUE ORGANIC MUTATIONS (STRICTLY ANTI-COSPLAY): Grow 2 to 3 iconic Parent 2 biological traits organically out of the limbs, torso, neck, back, or tail so BOTH parents are immediately unmistakable. STRICTLY FORBIDDEN: "cosplay" fusions where an unaltered Parent 1 in its original colors merely wears an accessory/hat/collar/backpack/pants from Parent 2.
   - NAMING RULE: The French portmanteau "name" MUST lead with Parent 1's recognizable root/first syllable first, combined with a suffix from Parent 2 (e.g. Florizarre x Dracaufeu -> Floridrac; Ronflex x Méganium -> Ronflium; Soporifik x Tadmorv -> Sopormorv; Héricendre x Noeunoeuf -> Hérinoeuf).
3. TRUE 3D SCULPTED FIGURINE DNA (CHABRAL / MARIFLEX / AMIIBO / SUPER SMASH BROS. ULTIMATE):
   - Must look like a tangible physical 3D sculpted vinyl/matte-satin collectible figurine rendered in Blender Cycles / Octane 3D with soft volumetric ambient occlusion, smooth rounded sculpted clay/PVC volumes, soft specular highlights on glossy 3D glass-sphere eyes, and subtle subsurface scattering (Nintendo Switch hero model / Pixar toy quality).
   - Keep readable compact sculpted proportions, smooth clean surfaces (2 to 3 harmonious color zones), and rich 3D depth on every limb, ear, ruff, and tail.
   - STRICTLY FORBIDDEN: flat 2D digital painting, 2D fantasy RPG concept art, painted brushstrokes, painterly fur lines, anime illustration, manga shading, 2D black ink outlines, cel-shading, cartoon stickers, gritty realism, skin pores, veins, or ground/cast shadows.
4. COPYRIGHT-SAFE PROMPTS: NEVER write any official Pokémon names (in French, English, or Japanese) inside `prompts.front`, `prompts.back`, or `prompts.gif`. Describe purely physical, biological, and color details.
5. BACK VIEW CALIBRATION (POKEFIGHT PLAYER SIDE): `prompts.back` MUST explicitly describe a true three-quarter BACK view designed for the player's side of a battle screen — back of head/crests, back/wings/shell/tail facing camera, body and head/snout STRICTLY oriented toward the RIGHT side of the frame (facing forward-right in lost profile, NEVER facing left, NOT looking back at the camera).
6. ATTACK ANIMATION CALIBRATION: `prompts.gif` MUST describe a single continuous 3-second unbroken battle-attack animation on a solid pure black (#000000) background, fixed camera, no scene cuts, no text, no UI, no dialogue.

OUTPUT FORMAT:
Return ONLY valid JSON with these exact keys:
{
  "name": "Invented catchy French portmanteau name (e.g. Noctégon, Pharalass)",
  "types": ["Type1 in French", "Type2 in French"],
  "category": "Pokémon [2-word French category]",
  "signature_move": "Catchy French attack name (2-3 words)",
  "fx_color": "#HEX bright color matching signature move",
  "lore": "Two short, evocative French Pokédex sentences.",
  "stats": {
    "PV": 85,
    "ATK": 90,
    "DEF": 85,
    "ATK S": 95,
    "DEF S": 90,
    "VIT": 90
  },
  "moves": [
    {"name": "Nom de l'attaque signature (FR)", "type": "Type1 in French", "category": "Spécial", "power": 95, "accuracy": 95, "pp": 10},
    {"name": "11 autres attaques cohérentes en français inspirées des types et des sample_moves_en des deux parents (mélange Physique, Spécial et Statut)", "type": "Type2 in French", "category": "Physique", "power": 80, "accuracy": 100, "pp": 15}
  ],
  "prompts": {
    "front": "Detailed English 3D CGI studio render prompt (150-210 words). MUST open with 2 precise sentences locking Parent 1's exact canonical facial geometry (exact head silhouette, eye shape/placement, snout/beak/trunk/mouth or mouthless face, ears, and iconic expression — faithfully Nintendo-styled, NEVER generic fantasy gargoyle/dragon/realistic animal) while explicitly recoloring and re-texturing its skin/surface with Parent 2's palette and living material, followed by a deeply mutated organic hybrid body (55-60% Parent 1 skeleton / 40-45% Parent 2 colors, material, limbs, tail and anatomical traits — strictly anti-cosplay, NEVER an unaltered Parent 1 wearing an accessory), rendered as a tangible 3D sculpted vinyl collectible figurine (Super Smash Bros. Ultimate / Nintendo Amiibo / Pixar 3D character render, Blender Cycles, smooth matte-satin PVC/clay surfaces, soft volumetric 3D shading, ambient occlusion, glossy 3D glass eyes — NEVER 2D illustration, NEVER digital painting, NEVER painterly brushstrokes, NEVER outlines), zero ground shadow, zero drop shadow, isolated full-body three-quarter front view on a pure flat white background.",
    "back": "Detailed English 3D CGI edit prompt (80-120 words) instructing to render the EXACT same creature from the reference image in a true three-quarter back battle view (body and head/snout MUST face toward the RIGHT side of the frame in lost profile, STRICTLY NEVER facing left, NOT looking at the camera), preserving identical colors, materials, and proportions, zero ground shadow, isolated on a transparent background.",
    "gif": "Detailed English 3-second animation prompt (60-90 words): single unbroken continuous shot, fixed camera, solid pure pitch-black background (#000000), animate the exact creature from the reference image executing its signature attack with dynamic 3D Nintendo game motion and reactive lighting, then returning smoothly to idle battle stance. No scene cuts, no dialogue, no text."
  }
}

Allowed French types ONLY: Plante, Normal, Ténèbres, Dragon, Eau, Électrik, Spectre, Acier, Feu, Fée, Sol, Glace, Combat, Vol, Insecte, Roche, Poison, Psy.
Calibrate the 6 stats naturally to match the target Base Stat Total (BST) given in the user message (which reflects the true power tier of both parents, from ~300 base creatures up to ~680+ legendaries). Also match visual proportions/aura to that tier (cute compact base form vs imposing legendary). The "moves" array MUST contain EXACTLY 12 moves in French (starting with signature_move), coherent with the creature types and parents.
"""


def get_client(api_version: str | None = None) -> genai.Client:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError(
            "Variable GEMINI_API_KEY manquante. Ajoute-la dans GitHub > Settings > Secrets and variables > Actions."
        )
    if api_version:
        return genai.Client(api_key=api_key, http_options={"api_version": api_version})
    return genai.Client(api_key=api_key)


def load_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def save_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def slugify(name: str) -> str:
    clean = name.lower().strip()
    replacements = {
        "é": "e", "è": "e", "ê": "e", "ë": "e",
        "à": "a", "â": "a", "ä": "a",
        "î": "i", "ï": "i", "ô": "o", "ö": "o",
        "ù": "u", "û": "u", "ü": "u", "ç": "c",
    }
    for k, v in replacements.items():
        clean = clean.replace(k, v)
    clean = re.sub(r"[^a-z0-9]+", "-", clean).strip("-")
    return clean or "fusion"


def fetch_pokeapi_context(slug: str) -> dict[str, Any]:
    """Récupère les types et mensurations sur PokéAPI (fallback silencieux si indisponible)."""
    try:
        r = requests.get(f"https://pokeapi.co/api/v2/pokemon/{slug}", timeout=8)
        if r.status_code != 200:
            return {}
        d = r.json()
        moves_en = []
        for m in d.get("moves", []):
            m_name = (m.get("move") or {}).get("name")
            if m_name:
                moves_en.append(m_name)
        stat_map = {
            "hp": "PV",
            "attack": "ATK",
            "defense": "DEF",
            "special-attack": "ATK S",
            "special-defense": "DEF S",
            "speed": "VIT",
        }
        base_stats = {}
        for s in d.get("stats", []):
            sname = (s.get("stat") or {}).get("name")
            if sname in stat_map:
                base_stats[stat_map[sname]] = int(s.get("base_stat", 70))
        bst = sum(base_stats.values()) if base_stats else None
        return {
            "types_en": [t["type"]["name"] for t in d.get("types", [])],
            "height_m": round(d.get("height", 10) / 10.0, 1),
            "weight_kg": round(d.get("weight", 100) / 10.0, 1),
            "base_stats": base_stats,
            "bst": bst,
            "sample_moves_en": moves_en[:24],
        }
    except Exception:
        return {}


def with_retry(fn, retries: int = 3, base_delay: float = 4.0):
    last_err = None
    for attempt in range(retries):
        try:
            return fn()
        except Exception as exc:
            last_err = exc
            if attempt == retries - 1:
                raise
            wait = base_delay * (2 ** attempt)
            print(f"[Retry {attempt + 1}/{retries - 1}] Erreur: {exc} — nouvelle tentative dans {wait:.0f}s...")
            time.sleep(wait)
    raise last_err


def _build_fusion_user_msg(parent_a: tuple[str, str, int], parent_b: tuple[str, str, int]) -> str:
    """Prépare le brief PokéAPI + calibration dynamique du BST pour le modèle texte (Gemini ou fal.ai)."""
    name_a, slug_a, gen_a = parent_a
    name_b, slug_b, gen_b = parent_b
    meta_a = fetch_pokeapi_context(slug_a)
    meta_b = fetch_pokeapi_context(slug_b)

    bst_a = meta_a.get("bst")
    bst_b = meta_b.get("bst")
    if isinstance(bst_a, int) and isinstance(bst_b, int):
        avg_bst = round((bst_a + bst_b) / 2)
    elif isinstance(bst_a, int):
        avg_bst = bst_a
    elif isinstance(bst_b, int):
        avg_bst = bst_b
    else:
        avg_bst = 520

    min_bst = max(260, round(avg_bst * 0.95))
    max_bst = min(720, round(avg_bst * 1.05))
    if avg_bst < 420:
        tier_hint = "Base / First-stage creature (compact, cute, nimble proportions)"
    elif avg_bst < 500:
        tier_hint = "Intermediate / Mid-stage creature (balanced agile build)"
    elif avg_bst < 590:
        tier_hint = "Elite / Final-evolution creature (strong, iconic hero build)"
    elif avg_bst < 650:
        tier_hint = "Pseudo-Legendary creature (imposing, powerful silhouette)"
    else:
        tier_hint = "Legendary / Mythical creature (majestic, regal, extraordinary presence)"

    user_msg = (
        f"Create a bold organic hybrid creature fusion at the 55-60% / 40-45% balance (STRICTLY ANTI-COSPLAY):\n"
        f"- PARENT 1 [55-60% — LOCKED FACIAL GEOMETRY, BASE SKELETON & NAME ROOT FIRST]: {name_a} (English/API name: {slug_a}, Gen {gen_a}, meta: {json.dumps(meta_a)})\n"
        f"- PARENT 2 [40-45% — CHROMATIC PALETTE, LIVING MATERIAL & DEEP ANATOMICAL MUTATIONS]: {name_b} (English/API name: {slug_b}, Gen {gen_b}, meta: {json.dumps(meta_b)})\n\n"
        f"CRITICAL IDENTITY CHECK:\n"
        f"- Anyone looking at the image must IMMEDIATELY recognize BOTH {name_a} (from its exact facial geometry, eyes, expression and base skeleton) AND {name_b} (from the transferred colors, body material/texture, and organically mutated limbs/tail/anatomy).\n"
        f"- NEVER output a cosplay version (do NOT leave {name_a} in its original colors simply wearing an accessory from {name_b}).\n"
        f"- The French name MUST start with the primary root of {name_a}.\n\n"
        f"POWER TIER & STATS CALIBRATION:\n"
        f"- Target Base Stat Total (sum of PV+ATK+DEF+ATK S+DEF S+VIT): between {min_bst} and {max_bst} (parents average: {avg_bst}).\n"
        f"- Tier archetype: {tier_hint}.\n"
        f"- Blend each individual stat naturally from both parents' base_stats.\n\n"
        f"Remember: NEVER mention '{name_a}', '{slug_a}', '{name_b}', '{slug_b}', or 'Pokemon' inside prompts.front, prompts.back, or prompts.gif."
    )

    return user_msg


def _parse_json_spec(raw_text: str, name_a: str, name_b: str) -> dict[str, Any]:
    raw = (raw_text or "").strip()
    if raw.startswith("```"):
        raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw, flags=re.DOTALL).strip()
    # Si le LLM ajoute du texte autour du bloc JSON, extraire le premier objet {...}
    if not raw.startswith("{"):
        start = raw.find("{")
        end = raw.rfind("}")
        if start != -1 and end > start:
            raw = raw[start : end + 1]
    spec = json.loads(raw)
    spec["parents"] = [name_a, name_b]
    return spec


def design_fusion_spec_gemini(parent_a: tuple[str, str, int], parent_b: tuple[str, str, int]) -> dict[str, Any]:
    """Appelle Gemini texte (Structured JSON) pour concevoir la créature et ses 3 prompts."""
    client = get_client()
    user_msg = _build_fusion_user_msg(parent_a, parent_b)

    def _call():
        return client.models.generate_content(
            model=TEXT_MODEL,
            contents=user_msg,
            config=types.GenerateContentConfig(
                system_instruction=MASTER_SYSTEM_PROMPT,
                response_mime_type="application/json",
            ),
        )

    resp = with_retry(_call)
    return _parse_json_spec(resp.text or "", parent_a[0], parent_b[0])


def _extract_image_from_response(response) -> Image.Image:
    candidates = getattr(response, "candidates", None) or []
    for cand in candidates:
        content = getattr(cand, "content", None)
        parts = getattr(content, "parts", None) or []
        for part in parts:
            if getattr(part, "thought", False):
                continue
            inline = getattr(part, "inline_data", None)
            if inline and getattr(inline, "data", None):
                data = inline.data
                if isinstance(data, str):
                    data = base64.b64decode(data)
                return Image.open(io.BytesIO(data)).convert("RGBA")
    raise ValueError("Aucune image retournée dans la réponse Gemini.")


def _has_real_transparency(img: Image.Image) -> bool:
    if img.mode != "RGBA":
        return False
    alpha = img.getchannel("A")
    lo, hi = alpha.getextrema()
    return lo < 20 and hi > 200


def _fallback_remove_white_bg(img: Image.Image, threshold: int = 242) -> Image.Image:
    """Fallback léger (flood-fill depuis les 4 coins) si un modèle retourne un fond blanc opaque."""
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    visited = bytearray(w * h)
    stack = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]

    def is_bg(r, g, b, a):
        return a == 0 or (r >= threshold and g >= threshold and b >= threshold)

    while stack:
        x, y = stack.pop()
        if x < 0 or y < 0 or x >= w or y >= h:
            continue
        idx = y * w + x
        if visited[idx]:
            continue
        r, g, b, a = px[x, y]
        if not is_bg(r, g, b, a):
            continue
        visited[idx] = 1
        px[x, y] = (r, g, b, 0)
        stack.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    return rgba


def _normalize_sprite_png(img: Image.Image, canvas_size: int = 1024, margin_ratio: float = 0.08) -> Image.Image:
    """Garantit un PNG RGBA transparent, recadré proprement et centré pour Pokinder & Pokefight."""
    rgba = img.convert("RGBA")
    if not _has_real_transparency(rgba):
        try:
            from rembg import remove  # type: ignore
            buf = io.BytesIO()
            rgba.save(buf, format="PNG")
            out = remove(buf.getvalue())
            rgba = Image.open(io.BytesIO(out)).convert("RGBA")
        except Exception:
            rgba = _fallback_remove_white_bg(rgba)

    bbox = rgba.getbbox()
    if not bbox:
        return rgba

    cropped = rgba.crop(bbox)
    cw, ch = cropped.size
    max_side = int(canvas_size * (1.0 - 2.0 * margin_ratio))
    scale = min(max_side / cw, max_side / ch)
    new_w = max(1, int(round(cw * scale)))
    new_h = max(1, int(round(ch * scale)))
    resized = cropped.resize((new_w, new_h), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    offset_x = (canvas_size - new_w) // 2
    offset_y = (canvas_size - new_h) // 2
    canvas.paste(resized, (offset_x, offset_y), resized)
    return canvas


def generate_front_png_gemini(prompt: str, out_path: Path) -> Path:
    """Génère la vue de FACE en PNG RGBA transparent natif (Nano Banana 3)."""
    client = get_client()

    full_prompt = (
        f"{prompt}\n\n"
        "CRITICAL RENDERING REQUIREMENTS: True lineless 3D sculpted CGI character render "
        "(Super Smash Bros. Ultimate / Nintendo Switch hero model quality). "
        "Zero 2D black outlines, zero cel-shading, zero ground shadow, zero drop shadow, zero outer glow. "
        "Fully isolated single creature centered in frame with crisp clean edges on a transparent background."
    )

    # Note: ne jamais passer temperature/top_p/seed sur gemini-nano-banana-3
    def _call():
        try:
            img_cfg = types.ImageConfig(
                aspect_ratio="1:1",
                image_size="1K",
            )
        except Exception:
            img_cfg = types.ImageConfig(
                aspect_ratio="1:1",
                image_size="1K",
            )
        return client.models.generate_content(
            model=IMAGE_MODEL,
            contents=full_prompt,
            config=types.GenerateContentConfig(
                response_modalities=["IMAGE"],
                image_config=img_cfg,
            ),
        )

    resp = with_retry(_call)
    raw_img = _extract_image_from_response(resp)
    final_img = _normalize_sprite_png(raw_img)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    final_img.save(out_path, format="PNG", optimize=True)
    return out_path


def generate_back_png_gemini(front_path: Path, back_prompt: str, out_path: Path) -> Path:
    """Génère la vue de DOS cohérente (profil perdu pour Pokefight) en PNG RGBA transparent."""
    if not front_path.exists():
        raise FileNotFoundError(f"Image de face introuvable : {front_path}")

    client = get_client()
    ref_img = Image.open(front_path).convert("RGBA")

    full_prompt = (
        "Using the attached image as the exact character reference, render the TRUE THREE-QUARTER BACK VIEW "
        "of this EXACT same creature, framed for the player's side of a monster-battler arena. "
        "CRITICAL ORIENTATION: the creature's body and head/snout MUST be oriented toward the RIGHT side of the frame (facing away toward the upper-right in lost profile, STRICTLY NEVER facing left, DO NOT turn the head to look at the camera). "
        f"{back_prompt}\n\n"
        "Keep 100% identical colors, proportions, markings, smooth lineless 3D CGI Nintendo Switch rendering, "
        "zero 2D black outlines, zero ground shadow, zero outer glow, transparent background."
    )

    def _call():
        try:
            img_cfg = types.ImageConfig(
                aspect_ratio="1:1",
                image_size="1K",
            )
        except Exception:
            img_cfg = types.ImageConfig(
                aspect_ratio="1:1",
                image_size="1K",
            )
        return client.models.generate_content(
            model=IMAGE_MODEL,
            contents=[ref_img, full_prompt],
            config=types.GenerateContentConfig(
                response_modalities=["IMAGE"],
                image_config=img_cfg,
            ),
        )

    resp = with_retry(_call)
    raw_img = _extract_image_from_response(resp)
    final_img = _normalize_sprite_png(raw_img)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    final_img.save(out_path, format="PNG", optimize=True)
    return out_path


def _compose_on_black_jpeg(rgba_path: Path) -> str:
    """Place le PNG transparent sur un fond noir pur 9:16 pour guider Gemini Omni 1.2 Flash."""
    sprite = Image.open(rgba_path).convert("RGBA")
    canvas = Image.new("RGB", (720, 1280), (0, 0, 0))
    target_w = 580
    sprite_resized = sprite.resize((target_w, target_w), Image.Resampling.LANCZOS)
    pos = ((720 - target_w) // 2, (1280 - target_w) // 2)
    canvas.paste(sprite_resized, pos, sprite_resized)
    buf = io.BytesIO()
    canvas.save(buf, format="JPEG", quality=92)
    return base64.b64encode(buf.getvalue()).decode("ascii")


def generate_attack_webp_gemini(front_path: Path, gif_prompt: str, out_webp_path: Path) -> Path:
    """Génère un clip d'attaque 3s via Gemini Omni 1.2 Flash puis le convertit en WebP animé léger."""
    if not front_path.exists():
        raise FileNotFoundError(f"Image de face introuvable : {front_path}")

    client = get_client(api_version="v1beta")
    ref_b64 = _compose_on_black_jpeg(front_path)

    full_prompt = (
        "Single continuous unbroken 3-second shot, fixed camera, 100% solid pure pitch-black background (#000000). "
        "Use the attached image as the exact character appearance reference: keep its exact 3D sculpted Nintendo model, "
        "proportions, colors, and smooth shading consistent throughout. "
        f"{gif_prompt} "
        "No scene cuts, no background scenery, no text, no UI, no dialogue."
    )

    def _call():
        return client.interactions.create(
            model=VIDEO_MODEL,
            input=[
                {"type": "image", "data": ref_b64, "mime_type": "image/jpeg"},
                {"type": "text", "text": full_prompt},
            ],
            response_format={
                "type": "video",
                "duration": VIDEO_DURATION,
                "resolution": VIDEO_RESOLUTION,
                "aspect_ratio": "9:16",
            },
        )

    interaction = with_retry(_call, retries=2, base_delay=8.0)

    video_bytes: bytes | None = None
    out_vid = getattr(interaction, "output_video", None)
    if out_vid and getattr(out_vid, "data", None):
        raw_data = out_vid.data
        video_bytes = base64.b64decode(raw_data) if isinstance(raw_data, str) else raw_data
    elif hasattr(interaction, "outputs"):
        for item in interaction.outputs or []:
            if getattr(item, "type", "") == "video" and getattr(item, "data", None):
                raw_data = item.data
                video_bytes = base64.b64decode(raw_data) if isinstance(raw_data, str) else raw_data
                break

    if not video_bytes:
        raise RuntimeError("Gemini Omni n'a retourné aucune donnée vidéo (vérifie la facturation API payante).")

    tmp_mp4 = out_webp_path.with_suffix(".tmp.mp4")
    tmp_mp4.write_bytes(video_bytes)

    try:
        vf = "scale='min(720,iw)':-2:flags=lanczos,fps=15"
        cmd = [
            "ffmpeg", "-y",
            "-i", str(tmp_mp4),
            "-vf", vf,
            "-vcodec", "libwebp",
            "-loop", "0",
            "-lossless", "0",
            "-q:v", "78",
            "-preset", "picture",
            "-an",
            str(out_webp_path),
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    finally:
        if tmp_mp4.exists():
            tmp_mp4.unlink()

    return out_webp_path


# =========================================================
# OUTIL COMMUN : CONVERSION MP4 -> WEBP ANIMÉ
# =========================================================

def _convert_mp4_to_webp(mp4_path: Path, out_webp_path: Path) -> Path:
    """Convertit un clip MP4 en WebP animé 512x512 en boucle via ffmpeg."""
    out_webp_path.parent.mkdir(parents=True, exist_ok=True)
    vf = "scale='min(720,iw)':-2:flags=lanczos,fps=15"
    cmd = [
        "ffmpeg", "-y",
        "-i", str(mp4_path),
        "-vf", vf,
        "-vcodec", "libwebp",
        "-loop", "0",
        "-lossless", "0",
        "-q:v", "78",
        "-preset", "picture",
        "-an",
        str(out_webp_path),
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    return out_webp_path


# =========================================================
# ADAPTEUR 100% FAL.AI (Texte OpenRouter auto-résilient + Nano Banana / FLUX + BiRefNet + Kling)
# Utilise des Data URI base64 (aucun appel à l'ancien endpoint storage -> zéro erreur 403)
# =========================================================

class _FalHttpError(RuntimeError):
    def __init__(self, status_code: int, endpoint: str, detail: str):
        super().__init__(f"Erreur fal.ai HTTP {status_code} sur {endpoint} : {detail}")
        self.status_code = status_code
        self.endpoint = endpoint
        self.detail = detail


_OPENROUTER_LIVE_MODELS_CACHE: list[str] | None = None
_WORKING_FAL_TEXT_MODEL: str | None = None
_WORKING_FAL_IMAGE_MODEL: str | None = None
_WORKING_FAL_EDIT_MODEL: str | None = None


def _fal_headers() -> dict[str, str]:
    key = (os.getenv("FAL_KEY") or os.getenv("FAL_API_KEY") or "").strip()
    if not key:
        raise RuntimeError("FAL_KEY manquant dans les Secrets GitHub Actions.")
    return {
        "Authorization": f"Key {key}",
        "Content-Type": "application/json",
    }


def _fal_post(endpoint: str, payload: dict[str, Any], timeout: int = 180) -> dict[str, Any]:
    url = f"https://fal.run/{endpoint.lstrip('/')}"
    r = requests.post(url, headers=_fal_headers(), json=payload, timeout=timeout)
    if not r.ok:
        detail = (r.text or "").strip()[:600]
        raise _FalHttpError(r.status_code, endpoint, detail)
    return r.json()


def _fal_call_transient_retry(fn, retries: int = 2, base_delay: float = 4.0):
    """Réessaie uniquement sur erreurs transitoires (429/5xx/réseau), jamais sur 400/401/403/404/422."""
    last_err = None
    for attempt in range(retries):
        try:
            return fn()
        except _FalHttpError as exc:
            last_err = exc
            if exc.status_code in (400, 401, 403, 404, 422):
                raise
            if attempt == retries - 1:
                raise
            wait = base_delay * (2 ** attempt)
            print(f"[Retry {attempt + 1}/{retries - 1}] {exc} — nouvelle tentative dans {wait:.0f}s...")
            time.sleep(wait)
        except Exception as exc:
            last_err = exc
            if attempt == retries - 1:
                raise
            wait = base_delay * (2 ** attempt)
            print(f"[Retry {attempt + 1}/{retries - 1}] Erreur réseau: {exc} — nouvelle tentative dans {wait:.0f}s...")
            time.sleep(wait)
    raise last_err


def _dedupe_keep_order(items: list[str]) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for it in items:
        clean = (it or "").strip()
        if clean and clean not in seen:
            seen.add(clean)
            out.append(clean)
    return out


def _fetch_openrouter_live_models() -> list[str]:
    """Interroge le catalogue public OpenRouter (sans clé) pour trouver des modèles actifs à coup sûr."""
    global _OPENROUTER_LIVE_MODELS_CACHE
    if _OPENROUTER_LIVE_MODELS_CACHE is not None:
        return _OPENROUTER_LIVE_MODELS_CACHE
    try:
        r = requests.get("https://openrouter.ai/api/v1/models", timeout=8)
        if r.ok:
            data = r.json().get("data") or []
            ids = [str(m.get("id") or "").strip() for m in data if isinstance(m, dict) and m.get("id")]
            _OPENROUTER_LIVE_MODELS_CACHE = ids
            return ids
    except Exception as exc:
        print(f"[Info] Catalogue OpenRouter non joignable ({exc}) — utilisation de la liste de secours.")
    _OPENROUTER_LIVE_MODELS_CACHE = []
    return []


def _get_fal_text_candidates() -> list[str]:
    """Construit une liste ordonnée de modèles texte actifs pour fal.ai openrouter/router."""
    candidates: list[str] = []
    if _WORKING_FAL_TEXT_MODEL:
        candidates.append(_WORKING_FAL_TEXT_MODEL)

    env_model = (os.getenv("FAL_TEXT_MODEL") or "").strip()
    if env_model:
        candidates.append(env_model)

    live_ids = _fetch_openrouter_live_models()
    if live_ids:
        live_set = set(live_ids)
        preferred_exact = [
            "google/gemini-3-flash",
            "google/gemini-3-flash-preview",
            "google/gemini-2.5-flash-lite",
            "openai/gpt-4.1-mini",
            "openai/gpt-5-mini",
            "openai/gpt-4o-mini",
            "anthropic/claude-haiku-4.5",
            "anthropic/claude-3.5-haiku",
            "google/gemini-2.5-pro",
            "deepseek/deepseek-chat-v3-0324",
            "meta-llama/llama-3.3-70b-instruct",
        ]
        for m in preferred_exact:
            if m in live_set:
                candidates.append(m)

        # Découverte dynamique de tout modèle flash/mini récent actif (hors variantes :free)
        for m in sorted(live_ids, reverse=True):
            if ":free" in m or ":extended" in m:
                continue
            if (m.startswith("google/gemini-") and "flash" in m) or (m.startswith("openai/gpt-") and "mini" in m):
                candidates.append(m)

    candidates.extend([
        "openai/gpt-4.1-mini",
        "openai/gpt-4o-mini",
        "google/gemini-3-flash-preview",
        "google/gemini-2.5-flash-lite",
        "anthropic/claude-haiku-4.5",
        "anthropic/claude-3.5-haiku",
        "meta-llama/llama-3.3-70b-instruct",
        "openrouter/auto",
    ])
    return _dedupe_keep_order(candidates)


def _fal_image_to_data_uri(path: Path, bg_rgb: tuple[int, int, int] = (255, 255, 255), max_side: int = 1024) -> str:
    """Encode une image locale en Data URI base64 (officiellement acceptée par image_url sur fal.ai)."""
    if not path.exists():
        raise FileNotFoundError(f"Image introuvable : {path}")
    src = Image.open(path).convert("RGBA")
    w, h = src.size
    if max(w, h) > max_side:
        scale = max_side / max(w, h)
        src = src.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.Resampling.LANCZOS)
    canvas = Image.new("RGB", src.size, bg_rgb)
    canvas.paste(src, (0, 0), src)
    buf = io.BytesIO()
    canvas.save(buf, format="JPEG", quality=92, optimize=True)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/jpeg;base64,{b64}"


def _download_bytes(url: str, timeout: int = 120) -> bytes:
    r = requests.get(url, timeout=timeout)
    r.raise_for_status()
    return r.content


def design_fusion_spec_fal(parent_a: tuple[str, str, int], parent_b: tuple[str, str, int]) -> dict[str, Any]:
    """Génère la fiche JSON complète via fal.ai openrouter/router avec bascule automatique si un modèle est retiré."""
    global _WORKING_FAL_TEXT_MODEL
    user_msg = _build_fusion_user_msg(parent_a, parent_b)
    candidates = _get_fal_text_candidates()
    last_err: Exception | None = None

    for text_model in candidates[:8]:
        print(f"[Pokinder/fal.ai] Conception JSON via openrouter/router ({text_model})...")
        try:
            data = _fal_call_transient_retry(
                lambda m=text_model: _fal_post(
                    "openrouter/router",
                    {
                        "model": m,
                        "system_prompt": (
                            MASTER_SYSTEM_PROMPT
                            + "\n\nCRITICAL: Return ONLY a single valid raw JSON object matching the schema. "
                            "Do NOT include markdown fences, comments, or any explanatory text."
                        ),
                        "prompt": user_msg,
                        "temperature": 0.7,
                    },
                    timeout=120,
                ),
                retries=2,
                base_delay=4.0,
            )
            raw_output = data.get("output") or ""
            if not raw_output:
                raise RuntimeError(f"fal.ai openrouter/router ({text_model}) n'a retourné aucun texte.")
            spec = _parse_json_spec(raw_output, parent_a[0], parent_b[0])
            _WORKING_FAL_TEXT_MODEL = text_model
            return spec
        except _FalHttpError as exc:
            last_err = exc
            if exc.status_code in (401, 403):
                raise
            print(f"[WARN] Modèle texte {text_model} indisponible (HTTP {exc.status_code}) — essai du modèle suivant...")
        except (json.JSONDecodeError, ValueError) as exc:
            last_err = exc
            print(f"[WARN] JSON invalide retourné par {text_model} ({exc}) — essai du modèle suivant...")
        except Exception as exc:
            last_err = exc
            print(f"[WARN] Échec avec {text_model} ({exc}) — essai du modèle suivant...")

    raise RuntimeError(f"Aucun modèle texte OpenRouter n'a répondu correctement. Dernière erreur : {last_err}")


def _fal_remove_background(image_url: str) -> bytes | None:
    """Détourage neuronal pro via fal-ai/birefnet/v2 (supprime fond blanc + ombres grises sous les pattes)."""
    bg_model = (os.getenv("FAL_BG_REMOVE_MODEL") or "fal-ai/birefnet/v2").strip()
    if bg_model.lower() in ("none", "off", "false", "local"):
        return None
    try:
        print(f"[Pokinder/fal.ai] Détourage neuronal propre via {bg_model}...")
        payload: dict[str, Any] = {
            "image_url": image_url,
            "output_format": "png",
        }
        if "birefnet" in bg_model.lower():
            payload["model"] = "General Use (Heavy)"
            payload["operating_resolution"] = "1024x1024"
            payload["refine_foreground"] = True
        res = _fal_call_transient_retry(lambda: _fal_post(bg_model, payload, timeout=120), retries=2, base_delay=3.0)
        out_url = (res.get("image") or {}).get("url") or ((res.get("images") or [{}])[0].get("url"))
        if out_url:
            return _download_bytes(out_url, timeout=120)
    except Exception as exc:
        print(f"[WARN] Détourage {bg_model} indisponible ({exc}) — fallback local.")
    return None


def _is_nano_banana_model(model: str) -> bool:
    return "nano-banana" in model.lower()


def _sanitize_prompt_for_3d(prompt: str) -> str:
    """Élimine les mots qui poussent certains modèles (FLUX) vers l'illustration 2D plate."""
    cleaned = re.sub(r"\banime[-\s]?inspired eyes\b", "glossy 3D glass sphere eyes", prompt, flags=re.IGNORECASE)
    cleaned = re.sub(r"\banime eyes\b", "glossy 3D glass sphere eyes", cleaned, flags=re.IGNORECASE)
    return cleaned


def _build_fal_front_payload(model: str, full_prompt: str) -> dict[str, Any]:
    if _is_nano_banana_model(model):
        payload: dict[str, Any] = {
            "prompt": full_prompt,
            "aspect_ratio": "1:1",
            "num_images": 1,
            "output_format": "png",
        }
        if "nano-banana-2" in model.lower() or "nano-banana-pro" in model.lower():
            payload["resolution"] = "1K"
        return payload
    return {
        "prompt": full_prompt,
        "image_size": "square_hd",
        "num_inference_steps": 28,
        "guidance_scale": 3.5,
        "num_images": 1,
        "output_format": "png",
    }


def generate_front_png_fal(prompt: str, out_path: Path) -> Path:
    global _WORKING_FAL_IMAGE_MODEL
    candidates = _dedupe_keep_order([
        _WORKING_FAL_IMAGE_MODEL or "",
        os.getenv("FAL_IMAGE_MODEL") or "",
        "fal-ai/nano-banana-2",
        "fal-ai/nano-banana-pro",
        "fal-ai/nano-banana",
        "google/nano-banana-2.1",
        "fal-ai/flux-pro/v1.1",
        "fal-ai/flux/dev",
    ])

    clean_prompt = _sanitize_prompt_for_3d(prompt)
    full_prompt = (
        "3D CGI studio product render of a physical sculpted matte-satin vinyl Nintendo collectible figurine "
        "(Blender Cycles, Octane 3D render, Super Smash Bros. Ultimate / Pixar 3D character asset, "
        "tactile rounded 3D volumes, smooth clay/PVC shading, soft ambient occlusion, soft studio rim light). "
        f"{clean_prompt}\n\n"
        "STRICT STYLE RULES: True 3D sculpted figurine look ONLY. NOT a 2D illustration, NOT digital painting, "
        "NOT fantasy card concept art, NOT painterly brushstrokes, zero 2D outlines, zero cel-shading. "
        "Isolated full-body single creature floating centered on a 100% flat pure white background (#FFFFFF), "
        "zero floor, zero ground shadow, zero contact shadow under the feet."
    )

    last_err: Exception | None = None
    data: dict[str, Any] | None = None
    chosen_model = candidates[0]

    for model in candidates:
        print(f"[Pokinder/fal.ai] Génération FACE via {model}...")
        payload = _build_fal_front_payload(model, full_prompt)
        try:
            data = _fal_call_transient_retry(lambda m=model, p=payload: _fal_post(m, p, timeout=180), retries=2, base_delay=5.0)
            chosen_model = model
            _WORKING_FAL_IMAGE_MODEL = model
            break
        except _FalHttpError as exc:
            last_err = exc
            if exc.status_code in (401, 403):
                raise
            print(f"[WARN] Modèle FACE {model} indisponible (HTTP {exc.status_code}) — essai du modèle suivant...")

    if not data:
        raise RuntimeError(f"Échec génération FACE fal.ai sur tous les modèles. Dernière erreur : {last_err}")

    images = data.get("images") or []
    if not images or not images[0].get("url"):
        raise RuntimeError(f"fal.ai n'a retourné aucune image FACE pour {chosen_model}")

    gen_url = images[0]["url"]
    cutout_bytes = _fal_remove_background(gen_url)
    raw_bytes = cutout_bytes if cutout_bytes else _download_bytes(gen_url)
    raw_img = Image.open(io.BytesIO(raw_bytes)).convert("RGBA")
    final_img = _normalize_sprite_png(raw_img)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    final_img.save(out_path, format="PNG", optimize=True)
    return out_path


def _build_fal_edit_payload(edit_model: str, full_prompt: str, img_data_uri: str) -> dict[str, Any]:
    if _is_nano_banana_model(edit_model):
        payload: dict[str, Any] = {
            "prompt": full_prompt,
            "image_urls": [img_data_uri],
            "aspect_ratio": "1:1",
            "num_images": 1,
            "output_format": "png",
        }
        if "nano-banana-2" in edit_model.lower() or "nano-banana-pro" in edit_model.lower():
            payload["resolution"] = "1K"
        return payload
    return {
        "prompt": full_prompt,
        "image_url": img_data_uri,
        "output_format": "png",
    }


def generate_back_png_fal(front_path: Path, back_prompt: str, out_path: Path) -> Path:
    global _WORKING_FAL_EDIT_MODEL
    candidates = _dedupe_keep_order([
        _WORKING_FAL_EDIT_MODEL or "",
        os.getenv("FAL_EDIT_MODEL") or "",
        "fal-ai/nano-banana-2/edit",
        "fal-ai/nano-banana-pro/edit",
        "fal-ai/nano-banana/edit",
        "google/nano-banana-2.1/edit",
        "fal-ai/flux-pro/kontext",
    ])

    img_data_uri = _fal_image_to_data_uri(front_path, bg_rgb=(255, 255, 255), max_side=1024)
    clean_back = _sanitize_prompt_for_3d(back_prompt)
    full_prompt = (
        "Using the provided reference image of this exact 3D sculpted figurine, render its TRUE THREE-QUARTER BACK VIEW "
        "for the player's side of a battle arena: CRITICAL ORIENTATION — the creature's body and head/snout MUST be oriented "
        "toward the RIGHT side of the frame (facing away toward the upper-right in lost profile, STRICTLY NEVER facing left, "
        "DO NOT turn the head back to look at the camera). "
        f"{clean_back} "
        "Keep 100% identical sculpted 3D matte-satin vinyl figurine style, colors, proportions, and materials from the reference. "
        "Floating isolated on a 100% flat pure white background (#FFFFFF), strictly NO floor, NO ground shadow, "
        "NO contact shadow puddle under the feet, NO drop shadow, zero 2D outlines."
    )

    last_err: Exception | None = None
    data: dict[str, Any] | None = None
    chosen_model = candidates[0]

    for edit_model in candidates:
        print(f"[Pokinder/fal.ai] Génération DOS via {edit_model} (référence base64)...")
        payload = _build_fal_edit_payload(edit_model, full_prompt, img_data_uri)
        try:
            data = _fal_call_transient_retry(lambda m=edit_model, p=payload: _fal_post(m, p, timeout=180), retries=2, base_delay=5.0)
            chosen_model = edit_model
            _WORKING_FAL_EDIT_MODEL = edit_model
            break
        except _FalHttpError as exc:
            last_err = exc
            if exc.status_code in (401, 403):
                raise
            print(f"[WARN] Modèle DOS {edit_model} indisponible (HTTP {exc.status_code}) — essai du modèle suivant...")

    if not data:
        raise RuntimeError(f"Échec génération DOS fal.ai sur tous les modèles. Dernière erreur : {last_err}")

    images = data.get("images") or []
    if not images or not images[0].get("url"):
        raise RuntimeError(f"fal.ai n'a retourné aucune image DOS pour {chosen_model}")

    gen_url = images[0]["url"]
    cutout_bytes = _fal_remove_background(gen_url)
    raw_bytes = cutout_bytes if cutout_bytes else _download_bytes(gen_url)
    raw_img = Image.open(io.BytesIO(raw_bytes)).convert("RGBA")
    final_img = _normalize_sprite_png(raw_img)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    final_img.save(out_path, format="PNG", optimize=True)
    return out_path


def generate_attack_webp_fal(front_path: Path, gif_prompt: str, out_webp_path: Path) -> Path:
    video_model = (os.getenv("FAL_VIDEO_MODEL") or "fal-ai/kling-video/v1.6/pro/image-to-video").strip()
    print(f"[Pokinder/fal.ai] Génération GIF/WebP via {video_model} (référence base64)...")
    img_data_uri = _fal_image_to_data_uri(front_path, bg_rgb=(0, 0, 0), max_side=720)

    full_prompt = (
        "Single continuous unbroken battle animation, fixed camera, 100% solid pure pitch-black background (#000000). "
        "Keep the exact 3D creature design, proportions, and colors from the reference image. "
        f"{gif_prompt} No scene cuts, no text, no UI."
    )

    def _call():
        return _fal_post(
            video_model,
            {
                "prompt": full_prompt,
                "image_url": img_data_uri,
                "duration": "5",
                "aspect_ratio": "1:1",
            },
            timeout=300,
        )

    data = _fal_call_transient_retry(_call, retries=2, base_delay=8.0)
    video_url = (data.get("video") or {}).get("url") or data.get("url")
    if not video_url:
        raise RuntimeError(f"fal.ai n'a retourné aucune vidéo pour {video_model}")

    tmp_mp4 = out_webp_path.with_suffix(".tmp.mp4")
    try:
        tmp_mp4.write_bytes(_download_bytes(video_url, timeout=180))
        _convert_mp4_to_webp(tmp_mp4, out_webp_path)
    finally:
        if tmp_mp4.exists():
            tmp_mp4.unlink()
    return out_webp_path


# =========================================================
# ROUTAGE AUTOMATIQUE GEMINI <-> FAL.AI
# =========================================================

def _image_provider() -> str:
    return (os.getenv("IMAGE_PROVIDER") or "gemini").strip().lower()


def _text_provider() -> str:
    # Si TEXT_PROVIDER n'est pas défini, suit automatiquement IMAGE_PROVIDER (ex: IMAGE_PROVIDER=fal => 100% fal.ai)
    explicit = (os.getenv("TEXT_PROVIDER") or "").strip().lower()
    return explicit or _image_provider()


def design_fusion_spec(parent_a: tuple[str, str, int], parent_b: tuple[str, str, int]) -> dict[str, Any]:
    if _text_provider() == "fal":
        return design_fusion_spec_fal(parent_a, parent_b)
    return design_fusion_spec_gemini(parent_a, parent_b)


def generate_front_png(prompt: str, out_path: Path) -> Path:
    if _image_provider() == "fal":
        return generate_front_png_fal(prompt, out_path)
    return generate_front_png_gemini(prompt, out_path)


def generate_back_png(front_path: Path, back_prompt: str, out_path: Path) -> Path:
    if _image_provider() == "fal":
        return generate_back_png_fal(front_path, back_prompt, out_path)
    return generate_back_png_gemini(front_path, back_prompt, out_path)


def generate_attack_webp(front_path: Path, gif_prompt: str, out_webp_path: Path) -> Path:
    if _image_provider() == "fal":
        return generate_attack_webp_fal(front_path, gif_prompt, out_webp_path)
    return generate_attack_webp_gemini(front_path, gif_prompt, out_webp_path)
