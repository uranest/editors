#!/usr/bin/env node
// Generate derived editor files from syntaxes/ura.tmLanguage.json
// and pack ura-editors.tar.gz / ura-editors.zip.

import { mkdirSync, readFileSync, writeFileSync, cpSync, rmSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const grammar = JSON.parse(readFileSync(join(root, "syntaxes/ura.tmLanguage.json"), "utf8"));

function xmlEscape(text) {
    return String(text)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
}

function plistValue(value) {
    if (Array.isArray(value)) {
        return `<array>\n${value.map(plistValue).join("\n")}\n</array>`;
    }
    if (value && typeof value === "object") {
        const keys = Object.keys(value);
        return `<dict>\n${keys.map((key) => `<key>${xmlEscape(key)}</key>\n${plistValue(value[key])}`).join("\n")}\n</dict>`;
    }
    return `<string>${xmlEscape(value)}</string>`;
}

function writePlist(path, value) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
${plistValue(value)}
</plist>
`);
}

function wordsFromMatch(match) {
    const found = [];
    const group = match.match(/\(([^)]+)\)/g) || [];
    for (const part of group) {
        for (const word of part.slice(1, -1).split("|")) {
            if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(word)) found.push(word);
        }
    }
    return found;
}

const keywords = new Set();
const types = new Set();
const walk = (node) => {
    if (!node || typeof node !== "object") return;
    if (typeof node.match === "string") {
        const words = wordsFromMatch(node.match);
        if ((node.name || "").includes("type") || (node.name || "").includes("primitive")) {
            words.forEach((word) => types.add(word));
        } else {
            words.forEach((word) => keywords.add(word));
        }
    }
    for (const value of Object.values(node)) {
        if (Array.isArray(value)) value.forEach(walk);
        else walk(value);
    }
};
walk(grammar);

writePlist(join(root, "sublime/Ura.tmLanguage"), grammar);

const bundle = join(root, "jetbrains/ura.tmbundle");
rmSync(bundle, { recursive: true, force: true });
mkdirSync(join(bundle, "Syntaxes"), { recursive: true });
writePlist(join(bundle, "Syntaxes/ura.tmLanguage"), grammar);
writeFileSync(join(bundle, "info.plist"), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>name</key><string>Ura</string>
  <key>scopeName</key><string>source.ura</string>
  <key>fileTypes</key>
  <array><string>ura</string></array>
</dict>
</plist>
`);

const vs = join(root, "visual-studio");
mkdirSync(vs, { recursive: true });
writeFileSync(join(vs, "ura.tmLanguage.json"), JSON.stringify(grammar, null, 2) + "\n");
cpSync(join(root, "language-configuration.json"), join(vs, "language-configuration.json"));

const keywordList = [...keywords].sort().join(" ");
const typeList = [...types].sort().join(" ");
writeFileSync(join(root, "kate/ura.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE language SYSTEM "language.dtd">
<language name="Ura" version="1" kateversion="5.0" section="Sources" extensions="*.ura;ura.lock" mimetype="text/x-ura" casesensitive="1">
  <highlighting>
    <list name="keywords">${[...keywords].sort().map((word) => `<item>${xmlEscape(word)}</item>`).join("")}</list>
    <list name="types">${[...types].sort().map((word) => `<item>${xmlEscape(word)}</item>`).join("")}</list>
    <contexts>
      <context name="Normal" attribute="Normal Text" lineEndContext="#stay">
        <DetectSpaces />
        <keyword attribute="Keyword" context="#stay" String="keywords" />
        <keyword attribute="Data Type" context="#stay" String="types" />
        <HlCStringChar attribute="String" context="#stay" />
        <DetectChar attribute="String" context="String" char="&quot;" />
        <Detect2Chars attribute="Comment" context="Comment" char="/" char1="/" />
        <Detect2Chars attribute="Comment" context="BlockComment" char="/" char1="*" />
        <Float attribute="Float" context="#stay" />
        <Int attribute="Decimal" context="#stay" />
      </context>
      <context name="String" attribute="String" lineEndContext="#pop">
        <DetectChar attribute="String" context="#pop" char="&quot;" />
        <HlCStringChar attribute="String" context="#stay" />
      </context>
      <context name="Comment" attribute="Comment" lineEndContext="#pop" />
      <context name="BlockComment" attribute="Comment" lineEndContext="#stay">
        <Detect2Chars attribute="Comment" context="#pop" char="*" char1="/" />
      </context>
    </contexts>
    <itemDatas>
      <itemData name="Normal Text" defStyleNum="dsNormal" />
      <itemData name="Keyword" defStyleNum="dsKeyword" />
      <itemData name="Data Type" defStyleNum="dsDataType" />
      <itemData name="String" defStyleNum="dsString" />
      <itemData name="Comment" defStyleNum="dsComment" />
      <itemData name="Decimal" defStyleNum="dsDecVal" />
      <itemData name="Float" defStyleNum="dsFloat" />
    </itemDatas>
  </highlighting>
  <general>
    <comments>
      <comment name="singleLine" start="//" />
      <comment name="multiLine" start="/*" end="*/" />
    </comments>
    <keywords casesensitive="1" />
  </general>
</language>
`);

writeFileSync(join(root, "notepad++/ura.udl.xml"), `<?xml version="1.0" encoding="UTF-8" ?>
<NotepadPlus>
    <UserLang name="Ura" ext="ura" udlVersion="2.1">
        <Settings>
            <Global caseIgnored="no" allowFoldOfComments="yes" foldCompact="no" forcePureLC="0" decimalSeparator="0" />
            <Prefix Keywords1="no" Keywords2="no" Keywords3="no" Keywords4="no" Keywords5="no" Keywords6="no" Keywords7="no" Keywords8="no" />
        </Settings>
        <KeywordLists>
            <Keywords name="Comments">00// 01 02 03/* 04*/</Keywords>
            <Keywords name="Numbers, prefix1"></Keywords>
            <Keywords name="Numbers, prefix2"></Keywords>
            <Keywords name="Numbers, extras1"></Keywords>
            <Keywords name="Numbers, extras2"></Keywords>
            <Keywords name="Numbers, suffix1"></Keywords>
            <Keywords name="Numbers, suffix2"></Keywords>
            <Keywords name="Numbers, range"></Keywords>
            <Keywords name="Operators1">+ - * / % = == != &lt; &gt; &lt;= &gt;= &amp; | ^ ~ ! ?</Keywords>
            <Keywords name="Operators2"></Keywords>
            <Keywords name="Folders in code1, open"></Keywords>
            <Keywords name="Folders in code1, middle"></Keywords>
            <Keywords name="Folders in code1, close"></Keywords>
            <Keywords name="Folders in code2, open"></Keywords>
            <Keywords name="Folders in code2, middle"></Keywords>
            <Keywords name="Folders in code2, close"></Keywords>
            <Keywords name="Folders in comment, open"></Keywords>
            <Keywords name="Folders in comment, middle"></Keywords>
            <Keywords name="Folders in comment, close"></Keywords>
            <Keywords name="Keywords1">${xmlEscape(keywordList)}</Keywords>
            <Keywords name="Keywords2">${xmlEscape(typeList)}</Keywords>
            <Keywords name="Keywords3">True False</Keywords>
            <Keywords name="Keywords4">sizeof typeof assert clean isZero memory_alloc memory_copy memory_free</Keywords>
            <Keywords name="Keywords5"></Keywords>
            <Keywords name="Keywords6"></Keywords>
            <Keywords name="Keywords7"></Keywords>
            <Keywords name="Keywords8"></Keywords>
            <Keywords name="Delimiters">00&quot; 01 02&quot; 03 04 05 06 07 08 09 10 11 12 13 14 15 16 17 18 19 20 21 22 23</Keywords>
        </KeywordLists>
        <Styles>
            <WordsStyle name="DEFAULT" fgColor="000000" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="COMMENTS" fgColor="008000" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="LINE COMMENTS" fgColor="008000" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="NUMBERS" fgColor="FF8000" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="KEYWORDS1" fgColor="0000FF" bgColor="FFFFFF" fontName="" fontStyle="1" nesting="0" />
            <WordsStyle name="KEYWORDS2" fgColor="0080FF" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="KEYWORDS3" fgColor="8000FF" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="KEYWORDS4" fgColor="008080" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="KEYWORDS5" fgColor="000000" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="KEYWORDS6" fgColor="000000" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="KEYWORDS7" fgColor="000000" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="KEYWORDS8" fgColor="000000" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="OPERATORS" fgColor="000000" bgColor="FFFFFF" fontName="" fontStyle="1" nesting="0" />
            <WordsStyle name="FOLDER IN CODE1" fgColor="000000" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="FOLDER IN CODE2" fgColor="000000" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="FOLDER IN COMMENT" fgColor="000000" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="DELIMITERS1" fgColor="808080" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="DELIMITERS2" fgColor="000000" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="DELIMITERS3" fgColor="000000" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="DELIMITERS4" fgColor="000000" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="DELIMITERS5" fgColor="000000" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="DELIMITERS6" fgColor="000000" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="DELIMITERS7" fgColor="000000" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
            <WordsStyle name="DELIMITERS8" fgColor="000000" bgColor="FFFFFF" fontName="" fontStyle="0" nesting="0" />
        </Styles>
    </UserLang>
</NotepadPlus>
`);

const stage = join(root, ".pack");
rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
const payload = [
    "install.sh", "install.ps1", "README.md", "LICENSE",
    "vim", "nvim", "emacs", "lsp", "vscode",
    "helix", "zed", "sublime", "jetbrains", "kate", "nano",
    "notepad++", "visual-studio", "syntaxes", "tree-sitter-ura",
];
for (const name of payload) {
    const from = join(root, name);
    if (existsSync(from)) cpSync(from, join(stage, name), { recursive: true });
}
execFileSync("tar", ["-czf", join(root, "ura-editors.tar.gz"), "-C", stage, "."]);
execFileSync("python3", ["-c", `
import os, zipfile
root = ${JSON.stringify(stage)}
out = ${JSON.stringify(join(root, "ura-editors.zip"))}
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for dirpath, _, files in os.walk(root):
        for name in files:
            path = os.path.join(dirpath, name)
            z.write(path, os.path.relpath(path, root))
`]);
rmSync(stage, { recursive: true, force: true });
console.log("generated editor files and archives");
