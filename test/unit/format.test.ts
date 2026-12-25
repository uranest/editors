// The formatter: each rule, idempotence over every recorded program, and the
// compiler's output unchanged by formatting.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, test } from "node:test";
import { formatDocument, formatLine, levelOf } from "../../server/src/core/format";

// the ura-lang repository: URA_REPO, else the first folder above this one
// that holds tests/ and bin/ura (the extension sits in projects/apps/ or _extension/)
function findRepo(): string {
    if (process.env.URA_REPO) {
        return path.resolve(process.env.URA_REPO);
    }
    for (let dir = __dirname; dir !== path.dirname(dir); dir = path.dirname(dir)) {
        if (fs.existsSync(path.join(dir, "tests")) && fs.existsSync(path.join(dir, "bin", "ura"))) {
            return dir;
        }
    }
    return path.resolve(__dirname, "../../../..");
}
const REPO = findRepo();
const COMPILER = path.join(REPO, "bin", "ura");
const RECORDED = [path.join(REPO, "tests")];

// every ```ura block of every recorded *.md, labelled "file.md #n"
function recordedPrograms(): { label: string; source: string }[] {
    const programs: { label: string; source: string }[] = [];
    // tests/<nn-topic>/<topic>.md, one folder per topic
    const files = (dir: string): string[] =>
        fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
            const full = path.join(dir, entry.name);
            return entry.isDirectory() ? files(full) : entry.name.endsWith(".md") ? [full] : [];
        });
    for (const root of RECORDED.filter((d) => fs.existsSync(d))) {
        for (const full of files(root)) {
            const dir = path.dirname(full);
            const file = path.basename(full);
            const text = fs.readFileSync(full, "utf8");
            const blocks = text.match(/^```ura\n[\s\S]*?^```$/gm) ?? [];
            blocks.forEach((block, i) => {
                programs.push({
                    label: `${path.basename(dir)}/${file} #${i + 1}`,
                    source: block.replace(/^```ura\n/, "").replace(/```$/, ""),
                });
            });
        }
    }
    return programs;
}

describe("formatter: inside a line", () => {
    const cases: [string, string][] = [
        ["a=b+c*2", "a = b + c * 2"],
        ["x i32=-10", "x i32 = -10"],
        ["return -5+12", "return -5 + 12"],
        ["return x-1", "return x - 1"],
        ["f(-1 , -x)", "f(-1, -x)"],
        ["p &i32=&a", "p &i32 = &a"],
        ["swap( &a , &b )", "swap(&a, &b)"],
        ["twice ( 3 )", "twice(3)"],
        ["a [ 0 ] = 9", "a[0] = 9"],
        ['s i8 [ ] = "abc"', 's i8[] = "abc"'],
        ["proto printf(fmt i8[],...) i32", "proto printf(fmt i8[], ...) i32"],
        ["return(2+3)*4", "return (2 + 3) * 4"],
        ["fn main()i32 :", "fn main() i32:"],
        ["if a>3:n+=1", "if a > 3: n += 1"],
        ["got?0", "got ? 0"],
        ["a?b?c", "a ? b ? c"],
        ["if a>1 and a<10:", "if a > 1 and a < 10:"],
        ["return-x", "return -x"],
        ["u . a = r.b .x", "u.a = r.b.x"],
        ["a i32[]=[1,2 ,3]", "a i32[] = [1, 2, 3]"],
        ["c char='\\''", "c char = '\\''"],
        ['printf("a  ,b",1)//  keep  this', 'printf("a  ,b", 1) //  keep  this'],
        ["x = 1 /* note */ + 2", "x = 1 /* note */ + 2"],
        ["a ; b", "a ; b"], // unknown character: spacing kept
        ["p Point={x:1,y:2}", "p Point = { x: 1, y: 2 }"],
        ["e Empty = { }", "e Empty = {}"],
        ["return {", "return {"],
        ["})", "})"],
        ["xs Array<i32>=[1,2]", "xs Array<i32> = [1, 2]"],
        ["m Map<K,V>", "m Map<K, V>"],
        ["g Array<Array<i32>>", "g Array<Array<i32>>"],
        ["template<T>:", "template<T>:"],
        ["a i32[]=new<i32>(5)", "a i32[] = new<i32>(5)"],
        ["closest_in<Sphere>(&s, h)", "closest_in<Sphere>(&s, h)"],
        ["if a<b and c>d:", "if a < b and c > d:"],
        ["operator +(o &Vec3) Vec3:", "operator +(o &Vec3) Vec3:"],
        ["operator-(o &Vec3) Vec3:", "operator -(o &Vec3) Vec3:"],
        ["operator [](i i32) &T:", "operator [](i i32) &T:"],
        ["operator in(i &i32, x &T) bool:", "operator in(i &i32, x &T) bool:"],
        ["case -1:", "case -1:"],
        ["x=a<<2|b^c", "x = a << 2 | b ^ c"],
        ["x<<=1", "x <<= 1"],
        ["y=~x", "y = ~x"],
        ["f f32=2.5f", "f f32 = 2.5f"],
        ["c Color=Color::RED", "c Color = Color::RED"],
        ["WIDTH   i32 = 400", "WIDTH   i32 = 400"], // aligned columns stay
        ["x i32 = 1   // note", "x i32 = 1   // note"],
        // interpolated strings stay one token, with strings inside their { }
        ['say($"v{VERSION}")', 'say($"v{VERSION}")'],
        ['x String = $"{a}-{f("b c", 1)}"', 'x String = $"{a}-{f("b c", 1)}"'],
        ['say($"  {pad("listening", 10)}")', 'say($"  {pad("listening", 10)}")'],
        ['s String = $"{g($"{x}")}"', 's String = $"{g($"{x}")}"'],
        // `operator = (` keeps its space, `operator +(` stays tight
        ["operator = (left &Task, right &Task):", "operator = (left &Task, right &Task):"],
        // case arms lined up after the colon stay lined up
        ["case fail(e):   return Promise::fail(e)", "case fail(e):   return Promise::fail(e)"],
        ["case ok(got):   got", "case ok(got):   got"],
    ];
    for (const [input, expected] of cases) {
        test(JSON.stringify(input), () => {
            assert.equal(formatLine(input), expected);
        });
    }
});

describe("formatter: indentation keeps the compiler's levels", () => {
    test("a level is 4 characters, rounded up; a tab counts as 1", () => {
        assert.deepEqual(["x", "  x", "    x", "     x", "\tx"].map(levelOf), [0, 1, 1, 2, 1]);
    });

    test("levels are written as 4 spaces each", () => {
        assert.equal(formatLine("  x i32"), "    x i32");
        assert.equal(formatLine("\treturn 0"), "    return 0");
        assert.equal(formatLine("     y = 1"), "        y = 1");
    });
});

describe("formatter: a match bound to a name keeps its arms under `match` (STYLE.md)", () => {
    const format = (lines: string[]): string[] => formatDocument(lines.join("\n")).split("\n").slice(0, -1);

    test("arms written under `match` stay there", () => {
        const source = [
            "fn read() Promise<Note>:",
            "    id i32 = match store.insertId(title):",
            "             case fail(e):   return Promise::fail(e)",
            "             case pending(): return Promise::pending()",
            "             case ok(got):   got",
            "    return find(id)",
        ];
        assert.deepEqual(format(source), source);
    });

    test("arm bodies keep their offset from the arm", () => {
        const source = [
            "fn read(req &Http::Request) Promise<Json>:",
            "    doc Json = match req.json():",
            "               case fail(e):",
            "                   return Promise::fail(e)",
            "               case ok(got):",
            "                   got",
            "    return Promise::ok(doc)",
        ];
        assert.deepEqual(format(source), source);
    });

    test("arms follow `match` when the header's spacing changes", () => {
        assert.deepEqual(
            format(["fn f():", "    x i32=match g():", "          case ok(v): v", "    return"]),
            ["fn f():", "    x i32 = match g():", "            case ok(v): v", "    return"],
        );
    });

    test("arms indented by levels are left as levels", () => {
        const source = ["fn f():", "    x i32 = match g():", "        case ok(v): v", "    return"];
        assert.deepEqual(format(source), source);
    });
});

describe("formatter: blank lines", () => {
    function format(lines: string[]): string[] {
        return formatDocument(lines.join("\n")).split("\n").slice(0, -1);
    }

    test("one blank line between top-level functions, none at the start or end", () => {
        assert.deepEqual(format(["", "fn a():", "    return", "fn b():", "    return", "", ""]), [
            "fn a():",
            "    return",
            "",
            "fn b():",
            "    return",
        ]);
    });

    test("runs of blank lines collapse to one", () => {
        assert.deepEqual(format(["fn a():", "    x i32 = 1", "", "", "", "    return x"]), [
            "fn a():",
            "    x i32 = 1",
            "",
            "    return x",
        ]);
    });

    test("consecutive use and proto lines stay together, other groups are separated", () => {
        assert.deepEqual(format(['use "a"', 'use "b"', "proto exit(code i32)", "fn main() i32:", "    return 0"]), [
            'use "a"',
            'use "b"',
            "",
            "proto exit(code i32)",
            "",
            "fn main() i32:",
            "    return 0",
        ]);
    });

    test("a comment right above a function stays with it", () => {
        assert.deepEqual(format(["fn a():", "    return", "// b does nothing", "fn b():", "    return"]), [
            "fn a():",
            "    return",
            "",
            "// b does nothing",
            "fn b():",
            "    return",
        ]);
    });

    test("a struct after a function gets its blank line", () => {
        assert.deepEqual(format(["fn a():", "    return", "struct User:", "    a i32"]), [
            "fn a():",
            "    return",
            "",
            "struct User:",
            "    a i32",
        ]);
    });

    test("multi-line block comments are kept exactly", () => {
        const source = "/*  keep\n  this   as is\n*/\nfn main() i32:\n    return 0\n";
        assert.equal(formatDocument(source), source);
    });

    test("a block comment opening with /*/ runs to its real */", () => {
        const source = "/*/ opens with slash star slash\n   and goes on until here */\nfn main() i32:\n    return 5\n";
        assert.equal(formatDocument(source), source);
    });

    test("number literals stay whole: exponents and suffixes", () => {
        const source = "fn main() i32:\n    y f64 = 1_2e1_0\n    u u32 = 1_000u\n    v u32 = 1 000u\n    h f16 = 1.5f16\n    return 0\n";
        assert.equal(formatDocument(source), source);
    });

    test("a tab is one indent level, as the compiler reads it", () => {
        const source = "fn main() i32:\n\tif 1 > 0:\n\t\treturn 1\n\treturn 0\n";
        assert.equal(formatDocument(source), "fn main() i32:\n    if 1 > 0:\n        return 1\n    return 0\n");
    });

    test("CRLF line endings are kept", () => {
        assert.equal(formatDocument("fn main() i32:\r\n  return 0\r\n"), "fn main() i32:\r\n    return 0\r\n");
    });

    test("an empty document stays empty", () => {
        assert.equal(formatDocument(""), "");
    });
});

describe("formatter: on every recorded program", () => {
    const programs = recordedPrograms();

    test("there are recorded programs", () => {
        assert.ok(programs.length > 0);
    });

    test("formatting twice changes nothing more", () => {
        for (const { label, source } of programs) {
            const once = formatDocument(source);
            assert.equal(formatDocument(once), once, label);
        }
    });

    // the IR the compiler writes for `source`, or undefined when it doesn't compile
    function compile(source: string): string | undefined {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ura-format-"));
        try {
            fs.writeFileSync(path.join(dir, "input.ura"), source);
            const env = { ...process.env, URA_LIB: path.join(REPO, "projects", "ura-lib") };
            const run = spawnSync(COMPILER, ["input.ura", "-oll"], { cwd: dir, env, timeout: 10_000, stdio: "ignore" });
            const ir = path.join(dir, "input.ll");
            return run.status === 0 && fs.existsSync(ir) ? fs.readFileSync(ir, "utf8") : undefined;
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    }

    test("the compiler produces the same IR before and after formatting", { skip: !fs.existsSync(COMPILER) }, () => {
        let compared = 0;
        for (const { label, source } of programs) {
            const formatted = formatDocument(source);
            const lines = (text: string) => text.split("\n").length;
            if (/ura::line|\bassert\s*\(|\bpanic\s*\(|@run\b|@thread\b/.test(source) && lines(formatted) !== lines(source)) {
                continue; // line numbers are compiled in (assert, @run job names): a blank line added by the formatter moves them, by design
            }
            const before = compile(source);
            if (before === undefined) {
                continue; // the current compiler doesn't support this program yet
            }
            assert.equal(compile(formatted), before, label);
            compared++;
        }
        assert.ok(compared > 0, "no recorded program compiled, nothing was compared");
    });
});
