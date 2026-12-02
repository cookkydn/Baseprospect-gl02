// afficher.js - EF05 : affichage des prospects par domaine d'activité

const readline = require('readline');

let DOMAINES;
try {
    ({ DOMAINES } = require('./Prospect'));
} catch (_err) {
    DOMAINES = [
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
}

function normaliser(valeur) {
    return typeof valeur === 'string' ? valeur.trim().toLowerCase() : '';
}

function filtrerParDomaine(prospects, domaine) {
    if (!Array.isArray(prospects) || !domaine) {
        return [];
    }
    const cible = normaliser(domaine);
    return prospects.filter((p) => p && normaliser(p.domaine) === cible);
}

// Formate la fiche complète d'un prospect
function formaterFicheDetaillee(prospect) {
    if (!prospect) {
        return 'Fiche prospect introuvable.';
    }

    const telephones =
        Array.isArray(prospect.telephones) && prospect.telephones.filter(Boolean).length > 0
            ? prospect.telephones.filter(Boolean).join(' / ')
            : 'Aucun';

    const lignesRemarques =
        Array.isArray(prospect.remarques) && prospect.remarques.length > 0
            ? prospect.remarques
                  .map((r) => `  - ${r.date || 'Date inconnue'} : ${r.texte || ''}`)
                  .join('\n')
            : '  Aucune';

    return [
        '==============================================',
        `FICHE PROSPECT — ${prospect.prenom || ''} ${prospect.nom || ''}`.trim(),
        '==============================================',
        `Domaine    : ${prospect.domaine || 'Non renseigné'}`,
        `Nom        : ${prospect.nom || 'Non renseigné'}`,
        `Prénom     : ${prospect.prenom || 'Non renseigné'}`,
        `Entreprise : ${prospect.entreprise || 'Non renseignée'}`,
        `Fonction   : ${prospect.fonction || 'Non renseignée'}`,
        `Email      : ${prospect.email || 'Aucun'}`,
        `Téléphones : ${telephones}`,
        'Remarques  :',
        lignesRemarques,
        '=============================================='
    ].join('\n');
}

// Lecteur readline compatible terminal et flux de test
function creerLecteur(input, output) {
    const rl = readline.createInterface({ input, output });
    const fileLignes = [];
    const enAttente = [];
    let ferme = false;

    rl.on('line', (ligne) => {
        if (enAttente.length > 0) {
            const resolve = enAttente.shift();
            resolve(ligne);
        } else {
            fileLignes.push(ligne);
        }
    });

    rl.on('close', () => {
        ferme = true;
        while (enAttente.length > 0) {
            const resolve = enAttente.shift();
            resolve(null);
        }
    });

    function demander(question) {
        output.write(question);
        if (fileLignes.length > 0) {
            return Promise.resolve(fileLignes.shift());
        }
        if (ferme) {
            return Promise.resolve(null);
        }
        return new Promise((resolve) => {
            enAttente.push(resolve);
        });
    }

    function fermer() {
        rl.close();
    }

    return { demander, fermer };
}

// Menu interactif : choix du domaine -> liste des prospects -> fiche détaillée
async function afficherParDomaine(prospects, options = {}) {
    const base = Array.isArray(prospects) ? prospects : [];

    const lecteur = creerLecteur(
        options.input || process.stdin,
        options.output || process.stdout
    );

    try {
        while (true) {
            console.log("\n=== Domaines d'activité RegistreTPE ===");
            DOMAINES.forEach((domaine, index) => {
                const nb = filtrerParDomaine(base, domaine).length;
                console.log(`  [${index + 1}] ${domaine} (${nb} contact${nb > 1 ? 's' : ''})`);
            });
            console.log('  [0] Quitter');

            const bruteDomaine = await lecteur.demander(
                `\nChoisissez un domaine (1-${DOMAINES.length}, ou '0'/'q' pour quitter) : `
            );

            if (bruteDomaine === null) {
                break;
            }

            const saisieDomaine = bruteDomaine.trim().toLowerCase();
            if (saisieDomaine === '0' || saisieDomaine === 'q' || saisieDomaine === 'quitter') {
                console.log('Fin de la consultation.');
                break;
            }

            const idxDomaine = Number(saisieDomaine);
            if (!Number.isInteger(idxDomaine) || idxDomaine < 1 || idxDomaine > DOMAINES.length) {
                console.log(
                    `Erreur : domaine invalide ("${saisieDomaine}"). Veuillez choisir un numéro entre 1 et ${DOMAINES.length}.`
                );
                continue;
            }

            const domaineChoisi = DOMAINES[idxDomaine - 1];
            const prospectsDomaine = filtrerParDomaine(base, domaineChoisi);

            if (prospectsDomaine.length === 0) {
                console.log(`\nAucun contact présent dans le domaine "${domaineChoisi}".`);
                continue;
            }

            let quitterProgramme = false;
            while (true) {
                console.log(`\n--- Prospects du domaine : ${domaineChoisi} ---`);
                prospectsDomaine.forEach((p, index) => {
                    console.log(
                        `  [${index + 1}] ${p.nom || ''} ${p.prenom || ''} — ${p.entreprise || 'Entreprise inconnue'}`
                    );
                });
                console.log('  [0] Retour à la liste des domaines');

                const bruteProspect = await lecteur.demander(
                    `\nChoisissez un prospect (1-${prospectsDomaine.length}, '0'/'r' retour, 'q' quitter) : `
                );

                if (bruteProspect === null) {
                    quitterProgramme = true;
                    break;
                }

                const saisieProspect = bruteProspect.trim().toLowerCase();
                if (saisieProspect === 'q' || saisieProspect === 'quitter') {
                    quitterProgramme = true;
                    break;
                }
                if (saisieProspect === '0' || saisieProspect === 'r' || saisieProspect === 'retour') {
                    break;
                }

                const idxProspect = Number(saisieProspect);
                if (
                    !Number.isInteger(idxProspect) ||
                    idxProspect < 1 ||
                    idxProspect > prospectsDomaine.length
                ) {
                    console.log(
                        `Erreur : choix invalide ("${saisieProspect}"). Veuillez entrer un numéro entre 1 et ${prospectsDomaine.length}.`
                    );
                    continue;
                }

                console.log('\n' + formaterFicheDetaillee(prospectsDomaine[idxProspect - 1]));

                const suite = await lecteur.demander(
                    "\nAppuyez sur Entrée pour revenir à la liste (ou 'q' pour quitter) : "
                );
                if (suite === null || suite.trim().toLowerCase() === 'q') {
                    quitterProgramme = true;
                    break;
                }
            }

            if (quitterProgramme) {
                console.log('Fin de la consultation.');
                break;
            }
        }
    } finally {
        lecteur.fermer();
    }
}

module.exports = {
    filtrerParDomaine,
    formaterFicheDetaillee,
    afficherParDomaine
};
