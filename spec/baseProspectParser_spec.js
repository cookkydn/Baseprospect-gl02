'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const {
  parserBaseProspect,
  formaterBaseProspect,
  chargerBase,
  sauvegarderBase
} = require('../baseProspectParser');

describe('BaseProspect Parser (baseProspectParser.js)', () => {
  it('lit un fichier .bp contenant plusieurs prospects, remarques multiples et champs vides', () => {
    const texte = [
      '### Domaine : Boissons et fontaine à eau',
      'Nom : Alberti',
      'Prénom : Alexandre',
      'Entreprise : ClearWater',
      'Fonction : Commercial',
      'Email : albertia@clearwater.fr',
      'Téléphone1 : 0998099877',
      "Remarque : 12/10/25 : Relancer, souhaite intégrer l'annuaire.",
      'Nom : Smith',
      'Prénom : Dan',
      'Entreprise : Sodexim',
      'Fonction : Conseiller clientèle',
      'Email : smithd@centre.fr',
      'Téléphone1 : 0612001133',
      'Téléphone2 : ',
      'Remarque : 12/04/23 - OK, transfert service contrat; 20/05/23 - Contrat',
      'Nom : Snok',
      'Prénom : Jim',
      'Entreprise : Sodexim',
      'Fonction : Conseiller clientèle',
      'Email : jsnok@centre.fr',
      'Téléphone1 : 06127269911',
      'Remarque :',
      'END'
    ].join('\r\n');

    const prospects = parserBaseProspect(texte);
    expect(prospects.length).toBe(3);

    expect(prospects[0].domaine).toBe('Boissons et fontaine à eau');
    expect(prospects[0].nom).toBe('Alberti');
    expect(prospects[0].remarques).toEqual([
      { date: '12/10/25', texte: "Relancer, souhaite intégrer l'annuaire." }
    ]);

    expect(prospects[1].telephones).toEqual(['0612001133']);
    expect(prospects[1].remarques.length).toBe(2);
    expect(prospects[1].remarques[1]).toEqual({ date: '20/05/23', texte: 'Contrat' });

    expect(prospects[2].telephones).toEqual(['06127269911']);
    expect(prospects[2].remarques).toEqual([]);
  });

  it('accepte un domaine vide (0 prospect entre en-tête et END)', () => {
    const texte = '### Domaine : Comptabilité et gestion\r\nEND';
    expect(parserBaseProspect(texte)).toEqual([]);
  });

  it('charge sans erreur les 6 dossiers de référence dans ./donnees', () => {
    const prospects = chargerBase(path.join(__dirname, '..', 'donnees'));
    expect(prospects.length).toBe(11);

    const noms = prospects.map((p) => p.nom);
    expect(noms).toContain('Alberti');
    expect(noms).toContain('Smith');
    expect(noms).toContain('Snok');
    expect(noms).toContain('Balin');
    expect(noms).toContain('Duchemin');
    expect(noms).toContain('Dalin');
    expect(noms).toContain('Parc');
  });

  it('effectue un aller-retour formaterBaseProspect -> parserBaseProspect sans perte', () => {
    const originaux = [
      {
        domaine: 'Transport',
        nom: 'Durand',
        prenom: 'Claire',
        entreprise: 'TransExpress',
        fonction: 'Directrice',
        email: 'claire@transexpress.fr',
        telephones: ['0611223344', '0144556677'],
        remarques: [
          { date: '01/11/25', texte: 'Premier appel' },
          { date: '15/11/25', texte: 'Devis envoyé' }
        ]
      }
    ];

    const texte = formaterBaseProspect(originaux);
    expect(texte).toContain('### Domaine : Transport');
    expect(texte).toContain('Téléphone2 : 0144556677');
    expect(texte.endsWith('END')).toBeTrue();

    const relus = parserBaseProspect(texte);
    expect(relus).toEqual(originaux);
  });

  it('sauvegarde par domaine dans un dossier temporaire et recharge exactement les mêmes prospects', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-save-'));
    try {
      const baseInitiale = chargerBase(path.join(__dirname, '..', 'donnees'));
      const avecAjout = [
        ...baseInitiale,
        {
          domaine: 'Transport',
          nom: 'Durand',
          prenom: 'Claire',
          entreprise: 'TransExpress',
          fonction: 'Directrice',
          email: 'claire@transexpress.fr',
          telephones: ['0611223344'],
          remarques: [{ date: '01/11/25', texte: 'Premier appel' }]
        }
      ];

      sauvegarderBase(tmpDir, avecAjout);
      const rechargee = chargerBase(tmpDir);
      expect(rechargee.length).toBe(avecAjout.length);
      expect(rechargee.some((p) => p.nom === 'Durand' && p.domaine === 'Transport')).toBeTrue();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('lève une erreur claire si le chemin BaseProspect est introuvable', () => {
    expect(() => chargerBase('/dossier/qui/nexiste/pas')).toThrowError(/introuvable/);
  });
});
