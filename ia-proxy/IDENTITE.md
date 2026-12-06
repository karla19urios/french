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
| `REGISTRO_ABIERTO` | `si` — le temps d'avant la vente |

`PROFESORA_EMAIL` est ce qui te distingue d'une élève. Elle n'est pas écrite
dans le dépôt — qui est public — ni dans une colonne de la base : elle vit
uniquement là. Tant qu'elle n'est pas posée, le site marche exactement comme
avant, mais tu ne vois que ton propre suivi.

La première fois que tu entres avec cette adresse, ta ligne se crée toute
seule. Il n'y a rien à préparer à la main.

## `REGISTRO_ABIERTO` — la porte grande ouverte

Tant que le cours n'est pas en vente, **n'importe quel compte Google entre
sans code**. On n'interdit rien, mais on inscrit.

À sa première visite, le portail lui demande une chose : **sous quel nom elle
veut apparaître**. Le nom que Google donne est proposé d'avance — il suffit
souvent de valider — mais elle peut le corriger, parce que Google renvoie
parfois « tom.b », tiré de l'adresse, qui ne te dirait rien dans ta liste.
Tant qu'elle n'a pas répondu, **rien n'est écrit** : qui ferme l'onglet à cet
instant ne laisse pas de fiche à moitié faite.

Une fois le nom donné, elle entre et apparaît sur ton tableau comme une élève
ordinaire, avec le jour où elle est passée. Elle n'est plus marquée
*visiteuse* : c'est toi qui poses cette étiquette, si tu veux la poser.

Ce que cela veut dire, en clair : qui a le lien a tout le cours. Les pages
sont en `noindex`, donc Google ne les propose à personne, mais un lien
transmis suffit.

**Le jour de la vente, efface cette variable.** La porte se referme sur
l'heure : seules les adresses que tu as inscrites passent. Il n'y a ni code à
changer ni redéploiement — et rien ne se perd, les visiteuses déjà inscrites
gardent leur place et leur avancement.

Pour vérifier qu'elle est bien posée, sans rien installer :

```
curl -s -X POST https://french-ia.karlauriostegui-ua.workers.dev \
  -H 'Origin: https://nordellefr.com' -H 'Content-Type: application/json' \
  --data '{"mode":"auth_config"}'
```

`"abierto":true` — la porte est ouverte. `false` — elle est fermée.

### Visiteuse, élève, pause, sortie

Sur le tableau, clique un nom : quatre boutons.

| | |
|---|---|
| **Élève** | elle a payé — c'est le passage que tu feras le jour de la vente |
| **Visiteuse** | entrée toute seule, avant la vente — à poser à la main |
| **En pause** | elle s'arrête un temps ; elle entre toujours |
| **Sortie** | la porte se ferme tout de suite, même si sa session était ouverte |

Le compte en haut de la liste les sépare : « Mes élèves — 12 · 40 visiteuses ».

### Les effacer

Sous ce compte, un lien : **« Effacer les visiteuses »**. Il sert à une chose
— les faire repasser par la porte, pour qu'elles donnent leur nom. Tant que
leur ligne existe, leur adresse les fait entrer en silence ; effacée, la
suivante est une inconnue, et le portail lui demande son nom.

Deux clics, parce que c'est sans retour. Le premier te montre qui part, avec
ce que chacune perd — leçons ouvertes, exercices, questions posées à l'IA,
tout s'en va avec la fiche. Le second efface. Ta propre ligne n'est jamais
touchée, même si elle portait l'étiquette.

## Ce que tu vois sur `estudiantes.html`

Toutes tes élèves : ce qu'elles ont ouvert, ce qu'elles ont terminé, combien
d'exercices, quand elles sont venues pour la dernière fois. Celles qui ne sont
jamais entrées sont marquées. Clique sur un nom : ses leçons une par une, avec
les réponses qu'elle a ratées.

Et en haut, deux cases pour en inscrire une de plus.

Une élève qui ouvre cette page, elle, ne voit que le sien. La liste des
soixante-trois noms, codes et PIN qui vivait dans le source de cette page a
disparu : elle n'y est plus.

## Le tiroir du compte

En haut à gauche de chaque page, trois traits. On clique, un tiroir glisse
depuis le bord : son nom, son adresse Google, et quatre gestes —
**Accueil** (`plateforme.html`, « Te damos la bienvenida »), **Mon
apprentissage** (`niveaux.html`, « Elige tu nivel »), **Mon progrès**
(`estudiantes.html`) et **Fermer la session**. Une ligne qui mènerait là où
l'on se tient déjà ne s'affiche pas. Le voile derrière, la touche
Échap ou les trois traits le referment.

Soixante-trois pages n'avaient aucun lien de retour vers l'accueil des
cours : on y entrait par un lien et on y restait. Le tiroir le donne aux
cent soixante-seize d'un coup, sans toucher une seule page.

Le haut des pages ne nous appartient pas : les leçons y posent leur barre de
score, le site y fixe le sélecteur de langue, les annexes leur lien de
retour. Les trois traits mesurent ce qui est déjà là, à gauche, et se rangent
juste en dessous — d'une page à l'autre ils ne tombent pas tous à la même
hauteur, et c'est voulu.

Fermer la session efface le jeton gardé sur l'appareil, prévient le serveur
qui supprime la session, et dit à Google de ne pas la reconnecter toute
seule au prochain chargement. Le portail revient.

**C'est la seule chose qui la referme.** La session ne s'éteint pas d'elle-même
au bout d'un temps : elle tient d'une visite à l'autre, d'un jour à l'autre,
et se repousse à chaque passage. Elle ne cède qu'à ce bouton, ou à **Sortie**
dans ton tableau, qui ferme toutes ses sessions sur-le-champ.

Deux cas où elle redemandera quand même d'entrer, et qui ne dépendent pas de
nous : si l'élève vide les données de son navigateur, et sur iPhone ou Safari,
si elle ne revient pas sur le site pendant une semaine entière — Safari efface
alors ce que les sites ont gardé. Une élève qui travaille reste connectée.

Le coin remplace le petit « ⎋ » qui vivait en bas à gauche : il ne disait
jamais *qui* était connecté, et sur un appareil partagé c'est la première
chose à savoir. Le panneau est posé par `assets/auth.js`, donc il est sur
les 176 pages d'un coup — il n'y a rien à ajouter page par page.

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
