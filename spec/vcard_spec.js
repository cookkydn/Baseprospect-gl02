'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { Readable, Writable } = require('stream');

const { exporterVcard } = require('../exportVcard');
const { verifierVcard, verifierFichierVcard } = require('../verifVcard');
const { importerVcard } = require('../importVcard');

// Date fixe utilisée dans les tests pour que le contrôle "date dans le futur" reste déterministe
const DATE_REF = new Date(2026, 11, 2); // 02/12/2026

function creerFluxSortie() {
  let texte = '';
  const flux = new Writable({
    write(bloc, enc, fin) {
      texte += bloc.toString();
      fin();
    }
  });
  return { flux, lire: () => texte };
}

/**
 * Exécute exporterVcard dans un dossier temporaire et retourne le contenu .vcf produit.
 */
async function exporterEnMemoire(prospects, domaines) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-export-mem-'));
  const fichier = path.join(tmpDir, 'out.vcf');
  const { flux } = creerFluxSortie();
  try {
    const res = await exporterVcard(prospects, fichier, { domaines, sortie: flux });
    const contenu = fs.existsSync(fichier) ? fs.readFileSync(fichier, 'utf8') : '';
    return { res, contenu };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

const prospectsExemple = [
  {
    domaine: 'Boissons et fontaine à eau',
    nom: 'Alberti',
    prenom: 'Alexandre',
    entreprise: 'ClearWater',
    fonction: 'Commercial',
    email: 'albertia@clearwater.fr',
    telephones: ['0998099877'],
    remarques: [
      { date: '12/10/25', texte: "Relancer, souhaite intégrer l'annuaire." }
    ]
  },
  {
    domaine: 'Boissons et fontaine à eau',
    nom: 'Smith',
    prenom: 'Dan',
    entreprise: 'Sodexim',
    fonction: 'Conseiller clientèle',
    email: 'smithd@centre.fr',
    telephones: ['0612001133'],
    remarques: [
      { date: '12/04/23', texte: 'OK, transfert service contrat' },
      { date: '20/05/23', texte: 'Contrat' }
    ]
  },
  {
    domaine: 'Permanence Téléphonique',
    nom: 'Balin',
    prenom: 'Noemie',
    entreprise: 'infoTel',
    fonction: 'Manager',
    email: 'n.balin@infotel.fr',
    telephones: ['0325487612'],
    remarques: [
      { date: '12/09/24', texte: 'Prise de contact septembre 2024, non intéressé.' }
    ]
  }
];

describe('EF01 & ENF02 — Export vCard (exportVcard.js)', () => {
  it('génère des fiches vCard 4.0 conformes avec CATEGORIES, TEL et échappement de NOTE', async () => {
    const { res, contenu } = await exporterEnMemoire(
      [prospectsExemple[1], prospectsExemple[2]],
      ['Boissons et fontaine à eau', 'Permanence Téléphonique']
    );
    expect(res.succes).toBeTrue();
    expect(contenu).toContain('BEGIN:VCARD\r\nVERSION:4.0\r\n');
    expect(contenu).toContain('FN:Dan Smith\r\n');
    expect(contenu).toContain('N:Smith;Dan;;;\r\n');
    expect(contenu).toContain('ORG:Sodexim\r\n');
    expect(contenu).toContain('TITLE:Conseiller clientèle\r\n');
    expect(contenu).toContain('EMAIL;PREF=1:smithd@centre.fr\r\n');
    expect(contenu).toContain('TEL;TYPE=cell:0612001133\r\n');
    expect(contenu).toContain('TEL;TYPE=voice:0325487612\r\n');
    expect(contenu).toContain('CATEGORIES:Boissons et fontaine à eau\r\n');
    expect(contenu).toContain('NOTE:12/04/23 - OK\\, transfert service contrat\\; 20/05/23 - Contrat\r\n');
    expect(contenu).toContain('END:VCARD\r\n');
  });

  it('filtre par un domaine sans modifier le tableau initial', async () => {
    const copie = prospectsExemple.slice();
    const { res, contenu } = await exporterEnMemoire(prospectsExemple, ['Permanence Téléphonique']);
    expect(res.succes).toBeTrue();
    expect(res.nbProspects).toBe(1);
    expect(contenu).toContain('FN:Noemie Balin');
    expect(contenu).not.toContain('FN:Dan Smith');
    expect(prospectsExemple).toEqual(copie);
  });

  it('exporte de façon interactive un domaine choisi vers un fichier .vcf', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-export-'));
    const fichierSortie = path.join(tmpDir, 'contacts.vcf');
    const { flux, lire } = creerFluxSortie();

    try {
      // "Boissons et fontaine à eau" est le 11e domaine dans la liste officielle
      const res = await exporterVcard(prospectsExemple, fichierSortie, {
        entree: Readable.from(['11\n']),
        sortie: flux
      });
      expect(res.succes).toBeTrue();
      expect(res.nbProspects).toBe(2);
      expect(fs.existsSync(fichierSortie)).toBeTrue();

      const contenu = fs.readFileSync(fichierSortie, 'utf8');
      expect(contenu).toContain('FN:Alexandre Alberti');
      expect(contenu).toContain('FN:Dan Smith');
      expect(contenu).not.toContain('FN:Noemie Balin');
      expect(lire()).toContain('Export réussi : 2 prospect(s)');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('refuse un domaine inexistant sans produire de fichier', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-export-err-'));
    const fichierSortie = path.join(tmpDir, 'invalide.vcf');
    const { flux, lire } = creerFluxSortie();

    try {
      const res = await exporterVcard(prospectsExemple, fichierSortie, {
        entree: Readable.from(['Domaine Qui Existe Pas\n']),
        sortie: flux
      });
      expect(res.succes).toBeFalse();
      expect(fs.existsSync(fichierSortie)).toBeFalse();
      expect(lire()).toContain('domaine(s) inexistant(s)');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('affiche un avertissement si aucun prospect ne correspond au domaine sélectionné', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-export-vide-'));
    const fichierSortie = path.join(tmpDir, 'vide.vcf');
    const { flux, lire } = creerFluxSortie();

    try {
      const res = await exporterVcard(prospectsExemple, fichierSortie, {
        domaines: ['Comptabilité et gestion'],
        sortie: flux
      });
      expect(res.nbProspects).toBe(0);
      expect(fs.existsSync(fichierSortie)).toBeFalse();
      expect(lire()).toContain('Avertissement');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("gère proprement une erreur d'écriture sur un chemin impossible", async () => {
    const { flux, lire } = creerFluxSortie();
    const res = await exporterVcard(prospectsExemple, '/dossier_inexistant_xyz/sortie.vcf', {
      domaines: ['Permanence Téléphonique'],
      sortie: flux
    });
    expect(res.succes).toBeFalse();
    expect(lire()).toContain("impossible d'écrire");
  });
});

describe('EF04 — Vérification des fichiers vCard (verifVcard.js)', () => {
  function vcfAvecNote(note) {
    return [
      'BEGIN:VCARD',
      'VERSION:4.0',
      'FN:Alexandre Alberti',
      'N:Alberti;Alexandre;;;',
      'ORG:ClearWater',
      'TITLE:Commercial',
      'EMAIL:albertia@clearwater.fr',
      'TEL;TYPE=voice:0998099877',
      'CATEGORIES:Boissons et fontaine à eau',
      `NOTE:${note}`,
      'END:VCARD'
    ].join('\r\n');
  }

  it('valide les dates JJ/MM/AA (calendrier, bissextiles et interdiction du futur)', () => {
    expect(verifierVcard(vcfAvecNote('12/10/25 - Appel'), { dateReference: DATE_REF }).erreurs).toEqual([]);
    expect(verifierVcard(vcfAvecNote('29/02/24 - Année bissextile'), { dateReference: DATE_REF }).erreurs).toEqual([]);
    expect(verifierVcard(vcfAvecNote('29/02/25 - Non bissextile'), { dateReference: DATE_REF }).erreurs.length).toBe(1);
    expect(verifierVcard(vcfAvecNote('31/04/25 - Avril 31'), { dateReference: DATE_REF }).erreurs.length).toBe(1);
    expect(verifierVcard(vcfAvecNote('31/12/35 - Futur'), { dateReference: DATE_REF }).erreurs.length).toBe(1);
    expect(verifierVcard(vcfAvecNote('2025-10-12 - Format ISO'), { dateReference: DATE_REF }).erreurs.length).toBe(1);
  });

  it('réussit un aller-retour complet exporterVcard -> verifierVcard avec déséchappement', async () => {
    const { contenu } = await exporterEnMemoire(prospectsExemple, [
      'Boissons et fontaine à eau',
      'Permanence Téléphonique'
    ]);
    const { valides, erreurs } = verifierVcard(contenu, { dateReference: DATE_REF });
    expect(erreurs).toEqual([]);
    expect(valides.length).toBe(3);
    expect(valides[1].nom).toBe('Smith');
    expect(valides[1].prenom).toBe('Dan');
    expect(valides[1].domaine).toBe('Boissons et fontaine à eau');
    expect(valides[1].remarques.length).toBe(2);
    expect(valides[1].remarques[0].texte).toBe('OK, transfert service contrat');
  });

  it('valide les fiches vCard de type valide.vcf (TEL;VALUE=text sans NOTE)', () => {
    const vcfValide = [
      'BEGIN:VCARD',
      'VERSION:4.0',
      'FN:Lina Martin',
      'N:Martin;Lina;;;',
      'ORG:Entreprise Exemple',
      'TITLE:Commercial',
      'EMAIL:lina@exemple.fr',
      'TEL;VALUE=text:0102030405',
      'CATEGORIES:Boissons et fontaine à eau',
      'END:VCARD',
      'BEGIN:VCARD',
      'VERSION:4.0',
      'FN:Sami Robert',
      'N:Robert;Sami;;;',
      'ORG:Entreprise Exemple',
      'TITLE:Commercial',
      'EMAIL:sami@exemple.fr',
      'TEL;VALUE=text:0102030406',
      'CATEGORIES:Comptabilité et gestion',
      'END:VCARD'
    ].join('\r\n');

    const { valides, erreurs } = verifierVcard(vcfValide, { dateReference: DATE_REF });
    expect(erreurs).toEqual([]);
    expect(valides.length).toBe(2);
    expect(valides[0].nom).toBe('Martin');
    expect(valides[1].domaine).toBe('Comptabilité et gestion');
  });

  it("relève TOUTES les erreurs avec leur numéro de ligne sans s'arrêter à la première (cas erreurs.vcf)", () => {
    const vcfErreurs = [
      'BEGIN:VCARD',                                   // 1
      'VERSION:4.0',                                   // 2
      'FN:Leo Dubois',                                 // 3
      'N:Dubois;Leo;;;',                               // 4
      'ORG:Entreprise Exemple',                        // 5
      'TITLE:Commercial',                              // 6
      'EMAIL:leo@exemple.fr',                          // 7
      'TEL;VALUE=text:0102030407',                     // 8
      'CATEGORIES:Cession et transmission entreprise', // 9
      'NOTE:31/12/35 : Rappel prévu.',                 // 10 -> date future
      'END:VCARD',                                     // 11
      'BEGIN:VCARD',                                   // 12
      'VERSION:4.0',                                   // 13
      'FN:Sami Robert',                                // 14
      'N:Robert;Sami;;;',                              // 15
      'ORG:Entreprise Exemple',                        // 16
      'TITLE:Commercial',                              // 17
      'EMAIL:sami@exemple.fr',                         // 18
      'TEL;VALUE=text:0102030406',                     // 19
      'CATEGORIES:Domaine inconnu',                    // 20 -> domaine inconnu
      'END:VCARD',                                     // 21
      'BEGIN:VCARD',                                   // 22
      'VERSION:4.0',                                   // 23
      'N:Martin;Lina;;;',                              // 24 (FN manquant)
      'ORG:Entreprise Exemple',                        // 25
      'TITLE:Commercial',                              // 26
      'EMAIL:lina@exemple.fr',                         // 27
      'TEL;VALUE=text:0102030405',                     // 28
      'CATEGORIES:Boissons et fontaine à eau',         // 29
      'END:VCARD'                                      // 30 -> FN manquant signalé
    ].join('\r\n');

    const { valides, erreurs } = verifierVcard(vcfErreurs, { dateReference: DATE_REF });
    expect(valides.length).toBe(0);
    expect(erreurs.length).toBe(3);
    expect(erreurs[0].ligne).toBe(10);
    expect(erreurs[0].raison).toContain('futur');
    expect(erreurs[1].ligne).toBe(20);
    expect(erreurs[1].raison).toContain('Domaine inconnu');
    expect(erreurs[2].ligne).toBe(30);
    expect(erreurs[2].raison).toContain('FN');
  });

  it('isole les contacts valides et rejette uniquement les contacts erronés', async () => {
    const { contenu: vcfValide } = await exporterEnMemoire([prospectsExemple[0]], ['Boissons et fontaine à eau']);
    const mixte =
      vcfValide +
      'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Mauvais Contact\r\nCATEGORIES:Transport\r\nTEL:0601020304\r\nEND:VCARD\r\n';

    const { valides, erreurs } = verifierVcard(mixte, { dateReference: DATE_REF });
    expect(valides.length).toBe(1);
    expect(valides[0].nom).toBe('Alberti');
    expect(erreurs.length).toBe(1);
    expect(erreurs[0].raison).toContain('VERSION:4.0');
  });

  it('rejette un champ FN contenant des chiffres selon la grammaire ABNF Hadès', () => {
    const vcf = 'BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Contact 123\r\nCATEGORIES:Transport\r\nTEL:0601020304\r\nEND:VCARD\r\n';
    const { valides, erreurs } = verifierVcard(vcf, { dateReference: DATE_REF });
    expect(valides.length).toBe(0);
    expect(erreurs.length).toBe(1);
    expect(erreurs[0].ligne).toBe(3);
    expect(erreurs[0].raison).toContain('FN');
  });

  it("rejette une extension non .vcf avec le message exact d'EF04 et gère fichier introuvable / vide", () => {
    const resExt = verifierFichierVcard('contacts.txt');
    expect(resExt.ok).toBeFalse();
    expect(resExt.erreurFichier).toBe('Format non pris en charge (.vcf attendu)');

    const resAbsent = verifierFichierVcard('/chemin/inexistant/test.vcf');
    expect(resAbsent.ok).toBeFalse();
    expect(resAbsent.erreurFichier).toContain('introuvable');

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-verif-vide-'));
    const fichierVide = path.join(tmpDir, 'vide.vcf');
    fs.writeFileSync(fichierVide, '   \n', 'utf8');
    try {
      const resVide = verifierFichierVcard(fichierVide);
      expect(resVide.ok).toBeFalse();
      expect(resVide.erreurFichier).toContain('vide');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('EF02 — Import vCard vers BaseProspect (importVcard.js)', () => {
  it('détecte les doublons (email, téléphone ou nom+prénom+entreprise) sans modifier la base originale', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-import-doublons-'));
    const fichierVcf = path.join(tmpDir, 'doublons.vcf');
    const vcf = [
      // Nouveau contact
      'BEGIN:VCARD',
      'VERSION:4.0',
      'FN:Claire Durand',
      'N:Durand;Claire;;;',
      'ORG:TransExpress',
      'TITLE:Directrice',
      'EMAIL:claire@transexpress.fr',
      'TEL;TYPE=cell:0611223344',
      'CATEGORIES:Transport',
      'NOTE:01/11/25 - Premier appel',
      'END:VCARD',
      // Doublon par email (casse différente)
      'BEGIN:VCARD',
      'VERSION:4.0',
      'FN:Autre Nom',
      'N:Nom;Autre;;;',
      'ORG:AutreEnt',
      'EMAIL:ALBERTIA@clearwater.fr',
      'TEL;TYPE=cell:0699887766',
      'CATEGORIES:Transport',
      'END:VCARD',
      // Doublon par téléphone
      'BEGIN:VCARD',
      'VERSION:4.0',
      'FN:Jean Test',
      'N:Test;Jean;;;',
      'ORG:AutreEnt',
      'EMAIL:jean@autre.fr',
      'TEL;TYPE=cell:0612001133',
      'CATEGORIES:Transport',
      'END:VCARD',
      // Doublon par nom + prénom + entreprise
      'BEGIN:VCARD',
      'VERSION:4.0',
      'FN:Noemie Balin',
      'N:Balin;Noemie;;;',
      'ORG:infoTel',
      'EMAIL:nouveau@infotel.fr',
      'TEL;TYPE=cell:0655443322',
      'CATEGORIES:Permanence Téléphonique',
      'END:VCARD'
    ].join('\r\n');
    fs.writeFileSync(fichierVcf, vcf, 'utf8');

    const copieOriginale = prospectsExemple.slice();
    const { flux, lire } = creerFluxSortie();

    try {
      const nouvelleBase = await importerVcard(fichierVcf, prospectsExemple, {
        sortie: flux,
        dateReference: DATE_REF
      });
      expect(nouvelleBase).not.toBeNull();
      expect(nouvelleBase.length).toBe(prospectsExemple.length + 1);
      expect(prospectsExemple).toEqual(copieOriginale);
      expect(lire()).toContain('1 contact(s) importé(s), 3 contact(s) ignoré(s)');
      expect(lire()).toContain('Doublon détecté');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("n'effectue aucun import (null) si tous les contacts du fichier sont invalides", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-import-ko-'));
    const fichierVcf = path.join(tmpDir, 'casse.vcf');
    fs.writeFileSync(
      fichierVcf,
      'BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Test\r\nCATEGORIES:Inconnu\r\nTEL:0601020304\r\nEND:VCARD\r\n',
      'utf8'
    );

    const { flux, lire } = creerFluxSortie();
    try {
      const resultat = await importerVcard(fichierVcf, prospectsExemple, {
        sortie: flux,
        dateReference: DATE_REF
      });
      expect(resultat).toBeNull();
      expect(lire()).toContain('aucun contact valide');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
