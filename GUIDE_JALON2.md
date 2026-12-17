# Pokinder — Guide de mise en route du Jalon 2 (Moteur IA + GitHub Actions)

## 1. Déployer le ZIP dans `BastienDL/Pokinder`
Dézippe `pokinder-jalon2.zip` à la racine de ton dépôt en conservant les dossiers :
- `requirements.txt` (à la racine)
- `scripts/pokinder_core.py`, `scripts/generate_daily.py`, `scripts/generate_media.py`
- `js/app.js` (remplace l'ancien `js/app.js`)
- `data/history.json`
- `.github/workflows/daily-batch.yml` et `.github/workflows/on-action.yml`

> Attention : sur Windows/macOS, le dossier `.github` commence par un point et peut être masqué. Vérifie que `.github/workflows/` apparaît bien à la racine du dépôt GitHub.

## 2. Ajouter ta clé API Gemini dans GitHub Secrets
1. Crée une clé API sur **Google AI Studio** (`aistudio.google.com`) reliée à un projet avec facturation activée (Nano Banana 3 et Omni 1.2 Flash nécessitent le palier payant : ~0,034 $/image 1K, ~0,21 $/clip 3s).
2. Sur `BastienDL/Pokinder` : **Settings → Secrets and variables → Actions → New repository secret**.
3. Nom : `GEMINI_API_KEY` | Valeur : ta clé.

## 3. Lancer ton premier test (1 seule fusion)
1. Onglet **Actions** → **Pokinder — Batch Quotidien (IA)**.
2. Clique sur **Run workflow**, mets **`count` = `1`** puis lance.
3. En ~30 secondes, une créature 3D PNG transparente est ajoutée dans `data/pending.json`.
4. Ouvre `https://bastiendl.github.io/Pokinder/` et clique sur la pilule **Batch du jour ↻**.

## 4. Connecter les boutons DOS, GIF et Swipe Droit depuis ton mobile
1. Sur GitHub : **Settings (profil) → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Cible uniquement le dépôt **`BastienDL/Pokinder`**.
3. Permissions Repository : **Actions : Read and write** et **Contents : Read and write**.
4. Dans l'appli Pokinder, touche l'engrenage (⚙), entre `BastienDL/Pokinder` et ton token → la pastille passe au **vert**.
