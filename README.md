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
`doublons`|`--role responsable`|Détecte les fiches en double et permet de choisir celle à conserver, puis supprime l'autre|
`chrono`|`[--domaine "..."] [--nom "..."] [--entreprise "..."]`|Affiche l'historique des échanges effectués, du plus récent au plus ancien|

## Export et import vCard (`export` / `import`)

### Exporter vers un smartphone (`export` — EF01)
```bash
# Export vers le fichier par défaut (export.vcf)
node caporalCli.js export

# Export vers un fichier personnalisé
node caporalCli.js export --sortie mes_prospects.vcf
```
La commande affiche les 12 domaines d'activité et demande de saisir un ou plusieurs numéros (ou noms) séparés par des virgules (ex. `11, 9`), ou `tous`. Le fichier généré respecte vCard 4.0 (RFC 6350 / 6868) et stocke le domaine dans `CATEGORIES:<nom du domaine>`.

### Importer et vérifier un carnet vCard (`import` — EF02 & EF04)
```bash
node caporalCli.js import donnees/exemples_vcard/valide.vcf
```
Avant l'import, chaque fiche du fichier `.vcf` est vérifiée ligne par ligne (structure vCard 4.0, domaine parmi les 12 domaines de RegistreTPE, dates `JJ/MM/AA` valides et non futures). Les contacts erronés sont rejetés avec la ligne et la raison de chaque erreur ; les contacts valides non doublons sont ajoutés à BaseProspect et un bilan complet est affiché.

## Exemple d'utilisation
```bash
# Affiche l'aide générale
node caporalCli.js aide

# Exporte les prospects vers un fichier
node caporalCli.js export --sortie contacts.vcf

# Importe un fichier vCard
node caporalCli.js import carnet.vcf

# Consulter les prospects par domaine d'activité
node caporalCli.js afficher

# Détecter et gérer les doublons (réservé au responsable)
node caporalCli.js doublons --role responsable

# Afficher la chronologie des remarques (avec ou sans filtres)
node caporalCli.js chrono
node caporalCli.js chrono --nom Smith
node caporalCli.js chrono --domaine "Boissons et fontaine à eau"

# Lancer la suite de tests unitaires (Jasmine)
npm test
```

## Consulter l’aide

Lancez `node caporalCli.js aide`. Tapez le numéro ou le nom d’une commande, puis Entrée. Dans sa fiche, appuyez sur Entrée pour revenir à la liste, ou tapez `q` puis Entrée pour quitter. Pour lire directement une fiche, lancez par exemple `node caporalCli.js aide chrono`.



## Équipe GL02 Whiterock
- BAH Alhadji
- BENSABEUR Mohamed-Hichem
- NICOLAS Elouann
- KRIMI Malek
