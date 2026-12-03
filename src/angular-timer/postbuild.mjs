// After `ng build`: drops the file the Angular CLI writes for server-side
// rendering, which this app doesn't use, and writes a .gz and a .br next to
// each text file, as the Vite builds' compression plugin does, for the server
// to send as is.
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { brotliCompressSync, constants, gzipSync } from "node:zlib"

let dist = process.argv[2]
rmSync(join(dist, "prerendered-routes.json"), { force: true })

for (let entry of readdirSync(dist, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !/\.(html|css|js|json|svg)$/.test(entry.name)) continue
    let file = join(entry.parentPath, entry.name)
    let data = readFileSync(file)
    writeFileSync(file + ".gz", gzipSync(data, { level: 9 }))
    writeFileSync(file + ".br", brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }))
}
