// Tests Jasmine pour chrono.js (EF06)

const {
    parserDateJJMMAA,
    estDomaineValide,
    obtenirChronologie,
    afficherChronologie
} = require('../chrono');

describe('Module chrono.js (EF06 - Chronologie des contacts)', () => {
    const prospectsTest = [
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
            domaine: 'Boissons et fontaine à eau',
            nom: 'Snok',
            prenom: 'Jim',
            entreprise: 'Sodexim',
            fonction: 'Conseiller clientèle',
            email: 'jsnok@centre.fr',
            telephones: ['06127269911'],
            remarques: []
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
                { date: '18/11/22', texte: 'en discussion' }
            ]
        },
        {
            domaine: 'Portiques de sécurité',
            nom: 'Parc',
            prenom: 'Marie',
            entreprise: 'OpenClose',
            fonction: 'Responsable export',
            email: 'marie.parc@direct.com.uk',
            telephones: ['0998099877', '0612000033'],
            remarques: [
                { date: '10/09/25', texte: 'Prise de contact septembre 2025, non intéressé.' }
            ]
        },
        {
            domaine: 'Imprimante Multifonction & Photocopieur',
            nom: 'Dalin',
            prenom: 'Isabelle',
            entreprise: 'AirPack',
            fonction: 'Responsable export',
            email: 'i_dalin@airpack.com',
            telephones: ['0946892315'],
            remarques: [
                { date: '05/09/25', texte: 'Déjà en contrat avec nous depuis 2012' }
            ]
        }
    ];

    describe('parserDateJJMMAA', () => {
        it('parse une date valide JJ/MM/AA', () => {
            const d = parserDateJJMMAA('12/10/25');
            expect(d).not.toBeNull();
            expect(d.getFullYear()).toBe(2025);
            expect(d.getMonth()).toBe(9); // octobre = index 9
            expect(d.getDate()).toBe(12);
        });

        it('rejette une date inexistante dans le calendrier (ex. 31/02/25)', () => {
            expect(parserDateJJMMAA('31/02/25')).toBeNull();
        });

        it('rejette un format invalide', () => {
            expect(parserDateJJMMAA('2025-10-12')).toBeNull();
            expect(parserDateJJMMAA('')).toBeNull();
            expect(parserDateJJMMAA(null)).toBeNull();
        });
    });

    describe('estDomaineValide', () => {
        it('accepte un domaine officiel (insensible à la casse)', () => {
            expect(estDomaineValide('Boissons et fontaine à eau')).toBe(true);
            expect(estDomaineValide('portiques de sécurité')).toBe(true);
        });

        it('rejette un domaine inexistant', () => {
            expect(estDomaineValide('Domaine Imaginaire')).toBe(false);
        });
    });

    describe('obtenirChronologie', () => {
        it('retourne toutes les remarques triées de la plus récente à la plus ancienne sans filtre', () => {
            const resultat = obtenirChronologie(prospectsTest);
            const dates = resultat.map((r) => r.date);

            expect(dates).toEqual([
                '12/10/25',
                '10/09/25',
                '05/09/25',
                '20/05/23',
                '12/04/23',
                '18/11/22'
            ]);
        });

        it('filtre par nom (insensible à la casse) et regroupe les remarques multiples', () => {
            const resultat = obtenirChronologie(prospectsTest, { nom: 'smith' });
            expect(resultat.length).toBe(3);
            expect(resultat.map((r) => r.date)).toEqual(['20/05/23', '12/04/23', '18/11/22']);
        });

        it('filtre par entreprise', () => {
            const resultat = obtenirChronologie(prospectsTest, { entreprise: 'openclose' });
            expect(resultat.length).toBe(1);
            expect(resultat[0].nom).toBe('Parc');
            expect(resultat[0].date).toBe('10/09/25');
        });

        it('filtre par domaine', () => {
            const resultat = obtenirChronologie(prospectsTest, {
                domaine: 'Boissons et fontaine à eau'
            });
            expect(resultat.length).toBe(4);
            expect(resultat[0].date).toBe('12/10/25');
        });

        it('combine plusieurs filtres (ET logique)', () => {
            const resultat = obtenirChronologie(prospectsTest, {
                domaine: 'Boissons et fontaine à eau',
                entreprise: 'ClearWater'
            });
            expect(resultat.length).toBe(1);
            expect(resultat[0].nom).toBe('Alberti');
        });

        it('retourne un tableau vide pour un prospect sans remarque (Jim Snok)', () => {
            const resultat = obtenirChronologie(prospectsTest, { nom: 'Snok' });
            expect(resultat).toEqual([]);
        });

        it('retourne un tableau vide si la base est vide', () => {
            expect(obtenirChronologie([])).toEqual([]);
        });

        it('ne modifie pas le tableau prospects original', () => {
            const copie = JSON.stringify(prospectsTest);
            obtenirChronologie(prospectsTest);
            expect(JSON.stringify(prospectsTest)).toBe(copie);
        });
    });

    describe('afficherChronologie', () => {
        it('retourne false si la base est vide', () => {
            spyOn(console, 'error');
            expect(afficherChronologie([])).toBe(false);
            expect(console.error).toHaveBeenCalled();
        });

        it('retourne false si le domaine fourni est invalide', () => {
            spyOn(console, 'error');
            expect(afficherChronologie(prospectsTest, { domaine: 'Inconnu' })).toBe(false);
            expect(console.error).toHaveBeenCalled();
        });

        it('affiche une remarque par ligne précédée de sa date et retourne true', () => {
            spyOn(console, 'log');
            const ok = afficherChronologie(prospectsTest, { nom: 'Alberti' });
            expect(ok).toBe(true);
            expect(console.log).toHaveBeenCalledWith(
                "12/10/25 - Relancer, souhaite intégrer l'annuaire. (Alexandre Alberti - ClearWater)"
            );
        });
    });
});
