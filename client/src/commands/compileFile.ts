// Ura: Build File and Ura: Run File. Saves the file and compiles it with the
// compiler the server picks, in the "Ura" terminal. Inside a project (a folder
// with ura.lock) it compiles main.ura or _.ura there; a lone file goes to
// build/<name> next to it, and Run runs it. The exit code is printed after.

import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";
import type { ClientServices } from "../services";

// must match server/src/features/compilerPath.ts
const COMPILER_PATH_REQUEST = "ura/compilerPath";

interface CompilerPathResult {
    path: string;
}

// single-quoted for a POSIX shell
function quote(text: string): string {
    return `'${text.replace(/'/g, "'\\''")}'`;
}

function terminal(services: ClientServices): vscode.Terminal {
    const existing = vscode.window.terminals.find((t) => t.name === "Ura");
    if (existing) {
        return existing;
    }
    const created = vscode.window.createTerminal({ name: "Ura" });
    services.context.subscriptions.push(created);
    return created;
}

// The folder holding ura.lock at or above `dir`, or undefined.
function projectOf(dir: string): string | undefined {
    for (let at = dir; at !== path.dirname(at); at = path.dirname(at)) {
        if (fs.existsSync(path.join(at, "ura.lock"))) {
            return at;
        }
    }
    return undefined;
}

function projectEntry(dir: string): string {
    return fs.existsSync(path.join(dir, "main.ura")) ? "main.ura" : "_.ura";
}

async function compile(services: ClientServices, run: boolean): Promise<void> {
    const document = vscode.window.activeTextEditor?.document;
    if (!document || document.languageId !== "ura") {
        void vscode.window.showWarningMessage("Open a .ura file to build or run it.");
        return;
    }
    if (document.isUntitled) {
        void vscode.window.showWarningMessage("Save the file first: the compiler needs it on disk.");
        return;
    }
    if (document.isDirty && !(await document.save())) {
        void vscode.window.showWarningMessage(`Couldn't save ${path.basename(document.fileName)}.`);
        return;
    }
    const { path: compiler } = await services.client.sendRequest<CompilerPathResult>(COMPILER_PATH_REQUEST);
    const ura = quote(compiler);
    const file = document.uri.fsPath;
    const project = projectOf(path.dirname(file));

    let steps: string[];
    if (project) {
        const entry = quote(projectEntry(project));
        steps = [`cd ${quote(project)}`, run ? `${ura} run ${entry}` : `${ura} ${entry}`];
    } else {
        const stem = path.basename(file, ".ura");
        const executable = path.join("build", stem);
        steps = [
            `cd ${quote(path.dirname(file))}`,
            "mkdir -p build",
            `${ura} ${quote(file)}`,
            `mv -f ${quote(stem)} ${quote(executable)}`,
        ];
        if (run) {
            steps.push(quote(`./${executable}`));
        }
    }
    const shell = terminal(services);
    shell.show(true);
    shell.sendText(`${steps.join(" && ")}; echo "[ura] exit code: $?"`);
    services.logger.info(`${run ? "run" : "build"}: ${project ?? file} with ${compiler}`);
}

export function register(services: ClientServices): void {
    const failed = (what: string) => (error: unknown): void => {
        services.logger.error(`${what} failed`, error);
        void vscode.window.showErrorMessage(`Ura: ${what} failed, see the "Ura" output.`);
    };
    services.context.subscriptions.push(
        vscode.commands.registerCommand("ura.build", () => compile(services, false).catch(failed("build"))),
        vscode.commands.registerCommand("ura.run", () => compile(services, true).catch(failed("run"))),
    );
}
