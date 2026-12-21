# Administration DAYKARA
Copier les dossiers app, components, public, services et types dans le projet admin existant après sauvegarde. Conserver package.json, package-lock.json, tsconfig.json, next.config et .env.local : ils ne figuraient pas dans admin.zip.
Configurer NEXT_PUBLIC_API_URL vers le backend existant. Exécuter npm run build puis npm run dev.
Finances > Moyens de paiement : accès payment_methods.read, modification payment_methods.manage. Le PATCH actuel exige la clé complète à chaque modification. Utiliser une clé ps_test_ et garder les paiements réels désactivés. Aucun endpoint de test de connexion n'existe dans le backend fourni.
Les pages de sécurité existantes sont conservées. Le statut TEST_CONFIRMED est ajouté aux libellés de recharge. Compilation Next.js et tests API à effectuer dans le projet complet.
