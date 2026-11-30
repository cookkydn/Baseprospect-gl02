const cli = require("@caporal/core").default;
const prog = require("@caporal/core").program;
cli.version('1.0.0')
    .command("aide", "Affiche l'aide")
    .argument("[commande]", "Nom de la commande")
    .action(async function (args){
        const argv = args.commande ? ["help", args.commande] : ["help"];
        await cli.run(argv);
    })

    .command("afficher","Affiche la liste des prospects par domaines d'activités")
    .alias("a")
    .action(function () {
        console.log("TODO: afficher");
    })

    .command("export","Exporte les prospects d'un ou plusieurs domaines au format vCard (par défaut export.vcf)")
    .alias("e")
    .option('--sortie. <fichier.vcf>','Le nom du fichier de sortie',prog.STRING)
    .action(function (args) {
        const fichier_sortie = args.options.sortie ?? "export.vcf";
        console.log("TODO: exporter "+ fichier_sortie);
    })

    .command("import","Importe et valide le carnet de contact VCard dans BaseProspect")
    .alias("i")
    .argument('<fichier.vcf>','Le nom du fichier à importer',prog.STRING)
    .action(function (params) {
        const fichier_import = params.args.fichierVcf;
        console.log("TODO: importer "+ fichier_import);
    })

    .command("doublons","Détecte les fiches en double et permet de choisir celle à conserver, puis supprime l'autre")
    .alias("d")
    .action(function () {
        console.log("TODO: doublons");
    })

    .command("chrono","Affiche l'historique des échanges effectués")
    .alias("c")
    .action(function () {
        console.log("TODO: chrono");
    })


cli.run(process.argv.slice(2));
