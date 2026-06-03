# Bibliothèque Cleverlearn — Parcours sur étagère

V3 Cloudflare-ready : catalogue client protégé par clés d’accès côté serveur, admin de création de liens, demandes et interactions centralisées via Cloudflare KV.

## Fichiers clés

- `index.html` : catalogue client. Accès uniquement avec `?key=...` ou saisie manuelle d’une clé.
- `admin.html` : espace privé en 3 onglets : clés d’accès, interactions, demandes parcours.
- `functions/api/*.js` : Cloudflare Pages Functions pour clés, validation, logs et demandes.
- `data/parcours.csv` : source des parcours avec colonnes `id,titre,matiere,cursus,duree,description,notions_file`.
- `data/notions/*.md` : aperçu des notions, avec titres `#`, sections `##` et items `-`.
- `wrangler.toml` : configuration Pages/KV à compléter avec les IDs KV.

## Déploiement Cloudflare Pages

### 1. Créer le projet Pages

Déployer ce dossier comme site statique Cloudflare Pages, idéalement via GitHub ou Direct Upload.

### 2. Créer un namespace KV

Dans Cloudflare : `Workers & Pages` → `KV` → créer un namespace, par exemple `cleverlearn-library`.

Créer aussi un namespace preview si vous utilisez `wrangler pages dev`.

### 3. Relier KV au projet Pages

Dans les paramètres du projet Pages : `Settings` → `Functions` → `KV namespace bindings`.

Ajouter :

- Variable binding : `CLEVERLEARN_KV`
- Namespace : celui créé à l’étape précédente

Ou compléter `wrangler.toml` :

```toml
[[kv_namespaces]]
binding = "CLEVERLEARN_KV"
id = "VOTRE_KV_ID_PROD"
preview_id = "VOTRE_KV_ID_PREVIEW"
```

### 4. Ajouter le code admin côté serveur

Dans Cloudflare Pages : `Settings` → `Environment variables`.

Ajouter :

- `ADMIN_CODE` = votre code admin secret

Le code admin n’est plus dans le JavaScript public.

### 5. Utiliser

1. Ouvrir `/admin.html`.
2. Entrer `ADMIN_CODE`.
3. Créer une clé depuis un ID prospect/client.
4. Copier le lien généré et l’envoyer.
5. Le prospect peut aussi saisir la clé manuellement sur l’écran `Accès réservé`.

## Tester localement

Avec Wrangler :

```bash
npx wrangler pages dev . --kv CLEVERLEARN_KV --binding ADMIN_CODE="votre-code"
```

Selon votre version de Wrangler, vous pouvez aussi configurer `ADMIN_CODE` dans `.dev.vars` :

```txt
ADMIN_CODE=votre-code
```

## Notes importantes

- Les clés, demandes et interactions sont maintenant stockées côté Cloudflare KV, pas dans le `localStorage`.
- KV est très bien pour cette V3 légère. Pour beaucoup de trafic ou un reporting plus structuré, passer à D1/Supabase/Airtable peut être préférable.
- La notification Slack pourra être ajoutée dans `functions/api/requests.js` après stockage de la demande.
