// Prints what a component compiles to: `npm run show src/Timer.xht`.
import { readFileSync } from "node:fs"
import { compile } from "./compile.js"

for (let file of process.argv.slice(2)) {
    console.log(`// ${file}\n${compile(readFileSync(file, "utf8"), { file })}`)
}
