# Plateforme d’archivage des projets de SI — backend

## État

Le backend est en cours de réalisation. Les scripts et la documentation de livraison sont fournis, mais le dépôt n'est pas encore prêt pour une mise en production : plusieurs éléments du modèle de données et de l'API restent absents. Voir [Écarts connus](#écarts-connus).

## Prérequis

- Node.js **22.13 ou plus** (`.nvmrc` indique la version de référence).
- PostgreSQL **15 ou plus**.
- Le rôle PostgreSQL utilisé par les migrations doit pouvoir créer l'extension `unaccent`.

## Installation locale

Créez deux bases distinctes, une pour l'application et une exclusivement pour les tests. Exemple dans `psql` avec un rôle déjà créé :

```sql
CREATE DATABASE archives_si;
CREATE DATABASE archives_si_test;
```

Depuis `backend/`, installez les dépendances et préparez la configuration locale :

```powershell
npm ci
Copy-Item .env.example .env
```

Modifiez `.env` : renseignez les URL des deux bases, un `JWT_SECRET` aléatoire et les paramètres du super admin. `DATABASE_URL_TEST` doit désigner uniquement la base de test et contenir le mot `test`; les tests y appliquent les migrations et réinitialisent les tables.

```powershell
npm run migrate
npm run seed:superadmin
npm run dev
```

Le serveur écoute sur le port configuré (4000 par défaut). `npm start` lance le serveur sans nodemon.

## Commandes

| Commande | Description |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm start` | Serveur |
| `npm run migrate` | Applique les migrations SQL non encore exécutées |
| `npm run seed:superadmin` | Crée le super admin uniquement s'il n'existe pas |
| `npm run seed:demo` | Insère 2 comptes admin et 8 documents de démonstration |
| `npm test` | Lance Jest; les tests utilisent `DATABASE_URL_TEST` |
| `npm run lint` | Vérifie JavaScript avec ESLint |
| `npm audit --omit=dev` | Audite les dépendances de production |

`seed:demo` requiert le schéma complet décrit dans le cahier des charges et un super admin existant. Les mots de passe des comptes de démonstration sont générés aléatoirement, hachés et ne sont pas affichés; réinitialisez-les ensuite via le super admin.

## Variables d'environnement

| Variable | Usage |
|---|---|
| `NODE_ENV` | `development`, `test` ou `production` |
| `PORT` | Port HTTP (défaut 4000) |
| `DATABASE_URL` | Base principale |
| `DATABASE_URL_TEST` | Base de test, obligatoire avec `NODE_ENV=test` |
| `JWT_SECRET` | Clé JWT, obligatoire |
| `JWT_EXPIRES_IN` | Durée de validité du token (défaut `8h`) |
| `FRONTEND_URL` | Origine autorisée par CORS |
| `UPLOAD_DIR`, `UPLOAD_DIR_TEST` | Stockage des fichiers en environnement normal et test |
| `MAX_PDF_MB`, `MAX_PPT_MB`, `MAX_IMAGE_MB` | Tailles maximales des fichiers |
| `LOGIN_MAX_FAILS_PER_ACCOUNT`, `LOGIN_MAX_FAILS_PER_IP` | Seuils de limitation des connexions |
| `REF_SCAN_PAGES` | Nombre de dernières pages PDF analysées (6 par défaut, soit de N à N−5 inclus) |
| `EXTRACTION_TIMEOUT_MS` | Délai maximal de lecture du PDF |
| `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`, `SUPERADMIN_NAME`, `SUPERADMIN_PHONE` | Identité initiale du super admin. Le téléphone est redemandé à chaque connexion (2e étape). `seed:superadmin` le renseigne aussi sur un super admin existant qui n'en a pas |

Ne commitez jamais `.env`, les fichiers uploadés, ni des mots de passe réels. `.env.example` ne contient que des valeurs fictives.

## Tests

Configurez les identifiants PostgreSQL de test dans `.env`, puis lancez `npm test`. Le setup des tests applique les migrations avant les suites; les helpers réinitialisent les données de la base de test. N'utilisez jamais la base de développement comme `DATABASE_URL_TEST`.

Les PDF de fixture sont versionnés dans `tests/fixtures/pdfs/`. Pour les régénérer, lancez `node tests/fixtures/pdfs/generate.js` (PDFKit est une dépendance de développement et n'est pas chargé par Jest).

## Dépendances

`npm audit --omit=dev` est la vérification de sécurité exigée pour les dépendances de production. Au dernier audit complet du lockfile, les dépendances de développement signalaient **19 vulnérabilités modérées**, principalement dans Jest et nodemon; aucune vulnérabilité de production n'était signalée. Elles sont documentées plutôt que corrigées par une mise à niveau majeure automatique.

## Documentation API

Les exemples et la matrice d'implémentation se trouvent dans [docs/API.md](./docs/API.md); des requêtes importables dans VS Code REST Client sont dans [api.http](./api.http).

## Écarts connus

Le modèle et certaines routes ne sont pas encore conformes au cahier des charges :

- la migration `001_init.sql` utilise `users.full_name` et ne contient pas `first_name`, `last_name`, `phone` ou `valid_until`;
- les colonnes `authors`, `supervisors` et `test_url` manquent à `documents` (les unités d'enseignement ne font plus partie du périmètre);
- `search_vector` n'indexe pas les auteurs/superviseurs et est calculé par colonne générée, sans trigger;
- le journal `audit_log`, les routes `/api/audit-log`, `/api/auth/logout` et `/api/users/:id/extend` ne sont pas implémentés;
- les filtres et représentations utilisateurs diffèrent encore du contrat du cahier.

Ces écarts proviennent des phases antérieures et ne sont pas corrigés par les livrables de qualité de cette phase.
