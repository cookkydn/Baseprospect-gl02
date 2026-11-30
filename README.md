# Baseprospect CLI
Outil CLI en javascript pour RegistreTPE

Il permet de synchroniser et de centraliser les contacts commerciaux pris sur smartphone avec la base de données interne BaseProspect.


## Prérequis et installation
- **Node.js** installé sur la machine
- **Cloner** le dépôt
- **Installer** les dépendances
```bash
git clone https://github.com/cookkydn/Baseprospect-gl02.git
cd Baseprospect-gl02
npm install
```

## Commandes disponibles
L'application s’exécute depuis le terminal via `node caporalCli.js <commande>`

|Commande|Options/Arguments|Description|
|--|--|--|
`aide`|`[commande]`|Affiche la liste des commandes ou la description de la commande sélectionnée|
`afficher`||Affiche la liste des prospects par domaines d'activités|
`export`|`[--sortie <fichier.vcf>]`|Exporte les prospects d'un ou plusieurs domaines au format vCard (par défaut `export.vcf`)|
`import`|`<fichier.vcf>`| Importe et valide le carnet de contact VCard dans BaseProspect|
`doublons`||Détecte les fiches en double et permet de choisir celle à conserver, puis supprime l'autre|
`chrono`||Affiche l'historique des échanges effectués|


## Exemple d'utilisation
```bash
# Affiche l'aide générale
node caporalCli.js aide

# Exporte les prospects vers un fichier
node caporalCli.js export --sortie contacts.vcf

# Importe un fichier vCard
node caporalCli.js import carnet.vcf
```

## Consulter l’aide

Lancez `node caporalCli.js aide`. Tapez le numéro ou le nom d’une commande, puis Entrée. Dans sa fiche, appuyez sur Entrée pour revenir à la liste, ou tapez `q` puis Entrée pour quitter. Pour lire directement une fiche, lancez par exemple `node caporalCli.js aide chrono`.

## Essais à réaliser après intégration des autres commandes

Travaillez sur une copie de la base pour pouvoir répéter les essais d’import et de dédoublonnage. Depuis la racine, lancez `npm install`, puis `npm test`. Jasmine doit découvrir `spec/aide_spec.js`.

| Essai dans le terminal | Résultat à vérifier |
|---|---|
| `node caporalCli.js aide` | Ouvrir une fiche, revenir à la liste, ouvrir une seconde fiche et quitter. |
| `node caporalCli.js aide inconnu` | Message explicite et code de retour 1. |
| `node caporalCli.js import donnees/exemples_vcard/valide.vcf` | Sur une base de test neuve, deux contacts importés, zéro ignoré. |
| `node caporalCli.js import donnees/exemples_vcard/erreurs.vcf` | Trois fiches ignorées. Vérifier les lignes et motifs pour la remarque future du 31/12/35, le domaine inconnu et le champ FN manquant. |
| `node caporalCli.js afficher` | Dans Comptabilité et gestion, sélectionner Sami Robert et vérifier sa fiche. |
| `node caporalCli.js export --sortie essai.vcf` | Sélectionner Comptabilité et gestion. Vérifier que la fiche de Sami figure dans essai.vcf avec son domaine. |
| `node caporalCli.js chrono --nom Alberti` | Avec les prospects de référence, seules les remarques des Alberti apparaissent, de la plus récente à la plus ancienne. |
| `node caporalCli.js doublons` | Accès refusé avec le rôle commercial par défaut. |
| `node caporalCli.js doublons --role responsable` | Après un deuxième import de valide.vcf, choisir une fiche à conserver pour un groupe et passer le suivant. Vérifier le bilan. |

Les exemples vCard utilisent des données fictives. Pour l’essai de date future, la valeur 35 désigne 2035. La convention de rédaction d’une remarque dans NOTE est à confirmer avec le lecteur vCard du groupe.

## Équipe GL02 Whiterock
- BAH Alhadji
- BENSABEUR Mohamed-Hichem
- NICOLAS Elouann
- KRIMI Malek
