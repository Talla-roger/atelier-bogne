# Atelier Bogne – Guide pas à pas (100 % gratuit)

Contenu : `index.html`, `css/`, `js/` (site + espace admin), `api/order.js` (commande sécurisée), `supabase/schema.sql` (base de données), `vercel.json` (sécurité), `robots.txt`.

## Étape 1 – Supabase (base de données, photos, connexion admin)
1. Créez un compte sur supabase.com → **New project** (nom : atelier-bogne, choisissez un mot de passe fort, région la plus proche). Attendez 2 minutes.
2. Menu **SQL Editor** → **New query** → collez tout le contenu de `supabase/schema.sql` → **Run**. (Crée les tables, les règles de sécurité et le dossier photos.)
3. Menu **Authentication → Users → Add user → Create new user** : votre e-mail + mot de passe fort (cochez *Auto confirm*). Désactivez ensuite les inscriptions publiques : **Authentication → Sign In / Providers → Email** → désactivez *Allow new users to sign up*.
4. Rendez ce compte administrateur : **SQL Editor** →
   `insert into admins (user_id) select id from auth.users where email = 'VOTRE_EMAIL';` → Run.
5. **Project Settings → API** : notez 3 valeurs : *Project URL*, clé **anon public**, clé **service_role** (SECRÈTE, ne la partagez jamais).

## Étape 2 – Configurer le site
Ouvrez `js/config.js` (Bloc-notes) et remplacez : `url` (Project URL), `anon` (clé anon), `whatsapp` (ex. 237677000000), `email`. Mettez à jour les taux de change si besoin. **Ne mettez jamais la clé service_role dans ce fichier.**

## Étape 3 – GitHub
1. Compte sur github.com → **New repository** (nom : atelier-bogne, *Private*).
2. **uploading an existing file** → glissez TOUT le contenu du dossier dézippé (pas le zip) → **Commit changes**.

## Étape 4 – E-mails de confirmation (Brevo, gratuit 300 e-mails/jour)
1. Compte sur brevo.com → **Senders & IP → Senders** → ajoutez et validez votre e-mail d'expéditeur.
2. **SMTP & API → API Keys** → créez une clé et copiez-la.

## Étape 5 – Vercel (mise en ligne)
1. Compte sur vercel.com (connexion avec GitHub) → **Add New → Project** → importez `atelier-bogne`.
2. Avant **Deploy**, ouvrez **Environment Variables** et ajoutez :
   - `SUPABASE_URL` = Project URL
   - `SUPABASE_SERVICE_KEY` = clé service_role
   - `BREVO_API_KEY` = clé Brevo
   - `SHOP_EMAIL` = e-mail expéditeur validé chez Brevo
   - `SHOP_WHATSAPP` = numéro sans « + »
3. **Deploy**. Votre site est en ligne sur `https://atelier-bogne.vercel.app`.
4. Supabase → **Authentication → URL Configuration** → mettez cette adresse dans *Site URL*.

## Étape 6 – Utiliser le site
Pied de page → **Espace privé** → connexion → **Annonces → Nouvelle annonce** (3 photos max). Les commandes arrivent dans l'onglet **Commandes**, où vous changez leur statut. Chaque modification du code sur GitHub redéploie le site automatiquement.

## WhatsApp automatique (optionnel)
Le client reçoit toujours l'e-mail et un bouton WhatsApp vers votre service client. L'envoi **automatique** de WhatsApp exige l'API officielle Meta (WhatsApp Business Cloud API) : créez une app sur developers.facebook.com, puis ajoutez `WA_TOKEN` et `WA_PHONE_ID` dans Vercel. Attention : hors fenêtre de 24 h, Meta impose des modèles de message approuvés ; le code envoie un texte simple, à adapter.

## Sécurité mise en place
- Prix, frais de livraison et stock **recalculés côté serveur** : un client ne peut pas falsifier un prix.
- Règles RLS Supabase : le public ne peut que lire les annonces actives ; les commandes sont illisibles hors admin ; seul un admin écrit.
- Protection XSS (tout texte échappé), CSP stricte, HTTPS forcé, anti-clickjacking, piège anti-robot et limite de 5 commandes/minute/IP.
- `robots.txt` et en-têtes `noai` refusent les robots d'IA (GPTBot, ClaudeBot, CCBot…). C'est une demande de politesse : les robots malveillants peuvent l'ignorer.
- Mot de passe admin fort, et activez la double authentification sur Supabase, GitHub et Vercel.

## Limites honnêtes
Aucun site n'est « inpiratable » à 100 %, mais cette architecture suit les bonnes pratiques. Les taux de change sont fixes (à ajuster dans `config.js`). Complétez la page « Mentions légales / CGV ». Le paiement en ligne n'est pas inclus : le règlement se fait avec le service client (on peut ajouter Mobile Money plus tard).
