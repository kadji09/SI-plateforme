# Plateforme d’archivage des projets de SI — Frontend React

Application web React (Vite + TypeScript + React Router) reconstruite à partir des maquettes HTML et du guide React fournis (plateforme d’archivage des projets de SI).

## Lancer

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # vérification TypeScript + build de production
```

## Compte de démonstration (simulation, sans API)

| Identifiant | Mot de passe | Rôle |
|---|---|---|
| `kadjihurich11@gmail.com` | défini dans `src/utils/mocks.ts` | Super administrateur (peut créer / prolonger / désactiver). Après le mot de passe, la connexion demande son numéro de téléphone (`+237 6 00 00 00 00` par défaut, modifiable dans « Utilisateurs › Mon profil ») |
| `m.etoga@exemple.cm` | `admin` | Administrateur |
| `k.fouda@exemple.cm` | `admin` | Compte expiré → « Accès bloqué » |

Tous les comptes (administrateurs et super administrateur) modifient leurs propres données dans « Utilisateurs › Mon profil ». La création d’un compte n’impose aucune règle sur le mot de passe.

## Structure

```
src/
  App.tsx            routeur + providers
  main.tsx
  styles/app.css     jetons clair/sombre, animations, responsive (repris des maquettes)
  screens/           UN FICHIER PAR ÉCRAN
    HomeScreen.tsx            /
    CatalogueScreen.tsx       /catalogue
    DocumentScreen.tsx        /documents/:id
    LoginScreen.tsx           /admin/connexion
    NotFoundScreen.tsx        *
    admin/
      AdminCatalogueScreen.tsx   /admin/catalogue
      AdminDocumentScreen.tsx    /admin/documents/nouveau  et  /:id/modifier
      AdminUsersScreen.tsx       /admin/utilisateurs
      AdminJournalScreen.tsx     /admin/journal
  utils/             COMPOSANTS PARTAGÉS, CONTEXTES ET HELPERS
    Sidebar.tsx         ← barre latérale de l’administration
    AdminLayout.tsx · PublicLayout.tsx · Topbar.tsx
    RequireAdmin.tsx    garde des routes /admin
    DocCard.tsx · AdminDocCard.tsx · Cover.tsx · AuthorList.tsx · FileDrop.tsx · Icons.tsx · ThemeToggle.tsx
    ThemeContext · DataContext · AuthContext · UeFilterContext
    helpers.ts · dates.ts · text.ts · types.ts · references.ts
    data.ts · mocks.ts  données d’exemple des maquettes
public/seal.png      logo
```

## Ce qui est simulé (à brancher sur l’API, guide §8)

- **Données** : `utils/DataContext.tsx` garde documents, comptes et journal en mémoire
  (initialisés par `data.ts` / `mocks.ts`). Remplacer ses actions par des appels API (TanStack Query).
- **Authentification** : `utils/AuthContext.tsx` (identifiant = e-mail, mot de passe de démo).
  Le champ `password` du type `AdminUser` est à supprimer.
- **Extraction des références** : `utils/references.ts` est le point d’intégration de la fonction
  d’extraction du PDF (faite à part) ; il renvoie pour l’instant le texte déjà connu.
- **Fichiers** : le bouton « Ouvrir » est inactif tant qu’un `url` n’est pas fourni dans `DocFile`.
- **Polices** : chargées depuis Google Fonts (`index.html`) ; à héberger pour un usage hors ligne.

## Fonctionnalités reprises des maquettes

Mode clair/sombre, responsive (≤1000 px et ≤760 px, sidebar → barre horizontale), animations avec
`prefers-reduced-motion`, catalogue groupé par année avec recherche,
références dépliables (carte et page document), site de test, espace admin complet (catalogue,
formulaire document avec auteurs/superviseurs/fichiers/références modifiables, utilisateurs avec durée de validité,
journal filtrable et paginé). Chaque action admin écrit une ligne dans le journal.
