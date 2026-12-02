'use strict';

const fs = require('fs');
const path = require('path');

/**
 * Liste officielle des 12 domaines d'activité de RegistreTPE
 * (cahier des charges Hadès, Annexe p. 20).
 * Utilise Prospect.js s'il est présent sur la branche, sinon cette liste par défaut.
 */
let DOMAINES = [
  'Nettoyage de locaux',
  'Portiques de sécurité',
  'Sécurité électronique',
  'Transport',
  'Travaux et aménagement',
  'Véhicules Utilitaires Légers',
  'Comptabilité et gestion',
  'Cession et transmission entreprise',
  'Permanence Téléphonique',
  'Recouvrement amiable et judiciaire',
  'Boissons et fontaine à eau',
  'Imprimante Multifonction & Photocopieur'
];

let ProspectClasse = null;
try {
  const modele = require('./Prospect');
  if (Array.isArray(modele.DOMAINES)) DOMAINES = modele.DOMAINES;
  if (typeof modele.Prospect === 'function') ProspectClasse = modele.Prospect;
} catch (_) {
  // Prospect.js pas encore fusionné sur main : on utilise un objet simple au même format
}

// Types de téléphone autorisés par la RFC 6350 et le cahier des charges Hadès (p. 14-15)
const TYPES_TEL_VALIDES = ['text', 'voice', 'fax', 'cell', 'video', 'pager', 'textphone'];

/**
 * Crée un objet Prospect respectant le format commun de l'équipe.
 */
function creerProspect(donnees) {
  if (ProspectClasse) {
    return new ProspectClasse(donnees);
  }
  return {
    domaine: donnees.domaine || '',
    nom: donnees.nom || '',
    prenom: donnees.prenom || '',
    entreprise: donnees.entreprise || '',
    fonction: donnees.fonction || '',
    email: donnees.email || '',
    telephones: Array.isArray(donnees.telephones) ? donnees.telephones : [],
    remarques: Array.isArray(donnees.remarques) ? donnees.remarques : []
  };
}

/**
 * Déséchappe un texte vCard 4.0 selon la RFC 6350 :
 * \\ -> \ , \, -> , , \; -> ; , \n ou \N -> saut de ligne
 *
 * @param {string} texte
 * @returns {string}
 */
function desechapperTexteVcard(texte) {
  if (typeof texte !== 'string') return '';
  let resultat = '';
  for (let i = 0; i < texte.length; i++) {
    if (texte[i] === '\\' && i + 1 < texte.length) {
      const suivant = texte[i + 1];
      if (suivant === 'n' || suivant === 'N') {
        resultat += '\n';
        i++;
      } else if (suivant === '\\' || suivant === ',' || suivant === ';') {
        resultat += suivant;
        i++;
      } else {
        resultat += texte[i];
      }
    } else {
      resultat += texte[i];
    }
  }
  return resultat;
}

/**
 * Décode une valeur de paramètre vCard selon la RFC 6868 :
 * ^n -> saut de ligne, ^' -> guillemet ", ^^ -> ^
 *
 * @param {string} valeur
 * @returns {string}
 */
function decoderParametreRFC6868(valeur) {
  if (typeof valeur !== 'string') return '';
  let resultat = '';
  for (let i = 0; i < valeur.length; i++) {
    if (valeur[i] === '^' && i + 1 < valeur.length) {
      const suivant = valeur[i + 1];
      if (suivant === 'n') {
        resultat += '\n';
        i++;
      } else if (suivant === "'") {
        resultat += '"';
        i++;
      } else if (suivant === '^') {
        resultat += '^';
        i++;
      } else {
        resultat += valeur[i];
      }
    } else {
      resultat += valeur[i];
    }
  }
  return resultat;
}

/**
 * Découpe une chaîne sur un séparateur (ex: ';') en ignorant ceux qui sont échappés par '\'.
 *
 * @param {string} texte
 * @param {string} separateur
 * @returns {string[]}
 */
function decouperSansEchappement(texte, separateur) {
  const morceaux = [];
  let courant = '';
  for (let i = 0; i < texte.length; i++) {
    if (texte[i] === '\\' && i + 1 < texte.length) {
      courant += texte[i] + texte[i + 1];
      i++;
    } else if (texte[i] === separateur) {
      morceaux.push(courant);
      courant = '';
    } else {
      courant += texte[i];
    }
  }
  morceaux.push(courant);
  return morceaux;
}

/**
 * Vérifie qu'une date respecte le format JJ/MM/AA, existe dans le calendrier
 * et ne se situe pas dans le futur (EF04).
 *
 * @param {string} chaineDate
 * @param {Date} [dateReference] Date du jour (paramétrable pour les tests unitaires)
 * @returns {{ valide: boolean, raison?: string }}
 */
function validerDateJJMMAA(chaineDate, dateReference = new Date()) {
  if (typeof chaineDate !== 'string' || !/^\d{2}\/\d{2}\/\d{2}$/.test(chaineDate)) {
    return {
      valide: false,
      raison: `Date « ${chaineDate} » invalide : le format attendu est JJ/MM/AA.`
    };
  }

  const [jourStr, moisStr, anneeStr] = chaineDate.split('/');
  const jour = Number(jourStr);
  const mois = Number(moisStr);
  const annee = 2000 + Number(anneeStr);

  if (mois < 1 || mois > 12) {
    return {
      valide: false,
      raison: `Date « ${chaineDate} » invalide : le mois doit être compris entre 01 et 12.`
    };
  }

  const dateObj = new Date(annee, mois - 1, jour);
  const dateReelle =
    dateObj.getFullYear() === annee &&
    dateObj.getMonth() === mois - 1 &&
    dateObj.getDate() === jour;

  if (!dateReelle) {
    return {
      valide: false,
      raison: `Date « ${chaineDate} » inexistante dans le calendrier.`
    };
  }

  const aujourdhui = new Date(
    dateReference.getFullYear(),
    dateReference.getMonth(),
    dateReference.getDate()
  );

  if (dateObj > aujourdhui) {
    return {
      valide: false,
      raison: `Date « ${chaineDate} » invalide : une date ne peut pas être dans le futur.`
    };
  }

  return { valide: true };
}

/**
 * Vérifie la syntaxe d'une adresse email.
 *
 * @param {string} email
 * @returns {boolean}
 */
function verifierEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(email.trim());
}

/**
 * Analyse les paramètres d'une propriété vCard (ex: "TYPE=cell;PREF=1").
 *
 * @param {string[]} partiesParams
 * @returns {{ params: Object<string, string>, erreurs: string[] }}
 */
function analyserParametres(partiesParams) {
  const params = {};
  const erreurs = [];

  for (const partie of partiesParams) {
    const idx = partie.indexOf('=');
    if (idx === -1) {
      erreurs.push(`Paramètre mal formé « ${partie} » (forme attendue CLE=VALEUR).`);
      continue;
    }
    const cle = partie.slice(0, idx).trim().toUpperCase();
    let val = partie.slice(idx + 1).trim();
    if (val.startsWith('"') && val.endsWith('"') && val.length >= 2) {
      val = val.slice(1, -1);
    }
    params[cle] = decoderParametreRFC6868(val);
  }

  if (params.PREF !== undefined) {
    if (!/^(100|[1-9][0-9]?)$/.test(params.PREF)) {
      erreurs.push(`Paramètre PREF=« ${params.PREF} » invalide (entier de 1 à 100 attendu).`);
    }
  }

  return { params, erreurs };
}

/**
 * Vérifie une propriété TEL (paramètres + numéro de téléphone).
 * Accepte TEL:0102030405, TEL;TYPE=cell:06..., TEL;VALUE=text:01..., TEL;VALUE=uri:tel:+33...
 *
 * @param {Object<string, string>} params
 * @param {string} valeurBrute
 * @returns {{ valide: boolean, numero?: string, erreurs: string[] }}
 */
function verifierTelephone(params, valeurBrute) {
  const erreurs = [];
  const valeur = valeurBrute.trim();

  if (params.TYPE !== undefined) {
    const types = params.TYPE.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
    for (const t of types) {
      if (!TYPES_TEL_VALIDES.includes(t)) {
        erreurs.push(`Type de téléphone inconnu « ${t} » (valeurs autorisées : ${TYPES_TEL_VALIDES.join(', ')}).`);
      }
    }
  }

  if (params.VALUE !== undefined) {
    const typeVal = params.VALUE.toLowerCase();
    if (typeVal !== 'text' && typeVal !== 'uri') {
      erreurs.push(`Paramètre VALUE=« ${params.VALUE} » invalide pour TEL (text ou uri attendu).`);
    }
  }

  const estUri = (params.VALUE && params.VALUE.toLowerCase() === 'uri') || valeur.toLowerCase().startsWith('tel:');
  let numeroPropre = valeur;

  if (estUri) {
    if (!/^tel:\+?[\d-]+$/i.test(valeur)) {
      erreurs.push(`Numéro URI téléphone invalide « ${valeur} » (forme attendue tel:+33-6-... ou tel:06...).`);
    } else {
      numeroPropre = valeur.slice(4).replace(/-/g, '');
    }
  } else {
    const chiffres = valeur.replace(/[\s.-]/g, '');
    if (!/^\+?\d{10,15}$/.test(chiffres)) {
      erreurs.push(`Numéro de téléphone invalide « ${valeur} » (au moins 10 chiffres attendus).`);
    } else {
      numeroPropre = chiffres;
    }
  }

  return {
    valide: erreurs.length === 0,
    numero: numeroPropre,
    erreurs
  };
}

/**
 * Extrait et valide les remarques d'une ligne NOTE (dates JJ/MM/AA valides et non futures).
 * Gère plusieurs remarques séparées par '\;' ou ';', avec séparateur ':' ou '-' après la date.
 *
 * @param {string} valeurBrute
 * @param {number} numeroLigne
 * @param {Date} dateReference
 * @returns {{ remarques: Array<{date: string, texte: string}>, erreurs: Array<{ligne: number, raison: string}> }}
 */
function extraireRemarquesNote(valeurBrute, numeroLigne, dateReference) {
  const remarques = [];
  const erreurs = [];

  if (!valeurBrute || !valeurBrute.trim()) {
    return { remarques, erreurs };
  }

  // Dans vCard 4.0, un ';' dans NOTE est échappé en '\;' (ex: Annexe Hadès p. 19)
  const segments = valeurBrute
    .split(/(?:\\;|;)\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const segment of segments) {
    const matchDate = segment.match(/^(\d{1,2}\/\d{1,2}\/\d{2,4})\s*[:\-]\s*(.*)$/);
    if (matchDate) {
      const dateStr = matchDate[1];
      const texte = desechapperTexteVcard(matchDate[2].trim());
      const check = validerDateJJMMAA(dateStr, dateReference);
      if (!check.valide) {
        erreurs.push({ ligne: numeroLigne, raison: check.raison });
      } else {
        remarques.push({ date: dateStr, texte });
      }
    } else {
      // Vérifie si la remarque commence par un semblant de date mal formé (ex: "2025-10-12 - ...")
      const matchDateIso = segment.match(/^(\d{4}-\d{2}-\d{2})\s*[:\-]/);
      if (matchDateIso) {
        erreurs.push({
          ligne: numeroLigne,
          raison: `Date « ${matchDateIso[1]} » invalide : le format attendu est JJ/MM/AA.`
        });
      } else {
        remarques.push({ date: '', texte: desechapperTexteVcard(segment) });
      }
    }
  }

  return { remarques, erreurs };
}

/**
 * Déplie les lignes RFC 6350 (une ligne commençant par espace ou tabulation prolonge la précédente)
 * tout en gardant le numéro de ligne d'origine dans le fichier.
 *
 * @param {string} contenuVcf
 * @returns {Array<{ numero: number, texte: string }>}
 */
function preparerLignesVcard(contenuVcf) {
  const brutes = contenuVcf.replace(/^\uFEFF/, '').split(/\r?\n/);
  const lignes = [];

  for (let i = 0; i < brutes.length; i++) {
    const brute = brutes[i];
    if ((brute.startsWith(' ') || brute.startsWith('\t')) && lignes.length > 0) {
      lignes[lignes.length - 1].texte += brute.slice(1);
    } else {
      lignes.push({ numero: i + 1, texte: brute });
    }
  }
  return lignes;
}

/**
 * Sépare une ligne de propriété vCard en { nom, partiesParams, valeur }.
 * Tient compte des ':' éventuels entre guillemets dans les paramètres.
 */
function decouperLignePropriete(texteLigne) {
  let dansGuillemets = false;
  let indexDeuxPoints = -1;
  for (let i = 0; i < texteLigne.length; i++) {
    if (texteLigne[i] === '"') dansGuillemets = !dansGuillemets;
    if (texteLigne[i] === ':' && !dansGuillemets) {
      indexDeuxPoints = i;
      break;
    }
  }
  if (indexDeuxPoints === -1) return null;

  const gauche = texteLigne.slice(0, indexDeuxPoints);
  const valeur = texteLigne.slice(indexDeuxPoints + 1);
  const morceaux = gauche.split(';');
  const nom = morceaux[0].trim().toUpperCase();
  const partiesParams = morceaux.slice(1);

  if (!/^[A-Z0-9-]+$/.test(nom)) return null;
  return { nom, partiesParams, valeur };
}

/**
 * Vérifie tout un contenu vCard (.vcf) ligne par ligne (EF04).
 * Relève TOUTES les erreurs sans s'arrêter à la première et isole les contacts valides.
 *
 * @param {string} contenuVcf
 * @param {{ dateReference?: Date }} [options]
 * @returns {{ valides: object[], erreurs: Array<{ligne: number, carte: number, raison: string}>, totalCartes: number }}
 */
function verifierVcard(contenuVcf, options = {}) {
  const dateReference = options.dateReference || new Date();
  const valides = [];
  const erreurs = [];

  if (typeof contenuVcf !== 'string' || contenuVcf.trim() === '') {
    erreurs.push({ ligne: 1, carte: 0, raison: 'Le fichier vCard est vide.' });
    return { valides, erreurs, totalCartes: 0 };
  }

  const lignes = preparerLignesVcard(contenuVcf);
  let carteCourante = null;
  let numeroCarte = 0;

  function ajouterErreur(ligne, raison, cibleCarte = carteCourante) {
    const numCarte = cibleCarte ? cibleCarte.numero : 0;
    erreurs.push({ ligne, carte: numCarte, raison });
    if (cibleCarte) cibleCarte.aDesErreurs = true;
  }

  function finaliserCarte(ligneFin) {
    if (!carteCourante) return;

    if (!carteCourante.aVersionValide) {
      if (!carteCourante.versionDejaSignalee) {
        ajouterErreur(
          carteCourante.ligneDebut,
          'Propriété VERSION:4.0 manquante juste après BEGIN:VCARD.'
        );
      }
    }

    if (!carteCourante.fn) {
      ajouterErreur(ligneFin, 'Champ obligatoire FN manquant dans la fiche vCard.');
    }

    if (!carteCourante.domainePresent) {
      ajouterErreur(
        ligneFin,
        'Domaine (CATEGORIES) manquant : il doit faire partie des 12 domaines de RegistreTPE.'
      );
    }

    if (carteCourante.telephones.length === 0 && !carteCourante.telInvalideSignale) {
      ajouterErreur(ligneFin, 'Au moins un numéro de téléphone (TEL) valide est obligatoire.');
    }

    if (!carteCourante.aDesErreurs) {
      // Si N est absent, on déduit prénom et nom à partir de FN
      let nom = carteCourante.nom;
      let prenom = carteCourante.prenom;
      if (!nom && !prenom && carteCourante.fn) {
        const parts = carteCourante.fn.trim().split(/\s+/);
        if (parts.length === 1) {
          nom = parts[0];
        } else {
          prenom = parts.slice(0, -1).join(' ');
          nom = parts[parts.length - 1];
        }
      }

      valides.push(
        creerProspect({
          domaine: carteCourante.domaine,
          nom,
          prenom,
          entreprise: carteCourante.entreprise,
          fonction: carteCourante.fonction,
          email: carteCourante.email,
          telephones: carteCourante.telephones,
          remarques: carteCourante.remarques
        })
      );
    }

    carteCourante = null;
  }

  for (const { numero, texte } of lignes) {
    const propre = texte.trim();
    if (propre === '') continue;

    const upper = propre.toUpperCase();

    if (upper === 'BEGIN:VCARD') {
      if (carteCourante) {
        ajouterErreur(numero, 'END:VCARD manquant avant un nouveau BEGIN:VCARD.');
        finaliserCarte(numero);
      }
      numeroCarte++;
      carteCourante = {
        numero: numeroCarte,
        ligneDebut: numero,
        attendVersion: true,
        aVersionValide: false,
        versionDejaSignalee: false,
        aDesErreurs: false,
        telInvalideSignale: false,
        domainePresent: false,
        fn: '',
        nom: '',
        prenom: '',
        entreprise: '',
        fonction: '',
        email: '',
        domaine: '',
        telephones: [],
        remarques: []
      };
      continue;
    }

    if (!carteCourante) {
      ajouterErreur(numero, `Ligne inattendue en dehors d'une fiche BEGIN:VCARD / END:VCARD : « ${propre} ».`);
      continue;
    }

    if (upper === 'END:VCARD') {
      finaliserCarte(numero);
      continue;
    }

    const prop = decouperLignePropriete(propre);
    if (!prop) {
      if (carteCourante.attendVersion) {
        carteCourante.attendVersion = false;
        carteCourante.versionDejaSignalee = true;
        ajouterErreur(numero, 'VERSION:4.0 attendu immédiatement après BEGIN:VCARD.');
      }
      ajouterErreur(numero, `Syntaxe de ligne invalide « ${propre} » (forme attendue PROPRIETE:valeur).`);
      continue;
    }

    // La ligne juste après BEGIN:VCARD doit obligatoirement être VERSION:4.0
    if (carteCourante.attendVersion) {
      carteCourante.attendVersion = false;
      if (prop.nom === 'VERSION') {
        if (prop.valeur.trim() === '4.0') {
          carteCourante.aVersionValide = true;
        } else {
          carteCourante.versionDejaSignalee = true;
          ajouterErreur(numero, `Version vCard non supportée « ${prop.valeur.trim()} » (VERSION:4.0 obligatoire).`);
        }
        continue;
      } else {
        carteCourante.versionDejaSignalee = true;
        ajouterErreur(numero, 'VERSION:4.0 doit apparaître immédiatement après BEGIN:VCARD.');
        // On continue quand même l'analyse de cette propriété pour ne rater aucune erreur
      }
    }

    const { params, erreurs: erreursParams } = analyserParametres(prop.partiesParams);
    for (const msg of erreursParams) {
      ajouterErreur(numero, msg);
    }

    switch (prop.nom) {
      case 'VERSION':
        if (prop.valeur.trim() !== '4.0') {
          ajouterErreur(numero, `Version vCard non supportée « ${prop.valeur.trim()} » (VERSION:4.0 obligatoire).`);
        } else {
          carteCourante.aVersionValide = true;
        }
        break;

      case 'FN': {
        const fnVal = desechapperTexteVcard(prop.valeur.trim());
        if (!fnVal) {
          ajouterErreur(numero, 'La propriété FN ne peut pas être vide.');
        } else if (fnVal.length > 100) {
          ajouterErreur(numero, 'La propriété FN dépasse 100 caractères.');
        } else if (!/^[\p{L}\s'-]+$/u.test(fnVal)) {
          ajouterErreur(numero, `La propriété FN « ${fnVal} » contient des caractères non autorisés (lettres, espaces et tirets attendus).`);
        } else {
          carteCourante.fn = fnVal;
        }
        break;
      }

      case 'N': {
        const champs = decouperSansEchappement(prop.valeur, ';');
        if (champs.length < 2) {
          ajouterErreur(numero, 'Propriété N mal formée (forme attendue N:Nom;Prénom;;;).');
        } else {
          carteCourante.nom = desechapperTexteVcard(champs[0].trim());
          carteCourante.prenom = desechapperTexteVcard(champs[1].trim());
        }
        break;
      }

      case 'ORG': {
        const orgMorceaux = decouperSansEchappement(prop.valeur, ';')
          .map((m) => desechapperTexteVcard(m.trim()))
          .filter(Boolean);
        carteCourante.entreprise = orgMorceaux.join(' - ');
        break;
      }

      case 'TITLE':
        carteCourante.fonction = desechapperTexteVcard(prop.valeur.trim());
        break;

      case 'EMAIL': {
        const emailVal = prop.valeur.trim();
        if (!verifierEmail(emailVal)) {
          ajouterErreur(numero, `Adresse email invalide « ${emailVal} ».`);
        } else {
          carteCourante.email = emailVal;
        }
        break;
      }

      case 'TEL': {
        const resTel = verifierTelephone(params, prop.valeur);
        if (!resTel.valide) {
          carteCourante.telInvalideSignale = true;
          for (const msg of resTel.erreurs) {
            ajouterErreur(numero, msg);
          }
        } else {
          carteCourante.telephones.push(resTel.numero);
        }
        break;
      }

      case 'CATEGORIES': {
        carteCourante.domainePresent = true;
        const domaineVal = desechapperTexteVcard(prop.valeur.trim());
        if (!DOMAINES.includes(domaineVal)) {
          ajouterErreur(
            numero,
            `Domaine inconnu « ${domaineVal} » : doit faire partie des 12 domaines de RegistreTPE.`
          );
        } else {
          carteCourante.domaine = domaineVal;
        }
        break;
      }

      case 'NOTE': {
        const resNote = extraireRemarquesNote(prop.valeur, numero, dateReference);
        for (const err of resNote.erreurs) {
          ajouterErreur(err.ligne, err.raison);
        }
        carteCourante.remarques.push(...resNote.remarques);
        break;
      }

      default:
        // Autres champs vCard 4.0 standards (UID, REV, ADR, etc.) tolérés (ENF02)
        break;
    }
  }

  if (carteCourante) {
    ajouterErreur(lignes[lignes.length - 1].numero, 'END:VCARD manquant en fin de fichier.');
    finaliserCarte(lignes[lignes.length - 1].numero);
  }

  return { valides, erreurs, totalCartes: numeroCarte };
}

/**
 * Vérifie un fichier .vcf sur le disque (extension, existence, lecture, contenu) — EF04.
 *
 * @param {string} cheminFichier
 * @param {{ dateReference?: Date }} [options]
 * @returns {{ ok: boolean, erreurFichier?: string, valides: object[], erreurs: Array<{ligne: number, carte: number, raison: string}>, totalCartes: number }}
 */
function verifierFichierVcard(cheminFichier, options = {}) {
  if (!cheminFichier || typeof cheminFichier !== 'string') {
    return {
      ok: false,
      erreurFichier: 'Aucun chemin de fichier fourni.',
      valides: [],
      erreurs: [],
      totalCartes: 0
    };
  }

  if (path.extname(cheminFichier).toLowerCase() !== '.vcf') {
    return {
      ok: false,
      erreurFichier: 'Format non pris en charge (.vcf attendu)',
      valides: [],
      erreurs: [],
      totalCartes: 0
    };
  }

  let contenu;
  try {
    contenu = fs.readFileSync(cheminFichier, 'utf8');
  } catch (err) {
    return {
      ok: false,
      erreurFichier: `Fichier introuvable ou illisible : ${cheminFichier} (${err.code || err.message})`,
      valides: [],
      erreurs: [],
      totalCartes: 0
    };
  }

  if (contenu.trim() === '') {
    return {
      ok: false,
      erreurFichier: `Le fichier « ${cheminFichier} » est vide.`,
      valides: [],
      erreurs: [],
      totalCartes: 0
    };
  }

  const resultat = verifierVcard(contenu, options);
  return {
    ok: true,
    ...resultat
  };
}

module.exports = {
  DOMAINES,
  TYPES_TEL_VALIDES,
  desechapperTexteVcard,
  decoderParametreRFC6868,
  validerDateJJMMAA,
  verifierEmail,
  verifierTelephone,
  extraireRemarquesNote,
  verifierVcard,
  verifierFichierVcard
};
