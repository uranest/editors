// ura.lock and `@/` resolution, matching the compiler.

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

function firstExisting(paths: string[], exists: (f: string) => boolean): string | undefined {
    return paths.find((file) => exists(file));
}

// A module is `name.ura`, or the folder entry `name/_.ura`.
function moduleFile(base: string, exists: (f: string) => boolean): string | undefined {
    return firstExisting([`${base}.ura`, path.join(base, "_.ura")], exists);
}

// The file a package root loads: `_.ura`, else `<name>.ura`. A nested path
// tries `rest.ura` then `rest/_.ura`.
function entryPath(root: string, name: string, rest: string[], exists: (f: string) => boolean): string | undefined {
    if (rest.length > 0) {
        return moduleFile(path.join(root, ...rest), exists);
    }
    return firstExisting([path.join(root, "_.ura"), path.join(root, `${name}.ura`)], exists);
}

// `use "@/core"` → `@/core/_.ura` walking up, then the lock cache.
// `use "@/json/node"` → `node.ura` or `node/_.ura` inside that package.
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
    const folder = target.slice(2);
    if (folder === "") {
        return undefined;
    }
    // the compiler walks up from the file looking for `@/<folder>/_.ura`
    for (let dir = path.dirname(from); ; dir = path.dirname(dir)) {
        const local = firstExisting(
            [path.join(dir, "@", folder, "_.ura"), path.join(dir, "@", `${folder}.ura`)],
            exists,
        );
        if (local !== undefined) {
            return local;
        }
        if (path.dirname(dir) === dir) {
            break;
        }
    }
    const [name = "", ...rest] = folder.split("/");
    if (name === "") {
        return undefined;
    }
    const roots: string[] = [];
    const lockDir = findLockDir(from, exists);
    if (lockDir !== undefined) {
        roots.push(path.join(lockDir, "@", name));
        roots.push(path.join(lockDir, "deps", name));
        const text = read(path.join(lockDir, LOCK));
        const ver = text === undefined ? undefined : lockVersion(text, name);
        if (ver !== undefined) {
            roots.push(path.join(home, ".ura", "deps", `${name}@${ver}`));
        }
    }
    roots.push(path.join(home, ".ura", "deps", name));
    for (const root of roots) {
        const file = entryPath(root, name, rest, exists);
        if (file !== undefined) {
            return file;
        }
    }
    return undefined;
}
