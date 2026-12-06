'use strict';

const fs = require('fs');
const path = require('path');

/**
 * Découpe une valeur de ligne "Remarque :" en liste d'objets { date, texte }.
 * Gère les remarques vides, les séparateurs ":" ou "-" après la date JJ/MM/AA,
 * et les remarques multiples séparées par ";".
 *
 * @param {string} valeur
 * @returns {Array<{ date: string, texte: string }>}
 */
function parserRemarques(valeur) {
  const propre = (valeur || '').trim();
  if (!propre) return [];

  return propre
    .split(';')
    .map((morceau) => morceau.trim())
    .filter(Boolean)
    .map((morceau) => {
      const match = morceau.match(/^(\d{2}\/\d{2}\/\d{2})\s*[:\-]\s*(.*)$/);
      if (match) {
        return { date: match[1], texte: match[2].trim() };
      }
      return { date: '', texte: morceau };
    });
}

/**
 * Analyse le contenu texte d'un fichier BaseProspect (.bp) et retourne la liste des prospects.
 * Tolère les cas particuliers présents dans les 6 fichiers de référence :
 * - domaines vides (0 prospect entre "### Domaine :" et "END")
 * - ligne "Remarque :" vide ou contenant plusieurs remarques séparées par ";"
 * - "Téléphone2 :" vide ou numéro de téléphone à 11 chiffres
 * - adresses email à plusieurs points après "@" (ex. ".com.uk")
 *
 * @param {string} contenuTexte
 * @returns {object[]}
 */
function parserBaseProspect(contenuTexte) {
  if (typeof contenuTexte !== 'string' || contenuTexte.trim() === '') {
    return [];
  }

  const lignes = contenuTexte.replace(/^\uFEFF/, '').split(/\r?\n/);
  const prospects = [];
  let domaineCourant = '';
  let prospectCourant = null;

  function pousserCourant() {
    if (prospectCourant) {
      prospects.push(prospectCourant);
      prospectCourant = null;
    }
  }

  for (const brute of lignes) {
    const ligne = brute.trim();
    if (!ligne) continue;

    if (ligne === 'END') {
      pousserCourant();
      continue;
    }

    if (ligne.startsWith('### Domaine :')) {
      pousserCourant();
      domaineCourant = ligne.slice('### Domaine :'.length).trim();
      continue;
    }

    if (ligne.startsWith('Nom :')) {
      pousserCourant();
      prospectCourant = {
        domaine: domaineCourant,
        nom: ligne.slice('Nom :'.length).trim(),
        prenom: '',
        entreprise: '',
        fonction: '',
        email: '',
        telephones: [],
        remarques: []
      };
      continue;
    }

    if (!prospectCourant) continue;

    if (ligne.startsWith('Prénom :')) {
      prospectCourant.prenom = ligne.slice('Prénom :'.length).trim();
    } else if (ligne.startsWith('Entreprise :')) {
      prospectCourant.entreprise = ligne.slice('Entreprise :'.length).trim();
    } else if (ligne.startsWith('Fonction :')) {
      prospectCourant.fonction = ligne.slice('Fonction :'.length).trim();
    } else if (ligne.startsWith('Email :')) {
      prospectCourant.email = ligne.slice('Email :'.length).trim();
    } else if (/^Téléphone\d*\s*:/.test(ligne)) {
      const tel = ligne.replace(/^Téléphone\d*\s*:/, '').trim();
      if (tel) {
        prospectCourant.telephones.push(tel);
      }
    } else if (ligne.startsWith('Remarque :')) {
      const remarques = parserRemarques(ligne.slice('Remarque :'.length));
      prospectCourant.remarques.push(...remarques);
    }
  }

  pousserCourant();
  return prospects;
}

/**
 * Formate une liste de prospects en texte au format BaseProspect (.bp).
 * Regroupe les prospects par domaine et termine le fichier par "END".
 *
 * @param {object[]} prospects
 * @param {string} [domaineSiVide] Nom du domaine à écrire si la liste est vide
 * @returns {string}
 */
function formaterBaseProspect(prospects, domaineSiVide) {
  const liste = Array.isArray(prospects) ? prospects : [];

  if (liste.length === 0) {
    if (domaineSiVide) {
      return `### Domaine : ${domaineSiVide}\r\nEND`;
    }
    return 'END';
  }

  const parDomaine = new Map();
  for (const p of liste) {
    const domaine = (p.domaine || domaineSiVide || 'Autre').trim();
    if (!parDomaine.has(domaine)) {
      parDomaine.set(domaine, []);
    }
    parDomaine.get(domaine).push(p);
  }

  const lignes = [];
  for (const [domaine, groupe] of parDomaine.entries()) {
    lignes.push(`### Domaine : ${domaine}`);
    for (const p of groupe) {
      lignes.push(`Nom : ${(p.nom || '').trim()}`);
      lignes.push(`Prénom : ${(p.prenom || '').trim()}`);
      lignes.push(`Entreprise : ${(p.entreprise || '').trim()}`);
      lignes.push(`Fonction : ${(p.fonction || '').trim()}`);
      lignes.push(`Email : ${(p.email || '').trim()}`);

      const tels = Array.isArray(p.telephones)
        ? p.telephones.map((t) => String(t).trim()).filter(Boolean)
        : [];
      if (tels.length === 0) {
        lignes.push('Téléphone1 : ');
      } else {
        tels.forEach((tel, idx) => {
          lignes.push(`Téléphone${idx + 1} : ${tel}`);
        });
      }

      const remarques = Array.isArray(p.remarques)
        ? p.remarques
            .map((r) => {
              if (typeof r === 'string') return r.trim();
              const d = (r.date || '').trim();
              const t = (r.texte || '').trim();
              if (d && t) return `${d} - ${t}`;
              return t || d;
            })
            .filter(Boolean)
            .join('; ')
        : '';
      lignes.push(`Remarque : ${remarques}`);
    }
  }

  lignes.push('END');
  return lignes.join('\r\n');
}

/**
 * Collecte récursivement tous les fichiers .bp dans un dossier (triés par chemin).
 */
function listerFichiersBp(chemin) {
  const fichiers = [];
  const entrees = fs.readdirSync(chemin).sort();
  for (const nom of entrees) {
    const complet = path.join(chemin, nom);
    const stat = fs.statSync(complet);
    if (stat.isDirectory()) {
      fichiers.push(...listerFichiersBp(complet));
    } else if (complet.toLowerCase().endsWith('.bp')) {
      fichiers.push(complet);
    }
  }
  return fichiers;
}

/**
 * Charge tous les prospects depuis un fichier .bp ou un dossier contenant des .bp.
 *
 * @param {string} cheminBase
 * @returns {object[]}
 */
function chargerBase(cheminBase) {
  if (!cheminBase || !fs.existsSync(cheminBase)) {
    throw new Error(`Chemin BaseProspect introuvable : « ${cheminBase} ».`);
  }

  const stat = fs.statSync(cheminBase);
  const fichiers = stat.isDirectory() ? listerFichiersBp(cheminBase) : [cheminBase];
  const prospects = [];

  for (const fichier of fichiers) {
    const contenu = fs.readFileSync(fichier, 'utf8');
    prospects.push(...parserBaseProspect(contenu));
  }

  return prospects;
}

/**
 * Génère un nom de sous-dossier propre pour un domaine nouvellement créé.
 */
function nomDossierPourDomaine(domaine) {
  const propre = domaine
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '');
  return propre || 'Autre';
}

/**
 * Sauvegarde la liste de prospects dans un fichier .bp unique ou par domaine dans un dossier.
 *
 * @param {string} cheminBase
 * @param {object[]} prospects
 */
function sauvegarderBase(cheminBase, prospects) {
  const liste = Array.isArray(prospects) ? prospects : [];

  if (fs.existsSync(cheminBase) && fs.statSync(cheminBase).isFile()) {
    fs.writeFileSync(cheminBase, formaterBaseProspect(liste), 'utf8');
    return;
  }

  if (cheminBase.toLowerCase().endsWith('.bp')) {
    fs.mkdirSync(path.dirname(cheminBase), { recursive: true });
    fs.writeFileSync(cheminBase, formaterBaseProspect(liste), 'utf8');
    return;
  }

  fs.mkdirSync(cheminBase, { recursive: true });

  // Associe chaque domaine déjà présent dans le dossier à son fichier .bp existant
  const fichiersParDomaine = new Map();
  for (const fichier of listerFichiersBp(cheminBase)) {
    const premiereLigne = (fs.readFileSync(fichier, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)[0] || '').trim();
    if (premiereLigne.startsWith('### Domaine :')) {
      const domaine = premiereLigne.slice('### Domaine :'.length).trim();
      if (!fichiersParDomaine.has(domaine)) {
        fichiersParDomaine.set(domaine, fichier);
      }
    }
  }

  const parDomaine = new Map();
  for (const p of liste) {
    const domaine = (p.domaine || 'Autre').trim();
    if (!parDomaine.has(domaine)) {
      parDomaine.set(domaine, []);
    }
    parDomaine.get(domaine).push(p);
  }

  // Met à jour tous les fichiers existants (y compris si un domaine est devenu vide après doublons)
  for (const [domaine, fichier] of fichiersParDomaine.entries()) {
    const groupe = parDomaine.get(domaine) || [];
    fs.writeFileSync(fichier, formaterBaseProspect(groupe, domaine), 'utf8');
    parDomaine.delete(domaine);
  }

  // Crée les fichiers .bp pour tout nouveau domaine importé
  for (const [domaine, groupe] of parDomaine.entries()) {
    const dossier = path.join(cheminBase, nomDossierPourDomaine(domaine));
    fs.mkdirSync(dossier, { recursive: true });
    const cible = path.join(dossier, 'prosp_1.bp');
    fs.writeFileSync(cible, formaterBaseProspect(groupe, domaine), 'utf8');
  }
}

module.exports = {
  parserBaseProspect,
  formaterBaseProspect,
  chargerBase,
  sauvegarderBase
};
