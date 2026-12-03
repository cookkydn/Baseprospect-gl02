// chrono.js - EF06 : chronologie des remarques d'un ou plusieurs prospects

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

function estDomaineValide(domaine) {
    const cible = normaliser(domaine);
    return DOMAINES.some((d) => normaliser(d) === cible);
}

// Convertit une date JJ/MM/AA en objet Date (null si invalide)
function parserDateJJMMAA(dateStr) {
    if (typeof dateStr !== 'string') {
        return null;
    }

    const match = dateStr.trim().match(/^(\d{2})\/(\d{2})\/(\d{2})$/);
    if (!match) {
        return null;
    }

    const jour = parseInt(match[1], 10);
    const mois = parseInt(match[2], 10);
    const annee = 2000 + parseInt(match[3], 10);

    const date = new Date(annee, mois - 1, jour);
    if (
        date.getFullYear() !== annee ||
        date.getMonth() !== mois - 1 ||
        date.getDate() !== jour
    ) {
        return null;
    }

    return date;
}

// Filtre les prospects et retourne leurs remarques triées de la plus récente à la plus ancienne
function obtenirChronologie(prospects, filtres = {}) {
    if (!Array.isArray(prospects) || prospects.length === 0) {
        return [];
    }

    const filtreDomaine = normaliser(filtres.domaine);
    const filtreNom = normaliser(filtres.nom);
    const filtreEntreprise = normaliser(filtres.entreprise);

    const prospectsFiltres = prospects.filter((prospect) => {
        if (!prospect) {
            return false;
        }
        if (filtreDomaine && normaliser(prospect.domaine) !== filtreDomaine) {
            return false;
        }
        if (filtreNom && normaliser(prospect.nom) !== filtreNom) {
            return false;
        }
        if (filtreEntreprise && normaliser(prospect.entreprise) !== filtreEntreprise) {
            return false;
        }
        return true;
    });

    const entrees = [];
    for (const prospect of prospectsFiltres) {
        if (!Array.isArray(prospect.remarques)) {
            continue;
        }

        for (const remarque of prospect.remarques) {
            if (!remarque || (!remarque.date && !remarque.texte)) {
                continue;
            }

            const dateObj = parserDateJJMMAA(remarque.date);
            entrees.push({
                date: remarque.date ? remarque.date.trim() : 'Date inconnue',
                texte: remarque.texte ? remarque.texte.trim() : '',
                nom: prospect.nom || '',
                prenom: prospect.prenom || '',
                entreprise: prospect.entreprise || '',
                domaine: prospect.domaine || '',
                _timestamp: dateObj ? dateObj.getTime() : -Infinity
            });
        }
    }

    entrees.sort((a, b) => b._timestamp - a._timestamp);

    return entrees.map(({ _timestamp, ...entree }) => entree);
}

// Affiche la chronologie dans le terminal (une remarque par ligne)
function afficherChronologie(prospects, filtres = {}) {
    if (!Array.isArray(prospects) || prospects.length === 0) {
        console.error('Erreur : la base de données BaseProspect est vide.');
        return false;
    }

    if (filtres.domaine && !estDomaineValide(filtres.domaine)) {
        console.error(
            `Erreur : le domaine "${filtres.domaine}" est introuvable dans les 12 domaines officiels de RegistreTPE.`
        );
        return false;
    }

    const chronologie = obtenirChronologie(prospects, filtres);

    if (chronologie.length === 0) {
        console.log('Aucune remarque trouvée pour les critères demandés.');
        return true;
    }

    for (const entree of chronologie) {
        const identite = [entree.prenom, entree.nom].filter(Boolean).join(' ');
        const contexte = entree.entreprise
            ? `${identite} - ${entree.entreprise}`
            : identite;

        if (contexte) {
            console.log(`${entree.date} - ${entree.texte} (${contexte})`);
        } else {
            console.log(`${entree.date} - ${entree.texte}`);
        }
    }

    return true;
}

module.exports = {
    parserDateJJMMAA,
    estDomaineValide,
    obtenirChronologie,
    afficherChronologie
};
