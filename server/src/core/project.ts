// A project is a folder with ura.lock. Apps compile main.ura; libraries compile _.ura.

import * as path from "path";
import { findLockDir, LOCK } from "./lock";

export { LOCK };

export interface Project {
    dir: string;
    main: string; // relative to dir: "main.ura" or "_.ura"
}

// The folder holding ura.lock at or above `file`, or undefined.
export function findProject(file: string, exists: (file: string) => boolean): string | undefined {
    return findLockDir(file, exists);
}

export function loadProject(dir: string, exists: (file: string) => boolean): Project {
    const main = exists(path.join(dir, "main.ura")) ? "main.ura" : "_.ura";
    return { dir, main };
}
