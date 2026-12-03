import { dirname, relative, resolve } from "node:path"
import { compile } from "./compile.js"

// Compiles each imported .xht file into a module.
export function xht({ runtime = "compiler/runtime.ts" } = {}) {
    let runtimePath
    return {
        name: "xht",
        configResolved(config) {
            runtimePath = resolve(config.root, runtime)
        },
        transform(source, id) {
            if (!id.endsWith(".xht")) return
            let path = relative(dirname(id), runtimePath)
            if (!path.startsWith(".")) path = "./" + path
            return { code: compile(source, { file: id, runtime: path }), map: null }
        },
    }
}
