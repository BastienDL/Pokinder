# Pokinder

Application web mobile-first (HTML / CSS / Vanilla JS + PWA) de curation style Tinder pour générer, inspecter et sélectionner des fusions 3D destinées à **Pokefight**.

## Nouveautés incluses
- **Bouton Retourner (`DOS / FACE`, orange en haut à droite)** : rotation 3D fluide entre la vue de face et la vue de dos (et déclenchement automatique du workflow GitHub si la vue de dos manque).
- **Bouton `GIF` (cyan en bas à droite)** : lance l'animation d'attaque de la créature (lit le vrai GIF/WebP s'il est chargé, ou joue un aperçu d'attaque + déclenche la génération via GitHub Actions).
- **3 vues par carte (Stories)** : `Studio 3D`, `Arène Pokefight`, `Fiche Stats`.
- **Fiche `(i)`** : copie en 1 clic des prompts Face/Dos/GIF et import direct de tes propres PNG (face/dos) et GIF depuis ton téléphone ou PC.

## Déploiement sur GitHub Pages (2 minutes)
1. Dézippe le contenu de `pokinder.zip` directement à la racine de ton dépôt GitHub (`index.html` doit être à la racine).
2. Fais `git add . && git commit -m "init pokinder" && git push`.
3. Sur GitHub : **Settings → Pages → Build and deployment**, choisis la branche `main` et le dossier `/ (root)`.
4. Ouvre l'URL sur ton téléphone puis fais **Ajouter à l'écran d'accueil** pour profiter du mode plein écran (PWA).

## Activer la passerelle GitHub Actions (optionnel)
1. Dans **Settings → Secrets and variables → Actions**, ajoute `GEMINI_API_KEY`.
2. Crée un **Fine-grained Personal Access Token** limité à ce dépôt (droits `Contents: Read and write` et `Actions: Read and write`).
3. Dans l'appli Pokinder, touche l'icône engrenage en haut à droite et renseigne `tonpseudo/pokinder` + ton token (stocké uniquement sur ton appareil).
