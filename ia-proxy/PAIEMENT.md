# Encaisser, et ouvrir la porte toute seule

Le chemin complet :

| | |
|---|---|
| 1 | l'élève clique « Acheter le cours » et paie **sur la page de Stripe** |
| 2 | Stripe prévient le serveur, **signé** ; le serveur inscrit son adresse |
| 3 | elle entre avec son compte Google — rien à lui transmettre |
| 4 | tu la vois sur ton tableau, avec son achat |

**Aucun numéro de carte ne touche jamais le site.** Le paiement se fait
entièrement chez Stripe. Ici n'arrivent qu'un nom, une adresse, un montant et
un identifiant. C'est ce qui fait que tu n'as rien à prouver côté PCI au-delà
du formulaire le plus simple — et c'est la raison pour laquelle on ne mettra
jamais de champ « carte » sur nordellefr.com.

---

## Ce que le serveur refuse de croire

**La page « merci pour votre achat » ne prouve rien.** N'importe qui peut
taper son adresse sans avoir payé. Le serveur ne l'écoute pas.

Ce qu'il écoute, c'est l'avis que Stripe lui envoie, et seulement après avoir
refait la signature lui-même. Ont été mis à l'épreuve, un par un :

| on lui présente | il répond |
|---|---|
| la vraie signature | il accepte |
| plusieurs signatures dont une vraie *(rotation de clé)* | il accepte |
| **un seul caractère changé** | il refuse |
| **le montant modifié de 4900 à 100** | il refuse |
| un avis vieux de plus de 5 minutes *(rejeu)* | il refuse |
| sans horodatage, ou sans rien | il refuse |
| le bon avis, mais signé d'un autre secret | il refuse |

Et le même avis envoyé deux fois n'ouvre qu'une place : l'identifiant de
l'événement est la clé primaire de la table `compra`, donc le second ne
s'écrit pas et le serveur s'arrête là. Stripe renvoie son avis quand il n'est
pas sûr d'avoir été entendu — cela arrivera.

## Quelle adresse ouvre la porte

On paie avec l'adresse de sa carte, on entre avec son compte Google. Ce n'est
pas toujours la même, et une élève qui paie puis ne peut pas entrer, c'est le
pire des cas.

Le lien de paiement pose donc la question, et **c'est cette réponse qui
prime**. Si elle est vide, ou sans arobase, on retombe sur l'adresse de la
carte.

---

## Ce que tu as à faire, dans l'ordre

Rien de tout ceci n'est à ma portée : ce sont ton compte, ton identité
fiscale et ton argent.

### 1. Le compte Stripe
À ouvrir à ton nom. Stripe demandera ton identité et tes données fiscales.
**C'est la partie à régler avant tout le reste**, et elle ne dépend pas du
site.

### 2. Le produit et son prix
Dans le tableau Stripe : un produit, un prix, **paiement unique**.

### 3. Le lien de paiement
Toujours dans Stripe : *Payment Links* → nouveau lien → ce produit.

Puis, dans ce lien, **ajoute un champ personnalisé** :

| | |
|---|---|
| clé | `correogoogle` *(sans espace ni tiret)* |
| libellé | « Ton adresse Gmail — c'est avec elle que tu entreras » |
| type | texte, **obligatoire** |

Sans ce champ, tout marche quand même, mais sur l'adresse de la carte.

Et **un lien par plan**, avec sa métadonnée. Toujours dans le lien :
*Advanced options* → *Metadata* → une seule ligne :

| clé | valeur |
|---|---|
| `plan` | l'un de : `mobilite` · `nclc7` · `tef-express` · `tcf-express` · `general` |

C'est elle qui décide ce que l'élève verra en entrant. Écrite autrement — une
faute de frappe, un plan qui n'existe pas — elle est ignorée : l'élève entre,
voit toute la plateforme, et tu corriges son plan depuis ton tableau.

Si un lien est déjà créé et que tu ne veux pas y toucher, il y a l'autre
chemin : `STRIPE_PLANES` à l'étape 5.

### 4. L'avis de paiement
Stripe → *Developers* → *Webhooks* → *Add endpoint*.

| | |
|---|---|
| adresse | `https://french-ia.karlauriostegui-ua.workers.dev/stripe` |
| événement | `checkout.session.completed` — **celui-là seul** |

Stripe te donne alors un **secret de signature** (`whsec_…`).

### 5. Les deux réglages, côté Cloudflare
Workers → `french-ia` → Settings → Variables and Secrets.

| nom | type | valeur |
|---|---|---|
| `STRIPE_WEBHOOK_SECRET` | **Secret** | le `whsec_…` de l'étape 4 |
| `STRIPE_PAGO_URL` | Variable | l'adresse du lien de paiement |
| `STRIPE_PLANES` | Variable | *(facultatif)* `{"plink_xxx": "tef-express", "plink_yyy": "nclc7"}` |

`STRIPE_WEBHOOK_SECRET` est un **secret**, pas une variable : c'est lui qui
distingue un vrai avis de Stripe d'un faux. Quiconque l'a peut s'inscrire au
cours sans payer.

`STRIPE_PLANES` ne sert que si tu n'as pas mis la métadonnée `plan` sur le
lien. La métadonnée l'emporte toujours. Mal écrit, ce réglage est ignoré
sans rien casser.

### 6. Essayer avec de la fausse monnaie
Stripe a un **mode test** : bascule l'interrupteur en haut du tableau, refais
le lien et l'avis en mode test, pose leurs valeurs, et paie avec la carte
d'essai que Stripe affiche. Vérifie, dans cet ordre :

- un paiement accepté → l'adresse apparaît sur ton tableau ;
- cette adresse entre avec Google, sans code ;
- **une adresse qui n'a pas payé reste dehors**, même avec le lien direct ;
- un paiement refusé → rien ne s'inscrit ;
- l'avis renvoyé deux fois depuis le tableau Stripe → une seule place.

Le dernier est le plus important et le plus facile à oublier.

### 7. Le jour de la vente
Passe Stripe en mode réel, remplace les deux valeurs par celles du mode réel,
et **efface `REGISTRO_ABIERTO`** côté Cloudflare. La porte se referme sur
l'heure : seules les adresses qui ont payé — ou que tu as inscrites — passent.

---

## Ce qui n'est pas automatique, et pourquoi

**Un remboursement ne retire pas l'accès.** Le serveur n'écoute que l'avis
d'achat. Un remboursement partiel, un litige en cours, un geste commercial de
ta part : aucun de ces cas ne veut dire la même chose, et une machine qui
tranche toute seule se trompera sur l'un d'eux. Tu retires l'accès à la main,
avec **Sortie** sur ton tableau — la session se ferme à la seconde.

**Un achat sans adresse exploitable est gardé, pas perdu.** Il s'écrit dans
`compra` avec son montant, et tu inscris la personne à la main. Cela ne
devrait jamais arriver si le champ de l'étape 3 est obligatoire.

## Les comptes qu'il faut protéger

Deux comptes, et pas le site, décident de tout : **Stripe** et **Cloudflare**.
Qui entre dans l'un peut détourner l'argent ; qui entre dans l'autre peut
tout ouvrir. **Active la double authentification sur les deux**, et sur
l'adresse Gmail qui les récupère — c'est elle le vrai trousseau.
