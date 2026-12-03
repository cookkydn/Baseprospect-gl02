'use strict';

const readline = require('readline');

const commandes = new Map([
  ['export', ['export [--sortie fichier.vcf]', 'Choisissez un ou plusieurs domaines. Les contacts sélectionnés sont écrits au format vCard 4.0. Le fichier par défaut est export.vcf.', 'export --sortie contacts.vcf']],
  ['import', ['import <fichier.vcf>', 'Ajoute les contacts valides à la base et indique combien ont été importés ou ignorés, avec le motif des rejets.', 'import donnees/exemples_vcard/valide.vcf']],
  ['doublons', ['doublons --role responsable', 'Réservé au responsable. Examinez les doublons de tous les domaines, puis choisissez la fiche à conserver, passez le groupe ou annulez.', 'doublons --role responsable']],
  ['afficher', ['afficher', 'Choisissez un domaine, puis un prospect pour consulter sa fiche complète.', 'afficher']],
  ['chrono', ['chrono [--domaine "..."] [--nom "..."] [--entreprise "..."]', 'Affiche les remarques de la plus récente à la plus ancienne. Sans filtre, toute la base est consultée.', 'chrono --nom Alberti --entreprise ClearWater']],
  ['aide', ['aide [commande]', 'Sans argument, parcourez le menu. Avec un nom de commande, consultez directement sa fiche.', 'aide export']]
]);

function formaterDetailCommande(nom) {
  if (!commandes.has(nom)) {
    throw new Error('Commande inconnue « ' + nom + ' ». Commandes disponibles : ' + [...commandes.keys()].join(', '));
  }
  const [syntaxe, description, exemple] = commandes.get(nom);
  return ['Utilisation : node caporalCli.js ' + syntaxe, description, 'Exemple : node caporalCli.js ' + exemple].join('\n');
}

async function afficherAide(nom, entree = process.stdin, sortie = process.stdout) {
  const ecrire = texte => sortie.write(texte + '\n');
  if (nom != null) {
    ecrire(formaterDetailCommande(nom));
    return;
  }

  const noms = [...commandes.keys()];
  const menu = ['Aide BaseProspect', ...noms.map((n, i) => (i + 1) + '. ' + n), 'Choisissez un numéro ou un nom (q pour quitter).'].join('\n');
  const lignes = readline.createInterface({input: entree, output: sortie});
  let dansUneFiche = false;
  try {
    ecrire(menu);
    for await (const ligne of lignes) {
      const choix = ligne.trim().toLowerCase();
      if (['q', 'quitter', '0'].includes(choix)) break;
      if (dansUneFiche) {
        if (['', 'r', 'retour'].includes(choix)) {
          dansUneFiche = false;
          ecrire(menu);
        } else {
          ecrire('Entrée pour revenir à la liste, q pour quitter.');
        }
      } else {
        const commande = /^[1-6]$/.test(choix) ? noms[Number(choix) - 1] : choix;
        if (commandes.has(commande)) {
          ecrire(formaterDetailCommande(commande));
          ecrire('Entrée pour revenir à la liste, q pour quitter.');
          dansUneFiche = true;
        } else {
          ecrire('Choix inconnu. Saisissez un numéro de 1 à 6, un nom ou q.');
        }
      }
    }
  } finally {
    lignes.close();
  }
}

module.exports = {formaterDetailCommande, afficherAide};
