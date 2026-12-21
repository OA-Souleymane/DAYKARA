<p align="center">
  <img src="mobile/assets/images/daykara-icon.png" alt="Logo DAYKARA" width="120" />
</p>DAYKARA
La plateforme qui rapproche les clients et les prestataires de services.

DAYKARA est une application conçue pour faciliter la recherche de professionnels,
la publication de missions et la mise en relation entre clients et prestataires
au Mali. Elle comprend une application mobile Android et iOS, une API backend
et un portail web d'administration.

Version cible : 1.0.0 — En préparation pour la mise en production.
Fonctionnalités
Clients
- Recherche de prestataires par métier, catégorie et localisation.
- Consultation des profils et des services proposés.
- Publication de missions, y compris sans création de compte.
- Ajout d'une photo par mission et suivi des demandes.
- Mise en relation avec les prestataires.
Prestataires
- Création d'un compte et configuration du profil professionnel.
- Consultation et prise en charge des missions disponibles.
- Suivi des prestations et de leur statut.
- Portefeuille, historique des transactions et recharges via PaySira.
- Consultation des commissions et conditions d'accès paramétrées par la plateforme.
Administration
- Tableau de bord et gestion des utilisateurs.
- Vérification et visibilité des profils prestataires.
- Consultation et gestion des missions, boutiques et équipements.
- Gestion des portefeuilles, transactions, annulations et paramètres financiers.
- Gestion des documents juridiques et des acceptations.
- Gestion des rôles administrateurs, des permissions, des sessions et du journal d'audit.
- Configuration de la messagerie SMTP et des moyens de paiement.
Architecture et technologies
Composant	Technologies	Port de développement
Backend	Node.js, NestJS, TypeScript, Prisma	3000
Administration	Next.js, React, TypeScript	3001 (recommandé)
Application mobile	React Native, Expo, Expo Router, TypeScript	Géré par Expo
Base de données	PostgreSQL	5432
Authentification	JWT, OTP par email	—
Intégration paiements	PaySira / Mobile Money	HTTPS
```mermaid
flowchart LR
    C["Application mobile<br/>Android / iOS"]
    A["Portail administrateur<br/>Next.js"]
    B["API REST<br/>NestJS"]
    D[("PostgreSQL")]
    E["Messagerie SMTP"]
    P["PaySira"]
    C -->|HTTPS| B
    A -->|HTTPS| B
    B --> D
    B --> E
    B -->|HTTPS| P
```
Structure du dépôt
DAYKARA/
├── backend/       # API REST, logique métier, Prisma et migrations
├── admin/         # Portail web d'administration
├── mobile/        # Application mobile Android et iOS
└── README.md      # Documentation principale
Chaque projet dispose de son propre fichier package.json et de ses propres
dépendances, tout en étant versionné dans ce dépôt unique.
Prérequis
- Git.
- Node.js LTS compatible avec les fichiers package.json et les dépendances
  verrouillées (Node.js 22.x à jour recommandé, à confirmer selon les versions
  effectivement utilisées).
- npm.
- PostgreSQL.
- Un compte Expo pour les compilations EAS et un téléphone ou un émulateur
  pour les tests mobiles.
- Un service SMTP opérationnel pour les OTP.
- Une configuration PaySira de test pour tester les recharges.
Installation en local
1. Cloner le projet
git clone https://github.com/OA-Souleymane/DAYKARA.git
cd DAYKARA
Le dépôt est destiné aux personnes autorisées. Pour un serveur, privilégier
une clé de déploiement en lecture seule.
2. Backend
Depuis le dossier racine du projet :
cd backend
Créer un fichier .env à partir de .env.example, puis renseigner les valeurs
adaptées à l'environnement de travail. Ne pas écraser un fichier existant.

Variables principales :
Variable	Description
DATABASE_URL	Chaîne de connexion PostgreSQL
JWT_SECRET	Secret JWT aléatoire et indépendant
DAYKARA_FIRST_SUPER_ADMIN_EMAIL	Email du premier administrateur autorisé
DAYKARA_MAIL_ENCRYPTION_KEY	Clé de chiffrement SMTP, 64 caractères hexadécimaux
DAYKARA_PAYMENT_ENCRYPTION_KEY	Clé de chiffrement PaySira, 64 caractères hexadécimaux distincts
NODE_ENV	Environnement d'exécution
Créer une base PostgreSQL dédiée, puis appliquer les migrations versionnées :
npm ci
npx prisma generate
npx prisma migrate deploy
npm run start:dev
Premier démarrage sur une base neuve : avant de lancer l'API, suivre les
instructions d'initialisation du premier administrateur fournies par le
mainteneur. La route publique de création du super administrateur est
désactivée. Un administrateur vérifié et actif doit exister et correspondre à
l'email configuré. Le SMTP doit être initialisé pour recevoir les OTP de
connexion. Ne pas réactiver une initialisation publique en production.

API locale : http://localhost:3000.
3. Administration
Ouvrir un deuxième terminal à la racine :
cd admin
npm ci
Créer un fichier .env.local contenant l'adresse de l'API :
NEXT_PUBLIC_API_URL=http://localhost:3000
Lancer le serveur de développement sur un port différent de celui du backend :
npm run dev -- --port 3001
Portail local : http://localhost:3001.
4. Application mobile
Ouvrir un troisième terminal à la racine :
cd mobile
npm ci
Vérifier l'adresse de l'API dans mobile/src/config/api.config.ts :
- Sur un téléphone physique, utiliser l'adresse IPv4 du PC sur le réseau local.
- Sur un émulateur ou un simulateur, utiliser l'adresse adaptée à celui-ci.
- En production, utiliser l'URL publique HTTPS de l'API, jamais une IP privée.
Lancer Expo :
npx expo start -c
Les scripts peuvent évoluer : vérifier npm run dans chaque projet si une
commande diffère dans la version du dépôt utilisée.
Vérifications et compilation
Exécuter les commandes dans le dossier concerné.
Projet	Commandes
Backend	npm run build ; npm test
Admin	npm run build
Mobile	npx expo-doctor ; npx tsc --noEmit
Générer les builds mobiles
Depuis mobile/, avec un compte Expo autorisé sur le projet :
# APK Android pour les tests internes
eas build --platform android --profile preview

# AAB Android destiné au Google Play Store
eas build --platform android --profile production

# Build iOS destiné aux tests / à la publication Apple
eas build --platform ios --profile production
La publication iOS nécessite notamment un identifiant d'application iOS
configuré et les accès Apple Developer correspondants. La compilation ne
publie pas automatiquement l'application sur un store.
Déploiement en production
Architecture proposée : VPS Linux, PostgreSQL privé, reverse proxy Apache
ou Nginx, HTTPS et services systemd pour l'API et l'administration.
- Backend : appliquer les migrations avec npx prisma migrate deploy,
  compiler et exécuter le script de production.
- Administration : définir NEXT_PUBLIC_API_URL avant le build, puis démarrer
  le serveur Next.js de production.
- Mobile : paramétrer l'URL HTTPS de l'API et générer les builds EAS.
- Activer les sauvegardes régulières, la supervision, la limitation des abus
  et les contrôles d'accès.
- Configurer la messagerie et les paiements, puis valider les parcours métier en
  préproduction avant d'ouvrir le service.
Ne jamais appliquer prisma migrate reset ou une migration de développement
sur la base de production. Conserver les clés de chiffrement d'origine lors
d'une restauration.

Le guide de déploiement détaillé est destiné à l'hébergeur et disponible auprès
du mainteneur. Il doit être adapté aux domaines, aux services et au commit
effectivement déployé.
Sécurité et confidentialité
- Ne jamais versionner les fichiers .env, mots de passe, tokens, clés
  privées ou fichiers de signature.
- Utiliser exclusivement HTTPS en production, une base non exposée à Internet
  et des origines CORS explicitement autorisées.
- Tester PaySira en sandbox avant l'activation du mode réel.
- Vérifier les documents juridiques, le signalement des contenus, la suppression
  de compte et les déclarations de confidentialité avant la soumission aux stores.
- Signaler les problèmes de sécurité au mainteneur sans publier de données
  confidentielles dans les issues.
Documentation complémentaire
- [Instructions backend DAYKARA](backend/README-DAYKARA.md)
- [Configuration de la messagerie](backend/README-MAIL.md)
- [Documentation du portail administrateur](admin/README-DAYKARA-ADMIN.md)
Accès et maintenance
Projet DAYKARA, maintenu par son équipe de développement. Les droits
d'accès au dépôt et de déploiement sont accordés par son propriétaire.
Aucune licence open source n'est déclarée dans ce document.
