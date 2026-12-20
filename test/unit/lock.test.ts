import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { findLockDir, lockVersion, packageFromLock } from "../../server/src/core/lock";

describe("ura.lock package resolve", () => {
    const files = new Set([
        "/proj/ura.lock",
        "/proj/deps/http/http.ura",
        "/proj/deps/http/router.ura",
        "/proj/src/app.ura",
        "/proj/@/core/_.ura",
        "/home/.ura/deps/posix@0.0.1/net.ura",
        "/home/.ura/deps/posix@0.0.1/posix.ura",
        "/home/.ura/deps/core@0.0.1/_.ura",
    ]);
    const texts: Record<string, string> = {
        "/proj/ura.lock": ["dep http 0.0.1 https://x a", "dep posix 0.0.1 https://y b", "dep core 0.0.1 https://z c"].join("\n"),
    };
    const exists = (f: string) => files.has(f);
    const read = (f: string) => texts[f];

    test("findLockDir walks up", () => {
        assert.equal(findLockDir("/proj/src/app.ura", exists), "/proj");
    });

    test("lockVersion", () => {
        assert.equal(lockVersion(texts["/proj/ura.lock"]!, "http"), "0.0.1");
        assert.equal(lockVersion(texts["/proj/ura.lock"]!, "missing"), undefined);
    });

    test("use @/http → deps entry", () => {
        assert.equal(
            packageFromLock("/proj/src/app.ura", "@/http", exists, read, "/home"),
            "/proj/deps/http/http.ura",
        );
    });

    test("use @/posix/net → cache entry", () => {
        assert.equal(
            packageFromLock("/proj/src/app.ura", "@/posix/net", exists, read, "/home"),
            "/home/.ura/deps/posix@0.0.1/net.ura",
        );
    });

    test("use @/core → local @/core/_.ura", () => {
        assert.equal(
            packageFromLock("/proj/src/app.ura", "@/core", exists, read, "/home"),
            "/proj/@/core/_.ura",
        );
    });

    test("use @/core → cache _.ura when there is no local copy", () => {
        const bare = (f: string) => f !== "/proj/@/core/_.ura" && files.has(f);
        assert.equal(
            packageFromLock("/proj/src/app.ura", "@/core", bare, read, "/home"),
            "/home/.ura/deps/core@0.0.1/_.ura",
        );
    });
});
