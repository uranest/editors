// ura.lock + ./deps/<name> resolution (matches the compiler, not ura.conf).

import * as os from "os";
import * as path from "path";

export const LOCK = "ura.lock";

export function findLockDir(file: string, exists: (f: string) => boolean): string | undefined {
    for (let dir = path.dirname(file); ; dir = path.dirname(dir)) {
        if (exists(path.join(dir, LOCK))) {
            return dir;
        }
        if (path.dirname(dir) === dir) {
            return undefined;
        }
    }
}

export function lockVersion(text: string, name: string): string | undefined {
    const head = `dep ${name} `;
    for (const line of text.split(/\r?\n/)) {
        if (!line.startsWith(head)) {
            continue;
        }
        return line.slice(head.length).split(/\s+/)[0];
    }
    return undefined;
}

function entryPath(root: string, name: string, rest: string[]): string {
    if (rest.length > 0) {
        return path.join(root, ...rest) + ".ura";
    }
    return path.join(root, `${name}.ura`);
}

// `use "@/http"` → deps/http/http.ura or ~/.ura/deps/http@ver/http.ura
export function packageFromLock(
    from: string,
    target: string,
    exists: (f: string) => boolean,
    read: (f: string) => string | undefined,
    home: string = os.homedir(),
): string | undefined {
    if (!target.startsWith("@/")) {
        return undefined;
    }
    const [name = "", ...rest] = target.slice(2).split("/");
    if (name === "") {
        return undefined;
    }
    const roots: string[] = [];
    const lockDir = findLockDir(from, exists);
    if (lockDir !== undefined) {
        roots.push(path.join(lockDir, "deps", name));
        const text = read(path.join(lockDir, LOCK));
        const ver = text === undefined ? undefined : lockVersion(text, name);
        if (ver !== undefined) {
            roots.push(path.join(home, ".ura", "deps", `${name}@${ver}`));
        }
    }
    roots.push(path.join(home, ".ura", "deps", name));
    for (const root of roots) {
        const file = entryPath(root, name, rest);
        if (exists(file)) {
            return file;
        }
    }
    return undefined;
}
