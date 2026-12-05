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
   - **Authorized JavaScript origins** : `https://karla19urios.github.io`
     (c'est la seule qui compte ; pas de barre oblique à la fin)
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
