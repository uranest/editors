// The words the language knows. Keep these lists in sync with the tables in
// ura-lang's src/main.c (keywords[], builtins[]) and with syntaxes/ura.tmLanguage.json.

export const CONTROL = [
    "if", "elif", "else", "while", "for", "in", "break", "continue", "return",
    "match", "case", "default",
];
export const LOGICAL = ["and", "or", "not", "is", "as"];
// `type` is soft (cstd param names): highlight via tmLanguage `type Name =` only.
export const DECLARATION = ["fn", "proto", "struct", "enum", "spec", "mod", "template", "operator", "pub", "from"];
export const IMPORT = ["use", "link"];
export const TYPES = [
    "bool", "i1", "char", "unic", "i8", "i16", "i32", "i64", "i128", "i256",
    "u8", "u16", "u32", "u64", "u128", "u256", "f16", "f32", "f64", "f80", "f128", "void",
];
export const CONSTANTS = ["True", "False"];

// `@` directives. Keep in sync with syntaxes/ura.tmLanguage.json `#directives`.
export interface Directive {
    name: string;
    insert: string;
    doc: string;
}

export const DIRECTIVES: Directive[] = [
    { name: "@heap", insert: "@heap ${1:pool}:\n${2}\n@end", doc: "Push a Heap as alloc.current until @end." },
    { name: "@run", insert: "@run ${1:pool}:\n${2}\n@end", doc: "Submit the body as a Pool job until @end." },
    { name: "@if", insert: "@if ${1:os == \"linux\"}:\n${2}\n@end", doc: "Keep the block until @end when the compile-time condition is true." },
    { name: "@elif", insert: "@elif ${1:condition}:", doc: "Another branch of `@if` (same `@end`)." },
    { name: "@else", insert: "@else:", doc: "The last branch of `@if` (same `@end`)." },
    { name: "@end", insert: "@end", doc: "Close an `@if` / `@heap` / `@run` region (indent not required)." },
    { name: "@error", insert: "@error \"${1:message}\"", doc: "Stop the compile with a message." },
];

// Built-ins written like calls. They are soft keywords: after `.` or `::`
// (`p.clean()`, `fn clean()`) the same word is a plain name.
export interface Builtin {
    name: string;
    params: string[];
    returns: string;
    doc: string;
}

export const BUILTINS: Builtin[] = [
    { name: "sizeof", params: ["x"], returns: "u64", doc: "The size in bytes of a type or a value." },
    { name: "typeof", params: ["x"], returns: "char[]", doc: "The type name of a value, as text." },
    { name: "assert", params: ["cond"], returns: "void", doc: "Stops when `cond` is false. Optional message: `assert(cond, \"why\")`." },
    { name: "clean", params: ["x"], returns: "void", doc: "Runs `operator clean` on `x` now instead of at the end of its block." },
    { name: "isZero", params: ["x"], returns: "bool", doc: "True when every byte of `x` is zero." },
    { name: "memory_alloc", params: ["bytes"], returns: "i8[]", doc: "Allocates `bytes` zeroed bytes on the heap." },
    { name: "memory_copy", params: ["dst", "src", "bytes"], returns: "void", doc: "Copies `bytes` bytes from `src` to `dst`." },
    { name: "memory_free", params: ["memory"], returns: "void", doc: "Frees memory from `memory_alloc`." },
];

export function findDirective(name: string): Directive | undefined {
    return DIRECTIVES.find((d) => d.name === name || d.name.slice(1) === name);
}

// Words that can never be a variable or function name. `self` is not one:
// it is the implicit first parameter of a method.
export const RESERVED = new Set<string>([...CONTROL, ...LOGICAL, ...DECLARATION, ...IMPORT, ...TYPES, ...CONSTANTS]);

export function findBuiltin(name: string): Builtin | undefined {
    return BUILTINS.find((b) => b.name === name);
}

export function builtinSignature(builtin: Builtin): string {
    return `${builtin.name}(${builtin.params.join(", ")}) ${builtin.returns}`;
}
