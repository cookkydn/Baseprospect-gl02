'use strict';

const fs = require('fs');
const readline = require('readline');
const { DOMAINES } = require('./verifVcard');

/**
 * Échappe un texte vCard 4.0 selon la RFC 6350 :
 * \ -> \\ , , -> \, , ; -> \; , retour à la ligne -> \n
 *
 * @param {string} texte
 * @returns {string}
 */
function echapperTexteVcard(texte) {
  if (typeof texte !== 'string') return '';
  return texte
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Encode une valeur de paramètre vCard selon la RFC 6868 (ENF02) :
 * ^ -> ^^ , retour à la ligne -> ^n , " -> ^'
 *
 * @param {string} valeur
 * @returns {string}
 */
function encoderParametreRFC6868(valeur) {
  if (typeof valeur !== 'string') return '';
  return valeur
    .replace(/\^/g, '^^')
    .replace(/\r?\n/g, '^n')
    .replace(/"/g, "^'");
}

/**
 * Détermine le type vCard d'un numéro de téléphone (cell pour mobile, voice sinon).
 *
 * @param {string} numero
 * @returns {'cell'|'voice'}
 */
function determinerTypeTelephone(numero) {
  const propre = String(numero).replace(/[\s.-]/g, '');
  if (/^(0[67]|\+33[67])/.test(propre)) {
    return 'cell';
  }
  return 'voice';
}

/**
 * Convertit un seul objet Prospect en fiche vCard 4.0 (RFC 6350 & 6868).
 *
 * @param {object} prospect
 * @returns {string}
 */
function formaterUneVcard(prospect) {
  const nom = (prospect.nom || '').trim();
  const prenom = (prospect.prenom || '').trim();
  const nomComplet = `${prenom} ${nom}`.trim() || (prospect.entreprise || '').trim() || 'Prospect';

  const lignes = [
    'BEGIN:VCARD',
    'VERSION:4.0',
    `FN:${echapperTexteVcard(nomComplet)}`,
    `N:${echapperTexteVcard(nom)};${echapperTexteVcard(prenom)};;;`
  ];

  if (prospect.entreprise && prospect.entreprise.trim()) {
    lignes.push(`ORG:${echapperTexteVcard(prospect.entreprise.trim())}`);
  }

  if (prospect.fonction && prospect.fonction.trim()) {
    lignes.push(`TITLE:${echapperTexteVcard(prospect.fonction.trim())}`);
  }

  if (prospect.email && prospect.email.trim()) {
    lignes.push(`EMAIL;PREF=1:${prospect.email.trim()}`);
  }

  const telephones = Array.isArray(prospect.telephones)
    ? prospect.telephones.map((t) => String(t).trim()).filter(Boolean)
    : [];

  for (const tel of telephones) {
    const type = determinerTypeTelephone(tel);
    const propre = tel.replace(/[\s.-]/g, '');
    if (propre.startsWith('+')) {
      lignes.push(`TEL;TYPE=${type};VALUE=uri:tel:${propre}`);
    } else {
      lignes.push(`TEL;TYPE=${type}:${propre}`);
    }
  }

  if (prospect.domaine && prospect.domaine.trim()) {
    lignes.push(`CATEGORIES:${echapperTexteVcard(prospect.domaine.trim())}`);
  }

  if (Array.isArray(prospect.remarques) && prospect.remarques.length > 0) {
    const morceaux = prospect.remarques
      .map((r) => {
        if (typeof r === 'string') return echapperTexteVcard(r.trim());
        const d = (r.date || '').trim();
        const t = (r.texte || '').trim();
        if (d && t) return `${d} - ${echapperTexteVcard(t)}`;
        if (t) return echapperTexteVcard(t);
        return '';
      })
      .filter(Boolean);

    if (morceaux.length > 0) {
      // Séparateur '\; ' entre remarques comme dans l'Annexe Hadès p. 19
      lignes.push(`NOTE:${morceaux.join('\\; ')}`);
    }
  }

  lignes.push('END:VCARD');
  return lignes.join('\r\n') + '\r\n';
}

/**
 * Convertit une liste de prospects en contenu de fichier vCard 4.0 (.vcf).
 *
 * @param {object[]} prospects
 * @returns {string}
 */
function genererVcard(prospects) {
  if (!Array.isArray(prospects) || prospects.length === 0) {
    return '';
  }
  return prospects.map(formaterUneVcard).join('');
}

/**
 * Retourne les prospects appartenant à l'un des domaines demandés
 * (ne modifie pas le tableau d'origine).
 *
 * @param {object[]} prospects
 * @param {string[]} domainesChoisis
 * @returns {object[]}
 */
function filtrerParDomaines(prospects, domainesChoisis) {
  if (!Array.isArray(prospects) || !Array.isArray(domainesChoisis)) {
    return [];
  }
  const ensemble = new Set(domainesChoisis.map((d) => d.trim().toLowerCase()));
  return prospects.filter(
    (p) => p && typeof p.domaine === 'string' && ensemble.has(p.domaine.trim().toLowerCase())
  );
}

/**
 * Interprète la saisie de l'utilisateur pour choisir un ou plusieurs domaines :
 * - numéros séparés par des virgules (ex: "1, 7")
 * - noms complets séparés par des virgules
 * - "tous" pour sélectionner tous les domaines
 *
 * @param {string} saisie
 * @param {string[]} listeDomaines
 * @returns {{ annule?: boolean, domaines?: string[], invalides?: string[] }}
 */
function analyserChoixDomaines(saisie, listeDomaines) {
  const propre = (saisie || '').trim();
  if (!propre) {
    return { domaines: [], invalides: ['(aucun domaine saisi)'] };
  }
  if (['q', 'quitter', '0'].includes(propre.toLowerCase())) {
    return { annule: true };
  }
  if (propre.toLowerCase() === 'tous') {
    return { domaines: listeDomaines.slice(), invalides: [] };
  }

  const choix = propre.split(',').map((c) => c.trim()).filter(Boolean);
  const domaines = [];
  const invalides = [];

  for (const element of choix) {
    if (/^\d+$/.test(element)) {
      const idx = Number(element) - 1;
      if (idx >= 0 && idx < listeDomaines.length) {
        if (!domaines.includes(listeDomaines[idx])) {
          domaines.push(listeDomaines[idx]);
        }
      } else {
        invalides.push(element);
      }
    } else {
      const trouve = listeDomaines.find((d) => d.toLowerCase() === element.toLowerCase());
      if (trouve) {
        if (!domaines.includes(trouve)) {
          domaines.push(trouve);
        }
      } else {
        invalides.push(element);
      }
    }
  }

  return { domaines, invalides };
}

/**
 * Commande EF01 : Export téléphonique filtré (BaseProspect -> vCard).
 * Permet de choisir un ou plusieurs domaines de façon interactive puis écrit le fichier .vcf.
 * Ne modifie jamais la base d'origine.
 *
 * @param {object[]} prospects
 * @param {string} [cheminSortie='export.vcf']
 * @param {object} [options]
 * @param {import('stream').Readable} [options.entree]
 * @param {import('stream').Writable} [options.sortie]
 * @param {string[]} [options.domaines] Sélection directe (utile pour les tests)
 * @returns {Promise<{ succes: boolean, fichier?: string, nbProspects: number, avertissement?: string, erreur?: string }>}
 */
async function exporterVcard(prospects, cheminSortie = 'export.vcf', options = {}) {
  const entree = options.entree || process.stdin;
  const sortie = options.sortie || process.stdout;
  const ecrire = (msg) => sortie.write(msg + '\n');

  if (!Array.isArray(prospects)) {
    const erreur = 'Erreur : la base BaseProspect est illisible ou mal formée. Aucun fichier produit.';
    ecrire(erreur);
    return { succes: false, nbProspects: 0, erreur };
  }

  // Liste des domaines existants (les 12 domaines officiels + tout domaine éventuel présent dans la base)
  const listeDomaines = DOMAINES.slice();
  for (const p of prospects) {
    if (p && p.domaine && !listeDomaines.includes(p.domaine)) {
      listeDomaines.push(p.domaine);
    }
  }

  let domainesChoisis;

  if (Array.isArray(options.domaines)) {
    const invalides = options.domaines.filter(
      (d) => !listeDomaines.some((existant) => existant.toLowerCase() === String(d).trim().toLowerCase())
    );
    if (invalides.length > 0) {
      const erreur = `Erreur : domaine(s) inexistant(s) : ${invalides.join(', ')}. Aucun fichier produit.`;
      ecrire(erreur);
      return { succes: false, nbProspects: 0, erreur };
    }
    domainesChoisis = options.domaines;
  } else {
    ecrire('Domaines disponibles pour l\'export vCard :');
    listeDomaines.forEach((domaine, index) => {
      const nb = filtrerParDomaines(prospects, [domaine]).length;
      ecrire(`  ${index + 1}. ${domaine} (${nb} prospect${nb > 1 ? 's' : ''})`);
    });
    ecrire('Saisissez un ou plusieurs numéros ou noms séparés par des virgules (ex: 1, 7), "tous" ou "q" pour annuler :');

    const rl = readline.createInterface({ input: entree, output: sortie });
    let saisie = '';
    try {
      for await (const ligne of rl) {
        saisie = ligne;
        break;
      }
    } finally {
      rl.close();
    }

    const analyse = analyserChoixDomaines(saisie, listeDomaines);
    if (analyse.annule) {
      ecrire('Export annulé.');
      return { succes: false, nbProspects: 0 };
    }
    if (analyse.invalides && analyse.invalides.length > 0) {
      const erreur = `Erreur : domaine(s) inexistant(s) : ${analyse.invalides.join(', ')}. Aucun fichier produit.`;
      ecrire(erreur);
      return { succes: false, nbProspects: 0, erreur };
    }
    domainesChoisis = analyse.domaines;
  }

  if (!domainesChoisis || domainesChoisis.length === 0) {
    const erreur = 'Erreur : aucun domaine sélectionné. Aucun fichier produit.';
    ecrire(erreur);
    return { succes: false, nbProspects: 0, erreur };
  }

  const selection = filtrerParDomaines(prospects, domainesChoisis);
  if (selection.length === 0) {
    const avertissement = `Avertissement : aucun prospect trouvé dans le(s) domaine(s) sélectionné(s) (${domainesChoisis.join(', ')}). Aucun fichier créé.`;
    ecrire(avertissement);
    return { succes: true, nbProspects: 0, avertissement };
  }

  const contenuVcf = genererVcard(selection);

  try {
    fs.writeFileSync(cheminSortie, contenuVcf, 'utf8');
  } catch (err) {
    const erreur = `Erreur : impossible d'écrire le fichier « ${cheminSortie} » (${err.code || err.message}).`;
    ecrire(erreur);
    return { succes: false, nbProspects: 0, erreur };
  }

  ecrire(
    `Export réussi : ${selection.length} prospect(s) exporté(s) dans « ${cheminSortie} » (domaines : ${domainesChoisis.join(', ')}).`
  );
  return {
    succes: true,
    fichier: cheminSortie,
    nbProspects: selection.length
  };
}

module.exports = {
  echapperTexteVcard,
  encoderParametreRFC6868,
  determinerTypeTelephone,
  formaterUneVcard,
  genererVcard,
  filtrerParDomaines,
  analyserChoixDomaines,
  exporterVcard
};
