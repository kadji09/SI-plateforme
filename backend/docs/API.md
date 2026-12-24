# API de la plateforme d’archivage des projets de SI

Base URL locale : `http://localhost:4000/api`. Sauf indication contraire, les routes renvoient du JSON. Les routes protégées utilisent `Authorization: Bearer <token>`.

> **État d'implémentation :** cette référence décrit le contrat attendu et distingue les routes montées des routes absentes. Le modèle SQL actuel ne fournit pas encore plusieurs colonnes requises; les routes de documents ne sont donc pas toutes exécutables avec les migrations présentes. Voir [les écarts connus du README](../README.md#écarts-connus).

## Formats communs

Liste paginée :

```json
{ "data": [], "pagination": { "page": 1, "limit": 12, "total": 0, "totalPages": 0 } }
```

Erreur :

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Données invalides.", "details": [{ "field": "title", "message": "est obligatoire" }] } }
```

Codes usuels : `400` validation/JSON/identifiant invalide, `401` authentification, `403` permission, `404` introuvable, `409` conflit, `413` corps/fichier trop lourd, `415` type de fichier refusé, `429` limite de tentatives, `500` erreur interne.
Codes métier : `WRONG_PASSWORD`, `PASSWORD_CHANGE_REQUIRED`, `SUPER_ADMIN_PROTECTED`, `ACCOUNT_EXPIRED`, `ACCOUNT_DISABLED`, `EMAIL_TAKEN`, `EXTRACTION_IN_PROGRESS`.

## Santé

### `GET /health` — implémentée

```http
GET /api/health
```

Réponse `200`: `{ "status": "ok" }`.

## Authentification

### `POST /auth/login` — implémentée

```http
POST /api/auth/login
Content-Type: application/json

{ "email": "admin@exemple.cm", "password": "Motdepasse1" }
```

Réponse `200`: `{ "token": "<jwt>", "user": { "id": 3, "fullName": "Awa Ngono", "email": "admin@exemple.cm", "role": "admin" } }` (administrateur). Les échecs de connexion renvoient le même message `401`.

**Super admin : deuxième étape (téléphone).** Pour le super admin, un email et un mot de passe corrects ne suffisent pas : la réponse `200` est `{ "phoneRequired": true, "challengeToken": "<jwt, valable 5 min>" }`, sans session. Le jeton d'étape ne permet d'appeler que `POST /auth/verify-phone` (il est refusé partout ailleurs). Si aucun téléphone n'est enregistré pour le super admin : `403 PHONE_NOT_CONFIGURED`.

### `POST /auth/verify-phone` — implémentée

```http
POST /api/auth/verify-phone
Content-Type: application/json

{ "challengeToken": "<jwt de l'étape 1>", "phone": "+237 6 00 00 00 00" }
```

Réponse `200` : `{ "token": "<jwt>", "user": { ... } }` (comme `/auth/login`). Le numéro est comparé sans tenir compte des espaces, tirets, points et parenthèses. Erreurs : `401 INVALID_PHONE` (mauvais numéro), `401 INVALID_CHALLENGE` (jeton d'étape expiré ou invalide), `429 RATE_LIMITED` (5 échecs par IP en 15 minutes).

### `POST /auth/logout` — non implémentée

Contrat prévu : authentifié, journalise la déconnexion et répond `204`. Le serveur actuel ne monte pas cette route.

### `GET /auth/me` — implémentée

```http
GET /api/auth/me
Authorization: Bearer {{token}}
```

Réponse `200`: `{ "id": 3, "fullName": "Awa Ngono", "email": "admin@exemple.cm", "role": "admin", "isActive": true, "mustChangePassword": false }` (sans `password_hash`).

### `PATCH /auth/me` — implémentée

Tout compte connecté (administrateur ou super administrateur) modifie **ses propres** données ; le rôle et l'état du compte ne sont pas modifiables ici.

```http
PATCH /api/auth/me
Authorization: Bearer <jwt>
Content-Type: application/json

{ "fullName": "Awa N. Ngono", "email": "awa@exemple.cm", "phone": "+237 6 12 34 56 78" }
```

Au moins un champ est requis. Réponse `200` : l'utilisateur à jour. Erreurs : `409 EMAIL_TAKEN`, `400 VALIDATION_ERROR`, `403 PASSWORD_CHANGE_REQUIRED`. Le mot de passe se change via `POST /auth/change-password`.

### `POST /auth/change-password` — implémentée

```http
POST /api/auth/change-password
Authorization: Bearer {{token}}
Content-Type: application/json

{ "currentPassword": "Motdepasse1", "newPassword": "NouveauMotdepasse2" }
```

Réponse `200`: fiche utilisateur mise à jour; mauvais mot de passe actuel : `400 WRONG_PASSWORD`.

## Comptes

Les routes montées sont réservées au super admin. Elles utilisent actuellement `fullName`; le contrat final prévoit prénom, nom, téléphone et durée de validité.

### `GET /users` — partiellement implémentée

Paramètres : `page`, `limit` (20 par défaut, 100 max), `q`, `active=true|false`.

```http
GET /api/users?page=1&limit=20&q=Awa&active=true
Authorization: Bearer {{token}}
```

Réponse `200` :

```json
{
  "data": [{ "id": 3, "fullName": "Awa Ngono", "email": "awa@exemple.cm", "role": "admin", "isActive": true, "mustChangePassword": false, "documentCount": 2 }],
  "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

La réponse `superAdmin` et le filtre `status` du cahier ne sont pas encore présents.

### `POST /users` — partiellement implémentée

```http
POST /api/users
Authorization: Bearer {{token}}
Content-Type: application/json

{ "fullName": "Awa Ngono", "email": "awa@exemple.cm", "phone": "+237 6 12 34 56 78", "password": "Motdepasse1" }
```

Réponse `201` avec mot de passe généré :

```json
{
  "user": { "id": 4, "fullName": "Awa Ngono", "email": "awa@exemple.cm", "role": "admin", "isActive": true, "mustChangePassword": true },
  "temporaryPassword": "<affiché une seule fois>"
}
```

Le mot de passe est optionnel (généré sinon) et **n'est soumis à aucune règle de complexité** à la création (non vide, 72 octets max : limite de bcrypt). Le téléphone est optionnel. Le contrat `firstName`, `lastName`, `validity` n'est pas encore pris en charge.

### `PATCH /users/:id` — partiellement implémentée

```http
PATCH /api/users/3
Authorization: Bearer {{token}}
Content-Type: application/json

{ "fullName": "Awa N. Ngono", "isActive": true }
```

Réponse `200` : `{ "id": 3, "fullName": "Awa N. Ngono", "email": "awa@exemple.cm", "role": "admin", "isActive": true, "mustChangePassword": false }`. Le contrat prévoit les champs de compte détaillés dans le cahier.

### `POST /users/:id/extend` — non implémentée

```http
POST /api/users/3/extend
Authorization: Bearer {{token}}
Content-Type: application/json

{ "validity": "3m" }
```

Contrat prévu : `200` et fiche utilisateur à jour.

### `POST /users/:id/reset-password` — implémentée

```http
POST /api/users/3/reset-password
Authorization: Bearer {{token}}
```

Réponse `200`: `{ "user": { "id": 3, "fullName": "Awa Ngono", "email": "awa@exemple.cm", "role": "admin", "mustChangePassword": true }, "temporaryPassword": "<affiché une seule fois>" }`.

### `DELETE /users/:id` — implémentée

```http
DELETE /api/users/3
Authorization: Bearer {{token}}
```

Réponse `204`; le super admin est protégé (`403 SUPER_ADMIN_PROTECTED`).

## Documents

Les routes catalogue listées ici sont montées.

### `GET /documents` — implémentée

Paramètres pris en charge actuellement : `q`, `year`, `hasPpt`, `sort` (`date_desc`, `date_asc`, `title_asc`), `page`, `limit` (12 par défaut, 50 max).

```http
GET /api/documents?q=energie&year=2026&hasPpt=true&page=1&limit=12&sort=date_desc
```

Réponse `200`, paginée :

```json
{
  "data": [{ "id": 12, "title": "Rapport annuel", "date": "2026-05-14", "year": 2026, "pdf": { "name": "rapport.pdf", "size": 2483921, "url": "/api/documents/12/pdf" }, "references": { "status": "done", "count": 14 } }],
  "pagination": { "page": 1, "limit": 12, "total": 1, "totalPages": 1 }
}
```

### `GET /documents/years` — partiellement implémentée

```http
GET /api/documents/years
```

Réponse `200`: `[{ "year": 2026, "count": 3 }]`.

### `GET /documents/:id` — implémentée

```http
GET /api/documents/12
```

Réponse `200`: `{ "id": 12, "title": "Rapport annuel", "date": "2026-05-14", "year": 2026, "pdf": { "name": "rapport.pdf", "size": 2483921, "url": "/api/documents/12/pdf" }, "ppt": null, "image": null }`; `404` si absente, `400` si identifiant invalide.

### `GET /documents/:id/references` — implémentée

```http
GET /api/documents/12/references
```

Réponse `200`: `{ "status": "done", "truncated": false, "items": [{ "id": 1, "position": 1, "rawText": "Dupont, J. (2022). Exemple.", "authors": "Dupont, J.", "year": 2022, "doi": null, "url": null, "confidence": "high", "source": "auto", "page": 8 }] }`.

### `GET /documents/:id/pdf` — implémentée

```http
GET /api/documents/12/pdf
GET /api/documents/12/pdf?download=1
```

PDF affiché en ligne par défaut (`200`, `Content-Type: application/pdf`); `download=1` demande le téléchargement en pièce jointe.

### `GET /documents/:id/ppt` et `GET /documents/:id/image` — implémentées

```http
GET /api/documents/12/ppt
GET /api/documents/12/image
```

PowerPoint en téléchargement, image en affichage; `404` si le fichier est absent.

### `GET /documents/mine` — implémentée

```http
GET /api/documents/mine?page=1&limit=12
Authorization: Bearer {{token}}
```

Réponse `200`, paginée avec `{ "data": [...], "pagination": { "page": 1, "limit": 12, "total": 0, "totalPages": 0 } }`.

### `POST /documents` — partiellement implémentée

`multipart/form-data`, authentification et rôle admin requis avant écriture sur disque. Champs acceptés actuellement : `title`, `date` (`AAAA-MM-JJ`), `description`; fichier `pdf` requis, fichiers `ppt` et `image` facultatifs. Les champs `ueId`, auteurs, superviseurs et URL du cahier ne sont pas disponibles dans le modèle actuel.

```http
POST /api/documents
Authorization: Bearer {{token}}
Content-Type: multipart/form-data; boundary=boundary

--boundary
Content-Disposition: form-data; name="title"

Rapport de démonstration
--boundary
Content-Disposition: form-data; name="date"

2026-05-14
--boundary
Content-Disposition: form-data; name="pdf"; filename="rapport.pdf"
Content-Type: application/pdf

< ./tests/fixtures/pdfs/simple.pdf
--boundary--
```

Réponse `201`: DTO document créé avec `references.status: "pending"`.

### `PATCH /documents/:id` — partiellement implémentée

`multipart/form-data`; champs disponibles : `title`, `date`, `description`, `removePpt`, `removeImage` et nouveaux fichiers. Remplacer le PDF réinitialise les références et l'extraction.

```http
PATCH /api/documents/12
Authorization: Bearer {{token}}
Content-Type: multipart/form-data; boundary=boundary

--boundary
Content-Disposition: form-data; name="title"

Titre corrigé
--boundary--
```

Réponse `200`: DTO document mis à jour; si le PDF change, inclut `referencesReset` (nombre de références retirées).

### `DELETE /documents/:id` — implémentée

```http
DELETE /api/documents/12
Authorization: Bearer {{token}}
```

Réponse `204`; un admin ne peut gérer que ses propres documents.

## Références (écriture)

Les écritures nécessitent un admin ou super admin; la permission propriétaire est vérifiée par le service.

### `PUT /documents/:id/references` — implémentée

```http
PUT /api/documents/12/references
Authorization: Bearer {{token}}
Content-Type: application/json

{ "items": [{ "rawText": "Dupont, J. (2022). Exemple. Revue.", "authors": "Dupont, J.", "year": 2022, "doi": "10.1234/abc", "url": "https://example.org" }] }
```

Réponse `200`: `{ "status": "done", "items": [{ "id": 2, "position": 1, "rawText": "Dupont, J. (2022). Exemple.", "authors": "Dupont, J.", "year": 2022, "doi": null, "url": null, "confidence": "high", "source": "manual", "page": null }] }`. Remplace la liste; maximum 200 éléments.

### `POST /documents/:id/references/extract` — implémentée

```http
POST /api/documents/12/references/extract
Authorization: Bearer {{token}}
```

Réponse `202`: `{ "status": "pending" }`; `409 EXTRACTION_IN_PROGRESS` si une extraction est déjà en cours.

### `DELETE /documents/:id/references/:refId` — implémentée

```http
DELETE /api/documents/12/references/2
Authorization: Bearer {{token}}
```

Réponse `204`.

## Statistiques

### `GET /stats` — implémentée

```http
GET /api/stats
```

Réponse `200`: `{ "totalDocuments": 0, "withPpt": 0, "yearsCovered": 0, "latest": [] }`.

## Journal d'activité

### `GET /audit-log` — non implémentée

```http
GET /api/audit-log?page=1&limit=20&category=access&failure=false
Authorization: Bearer {{token}}
```

Contrat prévu : admin/super admin, `200` avec `{ "data": [], "pagination": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 } }`. Paramètres `page`, `limit`, `category`, `failure`, `from`, `to`; `userId` réservé au super admin. Le journal est en lecture seule; actuellement cette requête aboutit à `404`.
