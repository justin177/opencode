import yargs from "yargs"
import { hideBin } from "yargs/helpers"
import { Log } from "./util/log"
import { Installation } from "./installation"
import { AcpCommand } from "./cli/cmd/acp"
import { Global } from "./global"
import { Filesystem } from "./util/filesystem"
import { Database } from "./storage/db"
import { JsonMigration } from "./storage/json-migration"
import path from "path"
import { EOL } from "os"

process.on("unhandledRejection", (e) => {
  Log.Default.error("rejection", { e: e instanceof Error ? e.message : e })
})

process.on("uncaughtException", (e) => {
  Log.Default.error("exception", { e: e instanceof Error ? e.message : e })
})

yargs(hideBin(process.argv))
  .scriptName("opencode")
  .option("print-logs", { type: "boolean" })
  .option("log-level", { type: "string", choices: ["DEBUG", "INFO", "WARN", "ERROR"] as const })
  .middleware(async (opts) => {
    await Log.init({
      print: process.argv.includes("--print-logs"),
      dev: Installation.isLocal(),
      level: (() => {
        if (opts.logLevel) return opts.logLevel as Log.Level
        if (Installation.isLocal()) return "DEBUG"
        return "INFO"
      })(),
    })

    process.env.AGENT = "1"
    process.env.OPENCODE = "1"
    process.env.OPENCODE_PID = String(process.pid)

    const marker = path.join(Global.Path.data, "opencode.db")
    if (!(await Filesystem.exists(marker))) {
      await JsonMigration.run(Database.Client().$client, { progress: () => {} })
    }
  })
  .command(AcpCommand)
  .demandCommand()
  .parse()
