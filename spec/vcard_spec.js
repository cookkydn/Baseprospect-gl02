'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { Readable, Writable } = require('stream');

const {
  echapperTexteVcard,
  encoderParametreRFC6868,
  genererVcard,
  filtrerParDomaines,
  exporterVcard
} = require('../exportVcard');

const {
  desechapperTexteVcard,
  decoderParametreRFC6868,
  validerDateJJMMAA,
  verifierVcard,
  verifierFichierVcard
} = require('../verifVcard');

const {
  estMemeProspect,
  fusionnerContacts,
  importerVcard
} = require('../importVcard');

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
  it('échappe correctement les caractères spéciaux vCard 4.0 (RFC 6350) et RFC 6868', () => {
    expect(echapperTexteVcard('OK, transfert; suite\\fin')).toBe('OK\\, transfert\\; suite\\\\fin');
    expect(desechapperTexteVcard('OK\\, transfert\\; suite\\\\fin')).toBe('OK, transfert; suite\\fin');
    expect(encoderParametreRFC6868('test "quote" ^\nfin')).toBe("test ^'quote^' ^^^nfin");
    expect(decoderParametreRFC6868("test ^'quote^' ^^^nfin")).toBe('test "quote" ^\nfin');
  });

  it('génère des fiches vCard 4.0 conformes avec CATEGORIES, TEL et échappement de NOTE', () => {
    const vcf = genererVcard([prospectsExemple[1], prospectsExemple[2]]);
    expect(vcf).toContain('BEGIN:VCARD\r\nVERSION:4.0\r\n');
    expect(vcf).toContain('FN:Dan Smith\r\n');
    expect(vcf).toContain('N:Smith;Dan;;;\r\n');
    expect(vcf).toContain('ORG:Sodexim\r\n');
    expect(vcf).toContain('TITLE:Conseiller clientèle\r\n');
    expect(vcf).toContain('EMAIL;PREF=1:smithd@centre.fr\r\n');
    expect(vcf).toContain('TEL;TYPE=cell:0612001133\r\n');
    expect(vcf).toContain('TEL;TYPE=voice:0325487612\r\n');
    expect(vcf).toContain('CATEGORIES:Boissons et fontaine à eau\r\n');
    expect(vcf).toContain('NOTE:12/04/23 - OK\\, transfert service contrat\\; 20/05/23 - Contrat\r\n');
    expect(vcf).toContain('END:VCARD\r\n');
  });

  it('filtre par un ou plusieurs domaines sans modifier le tableau initial', () => {
    const copie = prospectsExemple.slice();
    const res = filtrerParDomaines(prospectsExemple, ['Permanence Téléphonique']);
    expect(res.length).toBe(1);
    expect(res[0].nom).toBe('Balin');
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
  it('valide les dates JJ/MM/AA (calendrier, bissextiles et interdiction du futur)', () => {
    expect(validerDateJJMMAA('12/10/25', DATE_REF).valide).toBeTrue();
    expect(validerDateJJMMAA('29/02/24', DATE_REF).valide).toBeTrue(); // 2024 bissextile
    expect(validerDateJJMMAA('29/02/25', DATE_REF).valide).toBeFalse(); // 2025 non bissextile
    expect(validerDateJJMMAA('31/04/25', DATE_REF).valide).toBeFalse();
    expect(validerDateJJMMAA('31/12/35', DATE_REF).valide).toBeFalse(); // futur
    expect(validerDateJJMMAA('2025-10-12', DATE_REF).valide).toBeFalse();
  });

  it('réussit un aller-retour complet genererVcard -> verifierVcard', () => {
    const vcf = genererVcard(prospectsExemple);
    const { valides, erreurs } = verifierVcard(vcf, { dateReference: DATE_REF });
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
      'BEGIN:VCARD',                              // 1
      'VERSION:4.0',                              // 2
      'FN:Leo Dubois',                            // 3
      'N:Dubois;Leo;;;',                          // 4
      'ORG:Entreprise Exemple',                   // 5
      'TITLE:Commercial',                         // 6
      'EMAIL:leo@exemple.fr',                     // 7
      'TEL;VALUE=text:0102030407',                // 8
      'CATEGORIES:Cession et transmission entreprise', // 9
      'NOTE:31/12/35 : Rappel prévu.',            // 10 -> date future
      'END:VCARD',                                // 11
      'BEGIN:VCARD',                              // 12
      'VERSION:4.0',                              // 13
      'FN:Sami Robert',                           // 14
      'N:Robert;Sami;;;',                         // 15
      'ORG:Entreprise Exemple',                   // 16
      'TITLE:Commercial',                         // 17
      'EMAIL:sami@exemple.fr',                    // 18
      'TEL;VALUE=text:0102030406',                // 19
      'CATEGORIES:Domaine inconnu',               // 20 -> domaine inconnu
      'END:VCARD',                                // 21
      'BEGIN:VCARD',                              // 22
      'VERSION:4.0',                              // 23
      'N:Martin;Lina;;;',                         // 24 (FN manquant)
      'ORG:Entreprise Exemple',                   // 25
      'TITLE:Commercial',                         // 26
      'EMAIL:lina@exemple.fr',                    // 27
      'TEL;VALUE=text:0102030405',                // 28
      'CATEGORIES:Boissons et fontaine à eau',    // 29
      'END:VCARD'                                 // 30 -> FN manquant signalé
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

  it('isole les contacts valides et rejette uniquement les contacts erronés', () => {
    const mixte =
      genererVcard([prospectsExemple[0]]) +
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
    expect(erreurs.some((e) => e.ligne === 3 && e.raison.includes('FN'))).toBeTrue();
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
  it('détecte les doublons par email, téléphone ou (nom + prénom + entreprise)', () => {
    const base = prospectsExemple[0];
    expect(estMemeProspect(base, { email: 'ALBERTIA@clearwater.fr' })).toBeTrue();
    expect(estMemeProspect(base, { telephones: ['09 98 09 98 77'] })).toBeTrue();
    expect(estMemeProspect(base, { nom: 'Alberti', prenom: 'Alexandre', entreprise: 'ClearWater' })).toBeTrue();
    expect(estMemeProspect(base, prospectsExemple[1])).toBeFalse();
  });

  it('fusionne les nouveaux contacts et ignore les doublons sans modifier la base originale', () => {
    const nouveau = {
      domaine: 'Transport',
      nom: 'Durand',
      prenom: 'Claire',
      entreprise: 'TransExpress',
      fonction: 'Directrice',
      email: 'claire@transexpress.fr',
      telephones: ['0611223344'],
      remarques: []
    };
    const copieOriginale = prospectsExemple.slice();
    const { nouvelleBase, importes, ignores } = fusionnerContacts(prospectsExemple, [
      nouveau,
      prospectsExemple[0] // doublon
    ]);

    expect(importes.length).toBe(1);
    expect(ignores.length).toBe(1);
    expect(nouvelleBase.length).toBe(prospectsExemple.length + 1);
    expect(prospectsExemple).toEqual(copieOriginale);
  });

  it('importe un fichier .vcf valide, rejette les doublons et affiche le bilan complet', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-import-'));
    const fichierVcf = path.join(tmpDir, 'carnet.vcf');
    const nouveau = {
      domaine: 'Transport',
      nom: 'Durand',
      prenom: 'Claire',
      entreprise: 'TransExpress',
      fonction: 'Directrice',
      email: 'claire@transexpress.fr',
      telephones: ['0611223344'],
      remarques: [{ date: '01/11/25', texte: 'Premier appel' }]
    };
    fs.writeFileSync(fichierVcf, genererVcard([nouveau, prospectsExemple[0]]), 'utf8');

    const { flux, lire } = creerFluxSortie();
    try {
      const nouvelleBase = await importerVcard(fichierVcf, prospectsExemple, {
        sortie: flux,
        dateReference: DATE_REF
      });
      expect(nouvelleBase).not.toBeNull();
      expect(nouvelleBase.length).toBe(prospectsExemple.length + 1);
      expect(lire()).toContain('1 contact(s) importé(s), 1 contact(s) ignoré(s)');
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
