/* Les plans, et ce que chaque plan ouvre.
 *
 * Une seule table, lue par le menu (niveaux.html), par la page de vocabulaire
 * et par la fiche de la professeure. Pour changer ce qu'un plan contient, on
 * change PLANS ici — nulle part ailleurs.
 *
 * Ce n'est pas un verrou. Le site est servi en pages statiques : qui connaît
 * une adresse l'ouvre. Ceci range le menu pour que l'élève voie ce qu'elle a
 * acheté, pas ce qu'elle n'a pas. Le vrai verrou demanderait de servir les
 * leçons depuis le Worker, ce qui est un autre chantier.
 */
(function () {
  "use strict";

  /* Les modules. L'identifiant circule ; le libellé n'est là que pour nous. */
  var MODULES = {
    "a1":       "A1 — Débutant",
    "a2":       "A2 — Élémentaire",
    "b1":       "B1 — Intermédiaire",
    "b2":       "B2 — Intermédiaire avancé",
    "voc-b1b2": "Vocabulaire B1/B2",
    "voc-c1c2": "Vocabulaire C1/C2",
    "ws-b1b2":  "Workshops B1/B2",
    "ws-c1c2":  "Workshops C1/C2",
    "ia-tef":   "Assistant IA TEF (tâches 1 et 2)",
    "ia-tcf12": "Assistant IA TCF (tâches 1 et 2, écrit et oral)",
    "ia-tcf3":  "Assistant IA TCF C1-C2 (tâche 3, écrit et oral)",
    "tef":      "TEF examen",
    "tcf":      "TCF examen"
  };

  var PLANS = {
    "mobilite": {
      nom: "Mobilité francophone · NCLC 5",
      modules: ["a1", "a2", "b1", "ws-b1b2", "ia-tef", "voc-b1b2", "tef"]
    },
    "nclc7": {
      nom: "Objectif NCLC 7",
      modules: ["a1", "a2", "b1", "b2", "ws-b1b2", "ia-tcf12",
                "ws-c1c2", "ia-tcf3", "voc-b1b2", "voc-c1c2", "tcf"]
    },
    "tef-express": {
      nom: "TEF Canada Express",
      modules: ["tef", "voc-b1b2"]
    },
    "tcf-express": {
      nom: "TCF Canada Express",
      modules: ["tcf", "voc-c1c2"]
    },
    "general": {
      nom: "General French · A1–B2",
      modules: ["a1", "a2", "b1", "b2", "voc-c1c2"]
    }
  };

  /* La fiche est posée par auth.js au moment de la connexion. Pas de fiche,
     pas de plan, ou la professeure : on ne cache rien. */
  function plan() {
    try {
      var f = JSON.parse(sessionStorage.getItem("auth_alumno_v1") || "null");
      if (!f || f.profesora) return null;
      var p = String(f.plan || "").trim();
      return PLANS[p] ? p : null;
    } catch (e) { return null; }
  }

  function modulesDe(p) {
    return PLANS[p] ? PLANS[p].modules.slice() : null;
  }

  function ouvre(p, mod) {
    var m = modulesDe(p);
    return m ? m.indexOf(mod) !== -1 : true;
  }

  /* On pose la règle avant que la page s'affiche : une carte dont aucun
     identifiant n'est acheté ne clignote pas, elle n'apparaît jamais. */
  function range() {
    var p = plan();
    if (!p) return;
    var ouverts = modulesDe(p);
    var sauf = ouverts.map(function (m) {
      return ':not([data-mod~="' + m + '"])';
    }).join("");
    var st = document.createElement("style");
    st.id = "plan-style";
    st.textContent = "[data-mod]" + sauf + "{display:none!important}";
    (document.head || document.documentElement).appendChild(st);
  }

  /* Un groupe vidé de ses cartes garde son titre : on le retire aussi. */
  function nettoie() {
    if (!plan()) return;
    var vide = function (e) {
      return !e.querySelector("[data-mod]:not([hidden])") ||
             ![].some.call(e.querySelectorAll("[data-mod]"), function (c) {
               return c.offsetParent !== null || getComputedStyle(c).display !== "none";
             });
    };
    [].forEach.call(document.querySelectorAll(".group"), function (g) {
      if (vide(g)) g.style.display = "none";
    });
    [].forEach.call(document.querySelectorAll(".pair"), function (d) {
      if (!d.querySelector('.group:not([style*="display: none"])')) d.style.display = "none";
    });
  }

  window.PLANES = {
    MODULES: MODULES, PLANS: PLANS,
    plan: plan, modulesDe: modulesDe, ouvre: ouvre, range: range, nettoie: nettoie
  };

  range();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", nettoie);
  } else {
    nettoie();
  }
})();
