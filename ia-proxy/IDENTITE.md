# Identité des élèves — phase 1

« Continuer avec Google » au lieu d'un code à recopier. Le code et le PIN
restent en dessous : ils servent à relier un compte Google à une élève la
première fois, et de secours tant que tout le monde n'est pas passé.

**Tant que les deux réglages ci-dessous ne sont pas faits, rien ne change sur
le site** : le Worker répond « pas configuré », le bouton ne s'affiche pas,
le code continue de marcher. Il n'y a pas de moment où le site est cassé.

---

## 1. Créer le client OAuth chez Google  *(à faire par Karla)*

Cette étape crée une identité chez Google au nom du cours ; je ne la fais pas
à ta place.

1. <https://console.cloud.google.com/> → nouveau projet, par exemple `french`.
2. **APIs & Services → OAuth consent screen** : type *External*, nom de l'app
   (« Cours de français »), ton adresse comme contact. Publier.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**
   - Type : **Web application**
   - **Authorized JavaScript origins** : les trois, une par ligne, sans barre
     oblique à la fin —
     `https://nordellefr.com`, `https://www.nordellefr.com`
     et `https://karla19urios.github.io` tant que l'ancienne adresse sert encore.
     Google n'accepte le bouton que depuis une origine inscrite ici : s'il en
     manque une, le bouton ne s'affiche pas sur cette adresse-là, sans erreur
     visible.
   - Pas besoin de *redirect URI* : le bouton rend un jeton, pas une redirection.
4. Copier l'**identifiant du client**. Il ressemble à
   `123456789-abcdefg.apps.googleusercontent.com`.
   Ce n'est pas un secret : il voyage dans la page. Le *client secret* affiché
   à côté ne sert à rien ici — ne le mets nulle part.

Puis, dans le tableau de bord Cloudflare → Workers → `french-ia` → Settings →
Variables : ajouter **`GOOGLE_CLIENT_ID`** avec cette valeur. Variable normale,
pas un secret.

## 2. Créer la base

```
npx wrangler d1 create french
```

Coller l'identifiant rendu dans `wrangler.toml` (le bloc `[[d1_databases]]`,
à décommenter), puis :

```
npx wrangler d1 execute french --remote --file=ia-proxy/schema.sql
```

Les 63 élèves d'aujourd'hui entrent avec leur nom, leur code et leur PIN.

Pousser. Le Worker se redéploie, et le bouton apparaît.

---

## Ce que vit une élève

| | ce qu'elle voit |
|---|---|
| 1re fois | « Continuer avec Google », puis une seule fois son ancien code et son PIN, pour relier |
| ensuite | elle arrive, la page s'ouvre — sur son téléphone aussi |
| après des semaines | pareil : le jeton dure 60 jours et se renouvelle |

Son avancement ne bouge pas : il reste écrit sous son code, à l'endroit exact
où il était. `estudiantes.html` continue de le lire sans rien changer.

## Inscrire quelqu'un de nouveau

Elle n'a pas d'ancien code, donc il faut lui en créer un — c'est la ligne qui
la relie à son avancement :

```
npx wrangler d1 execute french --remote --command \
  "INSERT INTO alumno (nombre, codigo, pin) VALUES ('Prénom N.', 'ABC123', '4821')"
```

Tu lui donnes ce code une seule fois, pour le lien. Après, Google suffit.

Mettre quelqu'un en pause ou en sortie :

```
npx wrangler d1 execute french --remote --command \
  "UPDATE alumno SET estado = 'baja' WHERE codigo = 'ABC123'"
```

`baja` ferme la porte tout de suite, même si la session était ouverte.

---

## L'avancement, maintenant qu'il est gardé

Avant, tout l'avancement vivait dans le navigateur de l'élève, sous son code.
Deux conséquences : sur son téléphone elle repartait de zéro, et le jour où le
site change de domaine, **tout serait effacé** — le navigateur range ces
données par domaine, et `cours.com` n'est pas `karla19urios.github.io`.
C'est pour cette raison qu'il fallait le faire avant d'acheter le domaine.

Maintenant la base garde une copie. Le navigateur reste la vérité de l'instant
— instantané, et il marche même hors ligne — et le serveur la copie durable.
À chaque ouverture de leçon, les deux côtés sont mélangés exercice par
exercice : rien n'écrase rien, et un exercice coché d'un côté apparaît de
l'autre. La toute première fois, l'avancement déjà présent dans le navigateur
de chaque élève remonte tout seul.

Deux tables :

| | ce qu'elle garde |
|---|---|
| `progreso` | l'état, une ligne par leçon — la même forme que le navigateur gardait |
| `intento` | l'histoire, une ligne par exercice coché, jamais effacée |

C'est `intento` qui permettra de dire « tu as eu 60 % sur ce thème, revois-le ».

```
npx wrangler d1 execute french --remote --command \
  "SELECT via, COUNT(*) intentos, \
          ROUND(100.0 * SUM(CASE WHEN fallos = 0 THEN 1 ELSE 0 END) / COUNT(*)) pct \
     FROM intento WHERE alumno_id = 1 GROUP BY via ORDER BY pct"
```

Tant que la base n'existe pas, rien de tout cela ne tourne : le navigateur
garde l'avancement comme avant, exactement comme avant.

**`estudiantes.html` ne voit pas encore cette copie.** Ta page de suivi lit le
navigateur — le tien —, donc elle ne montre que ce que tu as fait toi. C'est la
prochaine étape, et elle demande une décision : te donner une ligne à toi dans
`alumno`, marquée professeure, pour que la page puisse demander au serveur
l'avancement de tout le monde.

---

## Ce qu'il reste à faire, et qui compte

**Les codes sont encore écrits dans le source des 158 pages.** N'importe quelle
élève peut les lire toutes. Tant que le code est le secours, ils doivent y
rester. Quand tout le monde sera relié — la colonne `google_sub` remplie pour
tout le monde — il faudra les enlever des pages et laisser Google seul maître
de la porte. C'est le vrai bénéfice de l'opération, et il n'arrive qu'à ce
moment-là.

Requête pour savoir où on en est :

```
npx wrangler d1 execute french --remote --command \
  "SELECT estado, COUNT(*) total, COUNT(google_sub) reliees FROM alumno GROUP BY estado"
```
