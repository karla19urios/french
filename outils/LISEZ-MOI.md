# `genlang.py` — les six copies de la page de vente

`index.html` parle six langues, mais Google n'en indexe qu'une : il charge la
page, voit l'anglais, et c'est l'anglaise qu'il propose à qui cherche en
espagnol. D'où une copie statique par langue, déjà traduite dans le fichier :

    /es/  /en/  /fr/  /de/  /ko/  /zh/

Chacune déclare ses cinq sœurs (`hreflang`), et la racine reste `x-default` :
elle continue de choisir la langue du visiteur en JavaScript.

## Après chaque modification de `index.html`

```
python3 outils/genlang.py
```

À lancer depuis la racine du dépôt. **Les six copies sont produites à partir de
`index.html` : si tu modifies la page sans relancer, elles vieillissent sans
rien dire.** Le script est idempotent — le relancer deux fois ne change rien de
plus — et il refuse de travailler s'il ne reconnaît pas la page.

Il ne touche pas au texte à la main : pour chaque élément `data-t` il trouve
la balise d'ouverture, compte les ouvertures et les fermetures du même nom, et
s'arrête à la fermeture qui correspond. Un élément traduisible qui en contient
un autre du même type ne le casse donc pas.

Vérification faite avant de livrer : retraduire la copie espagnole vers
l'anglais rend l'anglaise octet pour octet, pour les six langues et les 176
textes. Si l'appariement des balises était faux, elle ne reviendrait pas.

## Ajouter une langue

Ajouter la langue à `I18N` dans `index.html`, puis son code dans `IDIOMAS`,
`HREFLANG`, `OGLOCALE` et `HTMLLANG` en tête du script. Penser au
`sitemap.xml`, qui liste les adresses une par une.
