// doublons.js - EF03 : détection et gestion des doublons

const readline = require('readline');

function normaliser(valeur) {
    return typeof valeur === 'string' ? valeur.trim().toLowerCase() : '';
}

function normaliserTel(tel) {
    return typeof tel === 'string' ? tel.replace(/[\s.-]/g, '').trim() : '';
}

// Vérifie si deux prospects sont doublons (même email, même tel, ou même nom+prénom+entreprise)
function sontDoublons(p1, p2) {
    if (!p1 || !p2) {
        return false;
    }

    const email1 = normaliser(p1.email);
    const email2 = normaliser(p2.email);
    if (email1 && email2 && email1 === email2) {
        return true;
    }

    const tels1 = Array.isArray(p1.telephones)
        ? p1.telephones.map(normaliserTel).filter(Boolean)
        : [];
    const tels2 = Array.isArray(p2.telephones)
        ? p2.telephones.map(normaliserTel).filter(Boolean)
        : [];

    for (const tel of tels1) {
        if (tels2.includes(tel)) {
            return true;
        }
    }

    const nom1 = normaliser(p1.nom);
    const nom2 = normaliser(p2.nom);
    const prenom1 = normaliser(p1.prenom);
    const prenom2 = normaliser(p2.prenom);
    const ent1 = normaliser(p1.entreprise);
    const ent2 = normaliser(p2.entreprise);

    if (nom1 && prenom1 && ent1 && nom1 === nom2 && prenom1 === prenom2 && ent1 === ent2) {
        return true;
    }

    return false;
}

// Regroupe les indices des doublons liés entre eux (ex: triplons dans un seul groupe)
function detecterGroupesIndices(prospects) {
    if (!Array.isArray(prospects) || prospects.length < 2) {
        return [];
    }

    const visites = new Array(prospects.length).fill(false);
    const groupes = [];

    for (let i = 0; i < prospects.length; i++) {
        if (visites[i]) {
            continue;
        }

        const file = [i];
        const composante = [];
        visites[i] = true;

        while (file.length > 0) {
            const courant = file.shift();
            composante.push(courant);

            for (let j = 0; j < prospects.length; j++) {
                if (!visites[j] && sontDoublons(prospects[courant], prospects[j])) {
                    visites[j] = true;
                    file.push(j);
                }
            }
        }

        if (composante.length >= 2) {
            composante.sort((a, b) => a - b);
            groupes.push(composante);
        }
    }

    return groupes;
}

// Retourne la liste des groupes de doublons détectés (tous domaines confondus)
function detecterDoublons(prospects) {
    const groupesIndices = detecterGroupesIndices(prospects);
    return groupesIndices.map((indices) => indices.map((idx) => prospects[idx]));
}

function formaterFicheDoublon(prospect, numero) {
    const tels =
        Array.isArray(prospect.telephones) && prospect.telephones.length > 0
            ? prospect.telephones.join(', ')
            : 'Aucun';

    const remarques =
        Array.isArray(prospect.remarques) && prospect.remarques.length > 0
            ? prospect.remarques.map((r) => `${r.date || '?'} - ${r.texte || ''}`).join(' | ')
            : 'Aucune';

    return [
        `  [${numero}] ${prospect.prenom || ''} ${prospect.nom || ''} (${prospect.entreprise || 'Entreprise inconnue'})`,
        `      Domaine    : ${prospect.domaine || 'Non renseigné'}`,
        `      Fonction   : ${prospect.fonction || 'Non renseignée'}`,
        `      Email      : ${prospect.email || 'Aucun'}`,
        `      Téléphones : ${tels}`,
        `      Remarques  : ${remarques}`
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

// Gestion interactive des doublons avec le responsable
async function gererDoublons(prospects, options = {}) {
    if (!Array.isArray(prospects) || prospects.length === 0) {
        console.log('Avertissement : la base de données BaseProspect est vide.');
        return [];
    }

    const groupesIndices = detecterGroupesIndices(prospects);

    if (groupesIndices.length === 0) {
        console.log('Aucun doublon détecté dans BaseProspect.');
        return [...prospects];
    }

    console.log(`\n${groupesIndices.length} groupe(s) de doublons détecté(s).\n`);

    const lecteur = creerLecteur(
        options.input || process.stdin,
        options.output || process.stdout
    );

    const indicesASupprimer = new Set();
    let doublonsResolus = 0;
    let annule = false;

    try {
        for (let g = 0; g < groupesIndices.length; g++) {
            const groupe = groupesIndices[g];
            console.log(`--- Groupe de doublons ${g + 1}/${groupesIndices.length} (${groupe.length} fiches) ---`);

            groupe.forEach((idxProspect, pos) => {
                console.log(formaterFicheDoublon(prospects[idxProspect], pos + 1));
            });

            while (true) {
                const brute = await lecteur.demander(
                    `\nQuelle fiche conserver ? (1-${groupe.length}, 'p' pour passer, 'a' pour annuler) : `
                );

                if (brute === null) {
                    annule = true;
                    break;
                }

                const saisie = brute.trim().toLowerCase();

                if (saisie === 'a' || saisie === 'annuler') {
                    annule = true;
                    break;
                }

                if (saisie === 'p' || saisie === 'passer') {
                    console.log('→ Groupe passé (aucune fiche supprimée).\n');
                    break;
                }

                const choix = Number(saisie);
                if (Number.isInteger(choix) && choix >= 1 && choix <= groupe.length) {
                    const idxConserve = groupe[choix - 1];
                    for (const idx of groupe) {
                        if (idx !== idxConserve) {
                            indicesASupprimer.add(idx);
                        }
                    }
                    doublonsResolus++;
                    console.log(`→ Fiche [${choix}] conservée, ${groupe.length - 1} fiche(s) marquée(s) pour suppression.\n`);
                    break;
                }

                console.log(
                    `Réponse invalide ("${saisie}"). Veuillez entrer un numéro entre 1 et ${groupe.length}, 'p' pour passer ou 'a' pour annuler.`
                );
            }

            if (annule) {
                console.log("\nTraitement des doublons annulé. Aucune modification n'a été appliquée.");
                return [...prospects];
            }
        }
    } finally {
        lecteur.fermer();
    }

    const baseNettoyee = prospects.filter((_prospect, idx) => !indicesASupprimer.has(idx));
    console.log(
        `Bilan : ${doublonsResolus} groupe(s) de doublons résolu(s), ${indicesASupprimer.size} fiche(s) supprimée(s).`
    );

    return baseNettoyee;
}

module.exports = {
    sontDoublons,
    detecterDoublons,
    formaterFicheDoublon,
    gererDoublons
};
