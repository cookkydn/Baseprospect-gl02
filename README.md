# BaseProspect CLI

Outil en ligne de commande en JavaScript (Node.js) pour RegistreTPE, développé dans le cadre de GL02 (Phase B, Sujet B) à partir du cahier des charges du groupe Hadès.

Version de l'application : `1.0.0` (CommonJS, voir `package.json`).

## Prérequis et environnement

- **Node.js** : version `18` ou supérieure (testé sur Node.js `22 LTS`)
- **npm** : version `9` ou supérieure (fourni avec Node.js)
- **OS testés** : Windows (PowerShell / Invite de commandes) et Linux
- Le logiciel fonctionne entièrement hors ligne une fois `npm install` effectué.

Pour vérifier vos versions :
```bash
node -v
npm -v
```

### Licence et dépendances

Le projet est sous licence **CC0-1.0** (indiquée dans `package.json`).

Dépendances utilisées :
- `@caporal/core` (`^2.0.7`, licence MIT) : gestion des commandes et options CLI
- `jasmine` (`^5.13.0`, licence MIT, devDependency) : tests unitaires
- `colors` (`^1.4.0`, licence MIT), `vega` (`^6.4.0`, BSD-3-Clause) et `vega-lite` (`^6.5.0`, BSD-3-Clause) : présents dans `package.json`

## Installation

Depuis l'archive remise :
1. Décompresser l'archive `.zip`.
2. Ouvrir un terminal dans le dossier du projet et installer les dépendances :
```bash
cd Baseprospect-gl02
npm install
```

Ou depuis le dépôt GitHub :
```bash
git clone https://github.com/cookkydn/Baseprospect-gl02.git
cd Baseprospect-gl02
npm install
```

Sous Windows avec PowerShell, si l'exécution des scripts `npm` est bloquée, utilisez `npm.cmd install` et `npm.cmd test` (ou lancez les commandes depuis `cmd`).

## Commandes disponibles

L'application se lance depuis la racine du projet avec `node caporalCli.js <commande>`.

| Commande | Alias | Arguments / Options | Exigence | Description |
| :--- | :--- | :--- | :--- | :--- |
| `aide` | | `[commande]` | EF08 | Affiche la liste interactive des commandes ou le détail d'une commande |
| `afficher` | `a` | `[--base <chemin>]` | EF05 | Affiche les prospects par domaine d'activité puis leur fiche détaillée |
| `export` | `e` | `[--sortie <fichier.vcf>] [--base <chemin>]` | EF01 | Exporte les prospects d'un ou plusieurs domaines au format vCard 4.0 (`export.vcf` par défaut) |
| `import` | `i` | `<fichier.vcf> [--base <chemin>]` | EF02 / EF04 | Vérifie puis importe un fichier vCard dans BaseProspect |
| `doublons` | `d` | `--role responsable [--base <chemin>]` | EF03 / EF07 | Détecte les doublons et permet au responsable de choisir la fiche à garder |
| `chrono` | `c` | `[--domaine "..."] [--nom "..."] [--entreprise "..."] [--base <chemin>]` | EF06 | Affiche l'historique des remarques, de la plus récente à la plus ancienne |

Option `--base <chemin>` : permet d'indiquer un autre dossier ou fichier `.bp` que `./donnees` (utile pour faire des tests sur une copie sans modifier les données d'origine).

Codes de retour (EF07) : `0` si tout s'est bien passé, `1` en cas d'erreur (commande inconnue, accès refusé, fichier introuvable ou invalide, erreur d'écriture).

## Exemples d'utilisation

### Aide (`aide`)
```bash
# Menu interactif (taper un numéro ou un nom, Entrée pour revenir, q pour quitter)
node caporalCli.js aide

# Détail direct d'une commande
node caporalCli.js aide chrono
```

### Consulter les prospects (`afficher`)
```bash
node caporalCli.js afficher
```
Affiche les 12 domaines avec leur nombre de contacts, puis les prospects du domaine choisi et la fiche complète d'un prospect.

### Exporter en vCard (`export`)
```bash
# Vers export.vcf (par défaut)
node caporalCli.js export

# Vers un fichier précis
node caporalCli.js export --sortie contacts.vcf
```
L'outil affiche les 12 domaines et demande un ou plusieurs numéros ou noms séparés par des virgules (ex : `11, 9`), `tous`, ou `q` pour annuler. Le fichier généré suit la norme vCard 4.0 (RFC 6350 / 6868) et enregistre le domaine dans `CATEGORIES:<nom du domaine>`.

### Importer et vérifier un fichier vCard (`import`)
```bash
# Fichier valide (2 contacts importés)
node caporalCli.js import donnees/exemples_vcard/valide.vcf

# Fichier contenant des erreurs (rejet avec numéro de ligne et motif)
node caporalCli.js import donnees/exemples_vcard/erreurs.vcf
```
Chaque fiche est vérifiée ligne par ligne avant import (structure vCard 4.0, domaine parmi les 12 de RegistreTPE, dates `JJ/MM/AA` valides et non futures). Toutes les erreurs sont affichées sans s'arrêter à la première. Les contacts valides qui ne sont pas déjà présents sont ajoutés et un bilan est affiché.

### Gérer les doublons (`doublons`)
```bash
# Refusé par défaut (rôle commercial, code retour 1)
node caporalCli.js doublons

# Autorisé pour le responsable
node caporalCli.js doublons --role responsable
```
Deux fiches sont considérées comme doublons si elles ont le même email, le même numéro de téléphone, ou les mêmes nom, prénom et entreprise (recherche sur l'ensemble des domaines). Pour chaque groupe, on choisit la fiche à conserver, ou `p` pour passer / `a` pour annuler.

### Chronologie des contacts (`chrono`)
```bash
node caporalCli.js chrono
node caporalCli.js chrono --nom Smith
node caporalCli.js chrono --domaine "Boissons et fontaine à eau"
node caporalCli.js chrono --entreprise Sodexim
```

## Données de référence et tests unitaires

Le dossier `donnees/` contient :
- les 6 dossiers de référence BaseProspect (`.bp`) fournis par le commanditaire (`BoissonsEtFontaineAEau`, `CessionEtTransmissionEntreprise`, `ComptabilitEtGestion`, `ImprimanteMultifonctionPhotocopieur`, `PermanenceTelephonique`, `PortiquesDeSecurite`), soit 11 prospects au total ;
- `donnees/exemples_vcard/valide.vcf` et `donnees/exemples_vcard/erreurs.vcf` pour tester l'import et la détection d'erreurs.

Pour lancer les tests unitaires (Jasmine) :
```bash
npm test
```

Les 57 tests sont répartis dans `spec/` :
- `spec/baseProspectParser_spec.js` : lecture/écriture `.bp` et chargement des 6 dossiers de référence
- `spec/vcard_spec.js` : export vCard 4.0, validation EF04 (`valide.vcf`, `erreurs.vcf`, dates, `FN`) et import avec détection de doublons
- `spec/doublons_spec.js` : détection et résolution interactive des doublons
- `spec/chrono_spec.js` : filtrage et tri chronologique des remarques
- `spec/aide_spec.js` : affichage de l'aide et gestion d'une commande inconnue

## Organisation des fichiers

Le code métier est séparé du fichier CLI (`caporalCli.js`) pour faciliter la réutilisation future dans le portail web (ENF03).

- `caporalCli.js` : point d'entrée en ligne de commande (commandes, options, rôle, codes de retour)
- `baseProspectParser.js` : lecture et écriture des fichiers `.bp`
- `exportVcard.js` : export BaseProspect vers vCard 4.0 (EF01)
- `verifVcard.js` : vérification syntaxique et sémantique des fichiers `.vcf` (EF04)
- `importVcard.js` : import vCard vers BaseProspect avec détection des doublons (EF02)
- `doublons.js` : détection et résolution des doublons (EF03)
- `afficher.js` : consultation interactive par domaine (EF05)
- `chrono.js` : chronologie des remarques (EF06)
- `aide.js` : aide en ligne (EF08)
- `donnees/` : données `.bp` de référence et fichiers `.vcf` de test
- `spec/` : tests unitaires Jasmine (`spec/support/jasmine.json`)

## Précisions sur l'implémentation

Quelques points du cahier des charges ont nécessité des choix pratiques :
- **Fichiers `.bp` de référence** : les 6 fichiers fournis contiennent 2 domaines vides, une `Remarque :` vide, un numéro à 11 chiffres et un email en `.com.uk`. `baseProspectParser.js` tolère ces cas pour lire tout le jeu de données sans planter.
- **Domaine dans les fichiers `.vcf`** : stocké dans le champ standard vCard 4.0 `CATEGORIES:<nom du domaine>` (RFC 6350).
- **Chronologie (EF06)** : pas de base SQL dans le projet, le filtrage et le tri sont faits en JavaScript sur les données `.bp`.
- **Rôle responsable (EF07)** : géré via l'option `--role responsable` (`commercial` par défaut).
- **Menus interactifs** : faits avec `readline` (choix par numéro/nom, `r`/`0` pour revenir, `q` pour quitter) pour marcher de la même façon sous Windows et Linux.

## Équipe GL02 Whiterock

- BAH Alhadji (`doublons.js`, `afficher.js`, `chrono.js`, tests associés)
- BENSABEUR Mohamed-Hichem (`exportVcard.js`, `verifVcard.js`, `importVcard.js`, tests associés)
- NICOLAS Elouann (mise en place du dépôt, `caporalCli.js`, données de référence, revues)
- KRIMI Malek (`aide.js`, exemples vCard, tests associés)
