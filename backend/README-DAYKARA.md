# DAYKARA - backend complet, integration PaySira initiale
Source : backend(1).zip. Aucun secret ni node_modules ni .git fourni.

## Installation
Conserver votre .env existant et sauvegarder PostgreSQL. Node compatible Prisma 7 (22.12+). npm ci, npx prisma validate, npx prisma migrate deploy, npx prisma generate, npm run build, npm run start:dev. Tester d'abord sur une base de test. Ne pas utiliser migrate reset sur une base existante.
Generer une cle de chiffrement stable : node -e "console.log(require('crypto').randomBytes(32).toString('hex'))". Placer le resultat dans DAYKARA_PAYMENT_ENCRYPTION_KEY. Sauvegarder cette cle hors de la base. OTP de test : DAYKARA_LOG_TEST_OTP=true uniquement hors production. Aucun nouveau service de livraison OTP.

## API (Bearer JWT DAYKARA)
GET /admin/payment-methods/paysira : configuration sans secret.
PATCH /admin/payment-methods/paysira : {"apiKey":"ps_test_...","enabled":true}. Par defaut aucune configuration active. Permissions payment_methods.read/manage; super admin ou secondaire autorise selon le flag existant. Le changement de cle est bloque si des recharges sont en attente.
POST /wallet/me/paysira/recharges : {"requestId":"UUID v4 genere une seule fois par tentative","amount":5000,"operator":"Orange Money"}. Pour Moov Money ajouter phone au format 223XXXXXXXX. Reutiliser exactement le meme requestId apres erreur reseau. Retour id, status, nextAction, mode. Montants 1000 a 100000 FCFA (choix provisoire). GET /wallet/me/paysira/recharges/:id : verification serveur, confirmation live et credit atomique. Consulter periodiquement depuis le mobile, y compris au retour de la page Orange. Les confirmations sandbox ont le statut TEST_CONFIRMED et ne creditent jamais le portefeuille. Pour tester le credit reel utiliser le credit manuel existant ou une base de test et des tests simules controles. Aucun appel a la route confirm de PaySira.

## Limites
Manuel PaySira 1.30.2 : creation et GET uniquement. Pas de webhook, pas de worker de reconciliation, pas de refresh operateur, pas de bouton de test de connexion ni de front admin/mobile dans cette archive. Les paiements non confirmes restent PENDING (reconciliation manuelle necessaire, changement de cle bloque). Le manuel ne precise pas tous les statuts d'echec ni le format exact des erreurs. Ne pas activer en production avant validation des contrats et tests de concurrence, notamment reprises simultanees de la meme reference. Le GET declenche un credit idempotent; ne pas mettre en cache. Le test sandbox ne prouve pas le credit live. Les autres modules sont conserves, pas audites exhaustivement. Verification syntaxique TypeScript uniquement; compilation typee, migration et tests PostgreSQL non executes. Phase 3B exclue.
