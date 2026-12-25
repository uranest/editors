// The ura formatter. Pure: text in, text out.
//
// It never changes what a program means:
// - indentation keeps the compiler's levels (main.c tokenize: a level is 4
//   whitespace characters at the start of a line, rounded up; a tab counts as 1),
//   and the `case` arms of a `x T = match ...:` stay lined up under `match`,
// - inside a line only the spaces between tokens change; strings, characters
//   and comments are copied as they are,
// - a line with a character the formatter doesn't know keeps its spacing.

import { RESERVED } from "./keywords";

const TAB = 4;

type Kind = "word" | "number" | "string" | "operator" | "open" | "close" | "comma" | "colon" | "dot" | "comment" | "other";

interface Token {
    kind: Kind;
    text: string;
    space?: string; // a `//` comment: the spaces written before it
    before: string; // the whitespace written before the token
}

// Longest first, so `+=` wins over `+`, `<<=` over `<<` and `...` over `.`.
const OPERATORS = [
    "...", "<<=", ">>=", "::", "==", "!=", "<=", ">=", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=",
    "&&", "||", "<<", ">>", "+", "-", "*", "/", "%", "<", ">", "=", "&", "|", "^", "!", "~", "?",
];
// Operators written right against what follows them.
const PREFIX = new Set(["&", "!", "~"]);
// After these a `-` is a sign, not a subtraction.
const SIGN_AFTER_WORDS = new Set(["return", "and", "or", "not", "is", "if", "elif", "while", "case", "in", "throw"]);
// A template's type list written right after a name: `Array<i32>`, `new<T>`,
// `Map<K, V>`, `Array<Array<i32>>`. Spaces only after commas, so `a<b and c>d`
// stays a comparison.
const GENERIC = /^<(?:[\w&[\]:<>]|,\s*)+>/;

// The leading whitespace of `line` as a number of compiler levels.
export function levelOf(line: string): number {
    // the compiler reads a tab as TAB spaces
    const lead = line.slice(0, line.length - line.trimStart().length);
    const width = lead.replace(/\t/g, " ".repeat(TAB)).length;
    return Math.ceil(width / TAB);
}

function scanQuoted(text: string, start: number): number {
    const quote = text[start];
    let i = start + 1;
    while (i < text.length && text[i] !== quote) {
        i += text[i] === "\\" ? 2 : 1;
    }
    return Math.min(i + 1, text.length);
}

// `$"a {f("b")} c"`: the end of an interpolated string that starts at `start`
// (the `$`). Inside `{ }` the code may hold strings of its own, so a `"` there
// does not end it.
function scanInterpolated(text: string, start: number): number {
    let i = start + 2;
    let depth = 0;
    while (i < text.length) {
        const c = text[i];
        if (c === "\\") {
            i += 2;
            continue;
        }
        if (depth === 0) {
            if (c === '"') {
                return i + 1;
            }
            if (c === "{") {
                depth++;
            }
            i++;
            continue;
        }
        if (c === '"' || c === "'") {
            i = scanQuoted(text, i);
            continue;
        }
        if (c === "$" && text[i + 1] === '"') {
            i = scanInterpolated(text, i);
            continue;
        }
        if (c === "{") {
            depth++;
        } else if (c === "}") {
            depth--;
        }
        i++;
    }
    return text.length;
}

// The tokens of one line's code (no leading whitespace), or undefined when the
// line holds something the formatter doesn't know.
function tokenize(code: string): Token[] | undefined {
    const tokens: Token[] = [];
    let i = 0;
    let before = "";
    const push = (token: Omit<Token, "before">): void => {
        tokens.push({ ...token, before });
        before = "";
    };
    while (i < code.length) {
        const c = code[i] ?? "";
        if (c === " " || c === "\t") {
            before += c;
            i++;
            continue;
        }
        const rest = code.slice(i);
        if (rest.startsWith("//")) {
            const space = /[ \t]*$/.exec(code.slice(0, i))?.[0] ?? "";
            push({ kind: "comment", text: rest.trimEnd(), space });
            break;
        }
        if (rest.startsWith("/*")) {
            const end = code.indexOf("*/", i + 2);
            if (end < 0) {
                return undefined; // a block comment continues on the next lines
            }
            push({ kind: "comment", text: code.slice(i, end + 2) });
            i = end + 2;
            continue;
        }
        if (c === "$" && code[i + 1] === '"') {
            const end = scanInterpolated(code, i);
            push({ kind: "string", text: code.slice(i, end) });
            i = end;
            continue;
        }
        if (c === '"' || c === "'") {
            const end = scanQuoted(code, i);
            push({ kind: "string", text: code.slice(i, end) });
            i = end;
            continue;
        }
        // as the compiler reads it: 1_000.000_5  1 000.5  1_2e1_0  1_000u  1.5f16
        const number = /^\d(?:_?\d)*(?: \d{3}(?!\d))*(?:\.\d(?:_?\d)*(?: \d{3}(?!\d))*)?(?:[eE][+-]?\d(?:_?\d)*(?: \d{3}(?!\d))*)?u?(?:f\d*)?/.exec(rest);
        if (number) {
            push({ kind: "number", text: number[0] });
            i += number[0].length;
            continue;
        }
        const word = /^[A-Za-z_@$][\w]*/.exec(rest);
        if (word) {
            // `Array<i32>` is one word, its comma spaces made one each
            const generic = GENERIC.exec(code.slice(i + word[0].length))?.[0] ?? "";
            push({ kind: "word", text: word[0] + generic.replace(/,\s*/g, ", ") });
            i += word[0].length + generic.length;
            continue;
        }
        const operator = OPERATORS.find((op) => rest.startsWith(op));
        if (operator) {
            push({ kind: operator === "..." ? "word" : "operator", text: operator });
            i += operator.length;
            continue;
        }
        const single: Partial<Record<string, Kind>> = {
            "(": "open",
            "[": "open",
            "{": "open",
            ")": "close",
            "]": "close",
            "}": "close",
            ",": "comma",
            ":": "colon",
            ".": "dot",
        };
        const kind = single[c];
        if (!kind) {
            return undefined;
        }
        push({ kind, text: c });
        i++;
    }
    return tokens;
}

// Whether the operator at `index` is a prefix (sign, `&a`, `&i32`, `!x`).
function isPrefix(tokens: Token[], index: number): boolean {
    const token = tokens[index];
    if (!token || token.kind !== "operator") {
        return false;
    }
    if (PREFIX.has(token.text)) {
        return true;
    }
    if (token.text !== "-") {
        return false;
    }
    const prev = tokens[index - 1];
    return (
        prev === undefined ||
        prev.kind === "operator" ||
        prev.kind === "open" ||
        prev.kind === "comma" ||
        prev.kind === "colon" ||
        (prev.kind === "word" && SIGN_AFTER_WORDS.has(prev.text))
    );
}

// The space written between tokens[index - 1] and tokens[index]. Binary
// operators and words get the default: one space.
function gap(tokens: Token[], index: number): string {
    const prev = tokens[index - 1];
    const next = tokens[index];
    if (!prev || !next) {
        return "";
    }
    if (next.kind === "comment") {
        // two spaces or more line comments up in a column: keep them
        const space = next.space ?? "";
        return space.length >= 2 ? space : " ";
    }
    // `operator +(`, `operator [](`: one space after `operator`, none before `(`
    if (prev.text === "operator") {
        return " ";
    }
    // `operator +(` is tight; `operator = (` keeps the space it was written with
    if (tokens[index - 2]?.text === "operator" && next.text === "(") {
        return next.before === "" ? "" : " ";
    }
    // struct values: `{ x: 1, y: 2 }`; an empty one is `{}`
    if (next.text === "}") {
        return prev.text === "{" ? "" : " ";
    }
    if (prev.text === "{") {
        return " ";
    }
    if (next.kind === "comma" || next.kind === "colon" || next.kind === "close") {
        return "";
    }
    // `case fail(e):   return x` lines up with the arms around it: keep two spaces or more
    if (prev.kind === "colon" && next.before.length >= 2) {
        return next.before;
    }
    if (prev.kind === "comma" || prev.kind === "colon") {
        return " ";
    }
    if (prev.kind === "open") {
        return "";
    }
    if (prev.kind === "dot" || next.kind === "dot" || prev.text === "::" || next.text === "::") {
        return "";
    }
    if (isPrefix(tokens, index - 1)) {
        return "";
    }
    if (next.kind === "open") {
        // calls, indexes and types (`f(`, `a[`, `i8[]`) are tight; `return (`, `= [` are not
        const tight = (prev.kind === "word" && !SIGN_AFTER_WORDS.has(prev.text)) || prev.kind === "close";
        return tight ? "" : " ";
    }
    return " ";
}

// One line's code with the spaces between tokens rewritten; undefined when the
// line must be kept as written.
function formatCode(code: string): string | undefined {
    const tokens = tokenize(code);
    if (!tokens) {
        return undefined;
    }
    // a declaration keeps the spaces between its name and its type, so
    // aligned columns (`WIDTH   i32 = 400`) stay aligned
    const aligned = /^([A-Za-z_]\w*)( {2,})[&A-Za-z_]/.exec(code);
    const keepGap = aligned && !RESERVED.has(aligned[1] ?? "") ? aligned[2] : undefined;
    let out = "";
    tokens.forEach((token, index) => {
        out += (index === 1 && keepGap !== undefined ? keepGap : gap(tokens, index)) + token.text;
    });
    return out;
}

// One line: indentation by level, then the code.
export function formatLine(line: string): string {
    const code = line.trim();
    if (code === "") {
        return "";
    }
    const indent = " ".repeat(levelOf(line) * TAB);
    return indent + (formatCode(code) ?? code);
}

type TopKind = "fn" | "struct" | "enum" | "mod" | "template" | "proto" | "use" | "link" | "other";

// Kinds whose consecutive lines stay together: a run of `use` lines, of protos...
const GROUPED = new Set<TopKind>(["use", "link", "proto", "enum"]);

function topKind(line: string): TopKind {
    const word = /^(fn|struct|enum|mod|template|proto|use|link)\b/.exec(line);
    return (word?.[1] as TopKind | undefined) ?? "other";
}

function isComment(line: string): boolean {
    return line.trimStart().startsWith("//");
}

// The whole document: every line formatted, then the blank lines:
// one between top-level fn / struct / enum / mod / template / proto / use groups (a comment right above
// one goes with it), at most one anywhere else, none at the start or the end.
interface FormattedLines {
    lines: string[];
    comment: boolean[]; // line i is a comment (// or part of a /* */ block)
}

// `x T = match f():` followed by arms written under `match` (STYLE.md):
// where `match` sits in the raw and in the formatted header.
interface Aligned {
    rawIndent: number; // header indentation as written
    rawColumn: number; // column of `match` as written
    column: number; // column of `match` once formatted
    caseIndent?: number; // indentation of the first arm as written
}

const MATCH_HEADER = /^(\s*)\S.*?=\s*(match)\b.*:\s*$/;

function matchHeader(raw: string, formatted: string): Aligned | undefined {
    const rawHit = MATCH_HEADER.exec(raw);
    const hit = MATCH_HEADER.exec(formatted);
    if (!rawHit || !hit || raw.includes("\t")) {
        return undefined;
    }
    return {
        rawIndent: rawHit[1]?.length ?? 0,
        rawColumn: raw.search(/=\s*match\b/) + raw.slice(raw.search(/=\s*match\b/)).indexOf("match"),
        column: formatted.search(/=\s*match\b/) + formatted.slice(formatted.search(/=\s*match\b/)).indexOf("match"),
    };
}

// The arms of an aligned match keep lining up under `match` (and their bodies
// keep their offset from the arm); undefined when the line is not one of them.
function alignedLine(raw: string, block: Aligned): string | undefined {
    const indent = raw.length - raw.trimStart().length;
    if (raw.includes("\t") || indent <= block.rawIndent) {
        return undefined;
    }
    if (block.caseIndent === undefined) {
        if (!/^case\b/.test(raw.trimStart()) || indent !== block.rawColumn) {
            return undefined;
        }
        block.caseIndent = indent;
    }
    const offset = indent - block.caseIndent;
    if (offset !== 0 && offset < TAB) {
        return undefined;
    }
    const code = formatLine(raw).trimStart();
    return " ".repeat(block.column + offset) + code;
}

// Every line formatted on its own; lines inside a multi-line block comment
// are kept exactly.
function formatEachLine(input: string[]): FormattedLines {
    const lines: string[] = [];
    const comment: boolean[] = [];
    let inBlock = false;
    let aligned: Aligned | undefined;
    for (const raw of input) {
        if (inBlock) {
            lines.push(raw.trimEnd());
            comment.push(true);
            inBlock = !raw.includes("*/");
            continue;
        }
        const opens = raw.lastIndexOf("/*");
        // "/*/" opens a comment: look for the close after the opening "/*"
        if (opens >= 0 && raw.indexOf("*/", opens + 2) < 0 && !isComment(raw)) {
            lines.push(raw.trimEnd());
            comment.push(raw.trimStart().startsWith("/*"));
            inBlock = true;
            continue;
        }
        if (aligned && raw.trim() !== "") {
            const arm = alignedLine(raw, aligned);
            if (arm !== undefined) {
                lines.push(arm);
                comment.push(isComment(arm));
                continue;
            }
            aligned = undefined;
        }
        const line = formatLine(raw);
        lines.push(line);
        comment.push(isComment(line));
        aligned = matchHeader(raw, line) ?? aligned;
    }
    return { lines, comment };
}

// Lines `first`..`last` (0-based, inclusive) formatted, without touching blank
// lines: what range formatting writes back over those lines.
export function formatLines(source: string, first: number, last: number): string[] {
    return formatEachLine(source.split(/\r?\n/)).lines.slice(first, last + 1);
}

export function formatDocument(source: string): string {
    const eol = source.includes("\r\n") ? "\r\n" : "\n";
    const { lines, comment } = formatEachLine(source.split(/\r?\n/));
    const isCommentAt = (i: number): boolean => comment[i] === true;

    const out: string[] = [];
    let previousTop: TopKind | undefined; // kind of the last top-level line written
    let pendingBlank = false;
    let firstCode = true;
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i] ?? "";
        if (line === "") {
            pendingBlank = !firstCode;
            continue;
        }
        const topLevel = levelOf(line) === 0;
        // a top-level comment block takes the kind of the line it sits on
        let kind: TopKind = "other";
        if (topLevel) {
            let j = i;
            while (j < lines.length && isCommentAt(j)) {
                j++;
            }
            kind = topKind(lines[j] ?? "");
        }
        // a comment right above a top-level line already took the blank line
        const startsGroup = topLevel && kind !== "other" && !isCommentAt(i - 1) && !firstCode;
        if (startsGroup) {
            const sameGroup = GROUPED.has(kind) && previousTop === kind;
            if (!sameGroup || pendingBlank) {
                out.push("");
            }
        } else if (pendingBlank && !firstCode) {
            out.push("");
        }
        out.push(line);
        pendingBlank = false;
        firstCode = false;
        if (topLevel && !isCommentAt(i)) {
            previousTop = topKind(line);
        }
    }
    return out.length === 0 ? "" : out.join(eol) + eol;
}
