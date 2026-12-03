'use strict';

const { Readable, Writable } = require('stream');
const { formaterDetailCommande, afficherAide } = require('../aide');

async function simuler(nom, saisie = '') {
  let texte = '';
  const sortie = new Writable({
    write(bloc, encodage, fin) { texte += bloc.toString(); fin(); }
  });
  await afficherAide(nom, Readable.from([saisie]), sortie);
  return texte;
}

describe('Aide BaseProspect', () => {
  for (const nom of ['export', 'import', 'doublons', 'afficher', 'chrono', 'aide']) {
    it('décrit la commande ' + nom, async () => {
      const texte = await simuler(nom);
      expect(texte).toContain('Utilisation : node caporalCli.js ' + nom);
      expect(texte).toContain('Exemple : node caporalCli.js ' + nom);
    });
  }
  it('signale une commande inconnue', () => {
    expect(() => formaterDetailCommande('supprimer')).toThrowError(/Commande inconnue/);
  });
  it('permet de consulter deux fiches et de revenir au menu', async () => {
    const texte = await simuler(undefined, '1\n\nchrono\nq\n');
    expect(texte.split('Aide BaseProspect').length - 1).toBe(2);
    expect(texte).toContain('--sortie');
    expect(texte).toContain('--entreprise');
  });
  it('permet de corriger un choix invalide', async () => {
    const texte = await simuler(undefined, '9\n3\nq\n');
    expect(texte).toContain('Choix inconnu');
    expect(texte).toContain('--role responsable');
  });
  it('quitte sans ouvrir de fiche', async () => {
    expect(await simuler(undefined, 'q\n')).not.toContain('Utilisation :');
  });
});
