// Tests Jasmine pour doublons.js (EF03)

const { PassThrough } = require('stream');
const {
    sontDoublons,
    detecterDoublons,
    gererDoublons
} = require('../doublons');

describe('Module doublons.js (EF03 - Détection et gestion des doublons)', () => {
    describe('sontDoublons', () => {
        it('détecte deux prospects ayant le même email (insensible à la casse)', () => {
            const p1 = {
                nom: 'Dupont',
                prenom: 'Jean',
                entreprise: 'Alpha',
                email: 'Jean.Dupont@Alpha.fr',
                telephones: ['0601020304']
            };
            const p2 = {
                nom: 'Durand',
                prenom: 'Paul',
                entreprise: 'Beta',
                email: 'jean.dupont@alpha.fr',
                telephones: ['0699887766']
            };
            expect(sontDoublons(p1, p2)).toBe(true);
        });

        it('détecte deux prospects partageant un même numéro de téléphone (y compris Téléphone2)', () => {
            const p1 = {
                nom: 'Alberti',
                prenom: 'Alexandre',
                entreprise: 'ClearWater',
                email: 'albertia@clearwater.fr',
                telephones: ['0998099877']
            };
            const p2 = {
                nom: 'Parc',
                prenom: 'Marie',
                entreprise: 'OpenClose',
                email: 'marie.parc@direct.com.uk',
                telephones: ['0612000033', '0998099877']
            };
            expect(sontDoublons(p1, p2)).toBe(true);
        });

        it('détecte deux prospects ayant les mêmes nom, prénom et entreprise', () => {
            const p1 = {
                nom: 'Smith',
                prenom: 'Dan',
                entreprise: 'Sodexim',
                email: 'dan1@sodexim.fr',
                telephones: ['0611111111']
            };
            const p2 = {
                nom: 'smith',
                prenom: 'DAN',
                entreprise: '  sodexim ',
                email: 'dan2@sodexim.fr',
                telephones: ['0622222222']
            };
            expect(sontDoublons(p1, p2)).toBe(true);
        });

        it('ne considère pas comme doublons des prospects avec emails ou téléphones vides', () => {
            const p1 = {
                nom: 'A',
                prenom: 'B',
                entreprise: 'Ent1',
                email: '',
                telephones: ['']
            };
            const p2 = {
                nom: 'C',
                prenom: 'D',
                entreprise: 'Ent2',
                email: '',
                telephones: ['']
            };
            expect(sontDoublons(p1, p2)).toBe(false);
        });
    });

    describe('detecterDoublons', () => {
        it('retourne un tableau vide pour une base vide ou sans doublons', () => {
            expect(detecterDoublons([])).toEqual([]);

            const sansDoublons = [
                {
                    domaine: 'Permanence Téléphonique',
                    nom: 'Balin',
                    prenom: 'Noemie',
                    entreprise: 'infoTel',
                    email: 'n.balin@infotel.fr',
                    telephones: ['0325487612'],
                    remarques: []
                },
                {
                    domaine: 'Imprimante Multifonction & Photocopieur',
                    nom: 'Dalin',
                    prenom: 'Isabelle',
                    entreprise: 'AirPack',
                    email: 'i_dalin@airpack.com',
                    telephones: ['0946892315'],
                    remarques: []
                }
            ];
            expect(detecterDoublons(sansDoublons)).toEqual([]);
        });

        it('regroupe un triplon (Marie Parc x3) en un seul groupe de 3 fiches', () => {
            const marie1 = {
                domaine: 'Portiques de sécurité',
                nom: 'Parc',
                prenom: 'Marie',
                entreprise: 'OpenClose',
                email: 'marie.parc@direct.com.uk',
                telephones: ['0998099877', '0612000033'],
                remarques: [{ date: '10/09/25', texte: '2025' }]
            };
            const marie2 = {
                domaine: 'Portiques de sécurité',
                nom: 'Parc',
                prenom: 'Marie',
                entreprise: 'OpenClose',
                email: 'marie.parc@direct.com.uk',
                telephones: ['0998099877'],
                remarques: [{ date: '01/09/24', texte: '2024' }]
            };
            const marie3 = {
                domaine: 'Portiques de sécurité',
                nom: 'Parc',
                prenom: 'Marie',
                entreprise: 'OpenClose',
                email: 'marie.parc@direct.com.uk',
                telephones: ['0998099877'],
                remarques: [{ date: '08/09/23', texte: '2023' }]
            };

            const groupes = detecterDoublons([marie1, marie2, marie3]);
            expect(groupes.length).toBe(1);
            expect(groupes[0].length).toBe(3);
        });

        it('détecte un doublon présent dans deux domaines différents (Frederic Duchemin)', () => {
            const base = [
                {
                    domaine: 'Imprimante Multifonction & Photocopieur',
                    nom: 'Duchemin',
                    prenom: 'Frederic',
                    entreprise: 'Staps',
                    email: 'fduchemin@staps.eu',
                    telephones: ['0977551712', '0648751326'],
                    remarques: []
                },
                {
                    domaine: 'Portiques de sécurité',
                    nom: 'Duchemin',
                    prenom: 'Frederic',
                    entreprise: 'Staps',
                    email: 'fduchemin@staps.eu',
                    telephones: ['0977551712', '0648751326'],
                    remarques: []
                }
            ];

            const groupes = detecterDoublons(base);
            expect(groupes.length).toBe(1);
            expect(groupes[0].length).toBe(2);
            expect(groupes[0][0].domaine).toBe('Imprimante Multifonction & Photocopieur');
            expect(groupes[0][1].domaine).toBe('Portiques de sécurité');
        });
    });

    describe('gererDoublons', () => {
        const smith1 = {
            domaine: 'Boissons et fontaine à eau',
            nom: 'Smith',
            prenom: 'Dan',
            entreprise: 'Sodexim',
            fonction: 'Conseiller clientèle',
            email: 'smithd@centre.fr',
            telephones: ['0612001133'],
            remarques: [{ date: '20/05/23', texte: 'Contrat' }]
        };
        const smith2 = {
            domaine: 'Boissons et fontaine à eau',
            nom: 'Smith',
            prenom: 'Dan',
            entreprise: 'Sodexim',
            fonction: 'Conseiller clientèle',
            email: 'smithd@centre.fr',
            telephones: ['0612001133'],
            remarques: [{ date: '18/11/22', texte: 'en discussion' }]
        };
        const balin = {
            domaine: 'Permanence Téléphonique',
            nom: 'Balin',
            prenom: 'Noemie',
            entreprise: 'infoTel',
            fonction: 'Manager',
            email: 'n.balin@infotel.fr',
            telephones: ['0325487612'],
            remarques: []
        };

        it('conserve uniquement la fiche choisie après une saisie invalide puis valide', async () => {
            spyOn(console, 'log');
            const input = new PassThrough();
            const output = new PassThrough();

            const promesse = gererDoublons([smith1, smith2, balin], { input, output });
            // Simule une saisie invalide ("9") puis le choix valide ("1")
            input.write('9\n1\n');
            input.end();

            const resultat = await promesse;
            expect(resultat.length).toBe(2);
            expect(resultat[0]).toBe(smith1);
            expect(resultat[1]).toBe(balin);
        });

        it('ne supprime rien si le responsable choisit de passer ("p")', async () => {
            spyOn(console, 'log');
            const input = new PassThrough();
            const output = new PassThrough();

            const promesse = gererDoublons([smith1, smith2], { input, output });
            input.write('p\n');
            input.end();

            const resultat = await promesse;
            expect(resultat.length).toBe(2);
        });

        it('annule tout et renvoie la base initiale si le responsable tape "a"', async () => {
            spyOn(console, 'log');
            const input = new PassThrough();
            const output = new PassThrough();

            const promesse = gererDoublons([smith1, smith2, balin], { input, output });
            input.write('a\n');
            input.end();

            const resultat = await promesse;
            expect(resultat.length).toBe(3);
        });
    });
});
