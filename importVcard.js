'use strict';

const { verifierFichierVcard } = require('./verifVcard');

/**
 * Normalise un numéro de téléphone pour la comparaison de doublons.
 *
 * @param {string} tel
 * @returns {string}
 */
function normaliserTelephone(tel) {
  return String(tel || '').replace(/[\s.-]/g, '').trim();
}

/**
 * Détermine si deux prospects représentent la même personne (critères EF02 / EF03) :
 * - même adresse email (non vide, insensible à la casse)
 * - OU au moins un numéro de téléphone en commun
 * - OU même nom + prénom + entreprise (tous non vides, insensibles à la casse)
 *
 * @param {object} a
 * @param {object} b
 * @returns {boolean}
 */
function estMemeProspect(a, b) {
  if (!a || !b) return false;

  const emailA = (a.email || '').trim().toLowerCase();
  const emailB = (b.email || '').trim().toLowerCase();
  if (emailA && emailB && emailA === emailB) {
    return true;
  }

  const telsA = (Array.isArray(a.telephones) ? a.telephones : []).map(normaliserTelephone).filter(Boolean);
  const telsB = new Set((Array.isArray(b.telephones) ? b.telephones : []).map(normaliserTelephone).filter(Boolean));
  for (const t of telsA) {
    if (telsB.has(t)) return true;
  }

  const nomA = (a.nom || '').trim().toLowerCase();
  const nomB = (b.nom || '').trim().toLowerCase();
  const prenomA = (a.prenom || '').trim().toLowerCase();
  const prenomB = (b.prenom || '').trim().toLowerCase();
  const entA = (a.entreprise || '').trim().toLowerCase();
  const entB = (b.entreprise || '').trim().toLowerCase();

  if (nomA && prenomA && entA && nomA === nomB && prenomA === prenomB && entA === entB) {
    return true;
  }

  return false;
}

/**
 * Fusionne des contacts vCard valides dans la base existante en évitant de créer des doublons.
 * Ne modifie pas le tableau `prospectsExistants`.
 *
 * @param {object[]} prospectsExistants
 * @param {object[]} contactsValides
 * @returns {{ nouvelleBase: object[], importes: object[], ignores: Array<{contact: object, motif: string}> }}
 */
function fusionnerContacts(prospectsExistants, contactsValides) {
  const nouvelleBase = Array.isArray(prospectsExistants) ? prospectsExistants.slice() : [];
  const importes = [];
  const ignores = [];

  for (const contact of contactsValides) {
    const dejaPresent = nouvelleBase.some((existant) => estMemeProspect(existant, contact));
    if (dejaPresent) {
      ignores.push({
        contact,
        motif: `Doublon détecté pour « ${contact.prenom} ${contact.nom} » (déjà présent dans BaseProspect).`
      });
    } else {
      nouvelleBase.push(contact);
      importes.push(contact);
    }
  }

  return { nouvelleBase, importes, ignores };
}

/**
 * Commande EF02 (+ EF04) : Import d'un carnet de contacts vCard (.vcf) vers BaseProspect.
 * 1. Vérifie le fichier et chaque contact via verifierFichierVcard (EF04)
 * 2. Signale chaque erreur avec son numéro de ligne et sa raison
 * 3. Détecte les doublons et convertit les contacts valides en objets Prospect
 * 4. Affiche le bilan (contacts importés, contacts ignorés et motifs)
 *
 * @param {string} cheminFichier
 * @param {object[]} [prospectsExistants=[]]
 * @param {object} [options]
 * @param {import('stream').Writable} [options.sortie] Flux de sortie (défaut: process.stdout)
 * @param {Date} [options.dateReference] Date de référence pour valider les dates futures
 * @returns {Promise<object[]|null>} Nouvelle base de prospects, ou null si aucun import effectué
 */
async function importerVcard(cheminFichier, prospectsExistants = [], options = {}) {
  const sortie = options.sortie || process.stdout;
  const ecrire = (msg) => sortie.write(msg + '\n');

  const verif = verifierFichierVcard(cheminFichier, {
    dateReference: options.dateReference
  });

  if (!verif.ok) {
    ecrire(`Erreur : ${verif.erreurFichier}`);
    return null;
  }

  // Affichage détaillé des erreurs de format relevées par EF04
  const cartesRejetees = verif.totalCartes - verif.valides.length;
  if (verif.erreurs.length > 0) {
    ecrire(`Erreurs détectées dans « ${cheminFichier} » :`);
    for (const err of verif.erreurs) {
      const prefixeCarte = err.carte > 0 ? `Fiche #${err.carte}, ` : '';
      ecrire(`  - ${prefixeCarte}ligne ${err.ligne} : ${err.raison}`);
    }
  }

  if (verif.valides.length === 0) {
    ecrire('Erreur : aucun contact valide trouvé dans le fichier. Aucun import effectué.');
    ecrire(`Bilan : 0 contact importé, ${cartesRejetees} contact(s) ignoré(s).`);
    return null;
  }

  const { nouvelleBase, importes, ignores: doublonsIgnores } = fusionnerContacts(
    prospectsExistants,
    verif.valides
  );

  for (const doublon of doublonsIgnores) {
    ecrire(`  - Ignoré : ${doublon.motif}`);
  }

  const totalIgnores = cartesRejetees + doublonsIgnores.length;
  ecrire(
    `Récapitulatif validation : ${verif.valides.length} contact(s) valide(s), ${cartesRejetees} contact(s) rejeté(s) pour erreur de format.`
  );
  ecrire(
    `Bilan import : ${importes.length} contact(s) importé(s), ${totalIgnores} contact(s) ignoré(s).`
  );

  if (importes.length === 0) {
    return null;
  }

  return nouvelleBase;
}

module.exports = {
  normaliserTelephone,
  estMemeProspect,
  fusionnerContacts,
  importerVcard
};
