# Qui est qui, et qui a fait quoi

Le chemin d'une élève, du paiement à son suivi :

| | |
|---|---|
| 1 | elle paie *(pas encore branché — pour l'instant tu encaisses comme avant)* |
| 2 | tu l'inscris sur **`estudiantes.html`** : son nom, son adresse Google |
| 3 | elle entre sur le site avec cette adresse — **aucun code à lui transmettre** |
| 4 | tout ce qu'elle fait se garde sous son nom, et tu le vois sur la même page |

Le code et le PIN ne sont plus la porte. Ils restent le dépannage des élèves
d'avant, dont l'adresse n'est pas encore dans la base : elles entrent une
dernière fois avec leur code, leur compte Google s'y attache, et elles ne les
revoient jamais.

---

## Les deux réglages, côté Cloudflare

Workers → `french-ia` → Settings → **Variables and Secrets**. Variables
normales, pas des secrets.

| nom | valeur |
|---|---|
| `GOOGLE_CLIENT_ID` | déjà posé, dans `wrangler.toml` |
| `PROFESORA_EMAIL` | **ton adresse Google** |

`PROFESORA_EMAIL` est ce qui te distingue d'une élève. Elle n'est pas écrite
dans le dépôt — qui est public — ni dans une colonne de la base : elle vit
uniquement là. Tant qu'elle n'est pas posée, le site marche exactement comme
avant, mais tu ne vois que ton propre suivi.

La première fois que tu entres avec cette adresse, ta ligne se crée toute
seule. Il n'y a rien à préparer à la main.

## Ce que tu vois sur `estudiantes.html`

Toutes tes élèves : ce qu'elles ont ouvert, ce qu'elles ont terminé, combien
d'exercices, quand elles sont venues pour la dernière fois. Celles qui ne sont
jamais entrées sont marquées. Clique sur un nom : ses leçons une par une, avec
les réponses qu'elle a ratées.

Et en haut, deux cases pour en inscrire une de plus.

Une élève qui ouvre cette page, elle, ne voit que le sien. La liste des
soixante-trois noms, codes et PIN qui vivait dans le source de cette page a
disparu : elle n'y est plus.

## « J'ai fini cette leçon »

Au bas de chaque leçon de A1 à B2 — les 83 pages rangées dans les dossiers des
niveaux, pas les index. Les exercices se cochent déjà tout seuls au
« Vérifier » ; ce bouton dit autre chose : *c'est lu, c'est travaillé, je
passe*. Il se décoche, pour réparer un clic de travers.

Il s'écrit là où s'écrivent les exercices, sous la clé `__completa`. Le serveur
et les pages de suivi écartent les clés qui commencent par deux tirets bas :
elles ne sont pas des exercices et ne gonflent aucun compte. Il n'y a rien à
ajouter dans la base.

## Les annexes

Seize annexes de grammaire étaient parties sans portail : le lien suffisait à
les ouvrir, et elles sont dans un dépôt public. Elles en ont un maintenant,
construit par `assets/auth.js` quand la page n'en porte pas.

Ce portail-là vérifie le code **auprès de la base**, pas contre une liste
écrite dans la page.

---

## Inscrire, mettre en pause, faire sortir

Inscrire : les deux cases en haut de `estudiantes.html`.

Mettre en pause ou faire sortir : pas encore de bouton. La route existe côté
serveur (`auth_estado`), il manque le geste dans la page. `baja` ferme les
sessions ouvertes tout de suite.

## Ce qu'il reste à faire, et qui compte

**Les codes sont encore écrits dans le source des pages de leçon.** Chaque
page porte les soixante-trois codes et PIN ; n'importe quelle élève peut tous
les lire. Tant que le code est le dépannage, ils doivent y rester.

Le jour où toutes seront reliées — la colonne `google_sub` remplie pour tout
le monde, visible sur ton tableau — il faudra les effacer des pages et laisser
Google seul maître de la porte. C'est le vrai bénéfice de l'opération, et il
n'arrive qu'à ce moment-là. Le portail construit par `auth.js` montre déjà
comment : il demande la base, et ne sait rien d'avance.

## L'avancement, et pourquoi il est gardé deux fois

Le navigateur reste la vérité de l'instant — instantané, et il marche hors
ligne. Le serveur en est la copie durable : c'est lui qui suit l'élève d'un
téléphone à un ordinateur. À chaque ouverture de leçon les deux côtés sont
mélangés exercice par exercice : rien n'écrase rien.

| | ce qu'elle garde |
|---|---|
| `progreso` | l'état, une ligne par leçon |
| `intento` | l'histoire, une ligne par exercice coché, jamais effacée |

C'est `intento` qui permettra de dire « tu as eu 60 % sur ce thème, revois-le ».
