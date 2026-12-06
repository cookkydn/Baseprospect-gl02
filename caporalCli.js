'use strict';

const cli = require('@caporal/core').default;
const prog = require('@caporal/core').program;

const { chargerBase, sauvegarderBase } = require('./baseProspectParser');
const { afficherAide } = require('./aide');
const { afficherParDomaine } = require('./afficher');
const { exporterVcard } = require('./exportVcard');
const { importerVcard } = require('./importVcard');
const { gererDoublons } = require('./doublons');
const { afficherChronologie } = require('./chrono');

const DOSSIER_BASE_DEFAUT = './donnees';

/**
 * Charge la base BaseProspect en affichant un message clair en cas d'erreur.
 */
function chargerBaseOuErreur(cheminBase) {
  try {
    return chargerBase(cheminBase);
  } catch (err) {
    console.error(`Erreur : ${err.message}`);
    process.exitCode = 1;
    return null;
  }
}

cli
  .version('1.0.0')
  .description('Outil en ligne de commande BaseProspect pour RegistreTPE')

  // EF08 — Aide en ligne
  .command('aide', "Affiche la liste des commandes ou le détail d'une commande")
  .argument('[commande]', 'Nom de la commande à détailler')
  .action(({ args }) => afficherAide(args.commande))

  // EF05 — Affichage des prospects par domaine d'activité
  .command('afficher', "Affiche la liste des prospects par domaines d'activités")
  .alias('a')
  .option('--base <chemin>', 'Dossier ou fichier BaseProspect', {
    validator: prog.STRING,
    default: DOSSIER_BASE_DEFAUT
  })
  .action(async ({ options }) => {
    const prospects = chargerBaseOuErreur(options.base);
    if (!prospects) return;
    await afficherParDomaine(prospects);
  })

  // EF01 — Export téléphonique filtré (BaseProspect -> vCard)
  .command('export', "Exporte les prospects d'un ou plusieurs domaines au format vCard (par défaut export.vcf)")
  .alias('e')
  .option('--sortie <fichier.vcf>', 'Le nom du fichier de sortie', {
    validator: prog.STRING,
    default: 'export.vcf'
  })
  .option('--base <chemin>', 'Dossier ou fichier BaseProspect', {
    validator: prog.STRING,
    default: DOSSIER_BASE_DEFAUT
  })
  .action(async ({ options }) => {
    const prospects = chargerBaseOuErreur(options.base);
    if (!prospects) return;
    const resultat = await exporterVcard(prospects, options.sortie || 'export.vcf');
    if (!resultat.succes && resultat.erreur) {
      process.exitCode = 1;
    }
  })

  // EF02 & EF04 — Import et validation d'un carnet de contacts vCard vers BaseProspect
  .command('import', 'Importe et valide le carnet de contact vCard dans BaseProspect')
  .alias('i')
  .argument('<fichier.vcf>', 'Le nom du fichier à importer', { validator: prog.STRING })
  .option('--base <chemin>', 'Dossier ou fichier BaseProspect', {
    validator: prog.STRING,
    default: DOSSIER_BASE_DEFAUT
  })
  .action(({ args, options }) => {
    const prospects = chargerBaseOuErreur(options.base);
    if (!prospects) return;
    const nouvelleBase = importerVcard(args.fichierVcf, prospects);
    if (!nouvelleBase) {
      process.exitCode = 1;
      return;
    }
    try {
      sauvegarderBase(options.base, nouvelleBase);
    } catch (err) {
      console.error(`Erreur lors de l'enregistrement de BaseProspect : ${err.message}`);
      process.exitCode = 1;
    }
  })

  // EF03 & EF07 — Détection et gestion des doublons (réservé au responsable)
  .command('doublons', "Détecte les fiches en double et permet de choisir celle à conserver, puis supprime l'autre")
  .alias('d')
  .option('--role <role>', "Rôle de l'utilisateur (commercial ou responsable)", {
    validator: prog.STRING,
    default: 'commercial'
  })
  .option('--base <chemin>', 'Dossier ou fichier BaseProspect', {
    validator: prog.STRING,
    default: DOSSIER_BASE_DEFAUT
  })
  .action(async ({ options }) => {
    if (String(options.role || '').toLowerCase() !== 'responsable') {
      console.error("Erreur : la commande 'doublons' est réservée au responsable (utilisez --role responsable).");
      process.exitCode = 1;
      return;
    }
    const prospects = chargerBaseOuErreur(options.base);
    if (!prospects) return;
    const nouvelleBase = await gererDoublons(prospects);
    if (nouvelleBase && nouvelleBase.length !== prospects.length) {
      try {
        sauvegarderBase(options.base, nouvelleBase);
      } catch (err) {
        console.error(`Erreur lors de l'enregistrement de BaseProspect : ${err.message}`);
        process.exitCode = 1;
      }
    }
  })

  // EF06 — Chronologie des échanges auprès d'un ou plusieurs prospects
  .command('chrono', "Affiche l'historique des échanges effectués, du plus récent au plus ancien")
  .alias('c')
  .option('--domaine <domaine>', "Filtrer par domaine d'activité", { validator: prog.STRING })
  .option('--nom <nom>', 'Filtrer par nom du prospect', { validator: prog.STRING })
  .option('--entreprise <entreprise>', 'Filtrer par entreprise', { validator: prog.STRING })
  .option('--base <chemin>', 'Dossier ou fichier BaseProspect', {
    validator: prog.STRING,
    default: DOSSIER_BASE_DEFAUT
  })
  .action(({ options }) => {
    const prospects = chargerBaseOuErreur(options.base);
    if (!prospects) return;
    const ok = afficherChronologie(prospects, {
      domaine: options.domaine,
      nom: options.nom,
      entreprise: options.entreprise
    });
    if (!ok) {
      process.exitCode = 1;
    }
  });

cli.run(process.argv.slice(2));
