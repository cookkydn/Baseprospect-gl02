const cli = require("@caporal/core").default;

cli.version('1.0.0')
    .command("hello","Test command")
    .action(()=>{
        console.log("Hello world !")
    });
	



cli.run(process.argv.slice(2));
