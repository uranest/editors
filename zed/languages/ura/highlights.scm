; Highlights for Ura. Keep word lists in sync with syntaxes/ura.tmLanguage.json.

(comment) @comment

(string) @string
(format_string) @string
(char) @string
(escape) @string.escape
(interpolation) @embedded

(number) @number
(boolean) @boolean
(primitive_type) @type.builtin
(identifier) @variable

((identifier) @type
 (#match? @type "^[A-Z]"))

(function_definition name: (identifier) @function)
(proto_declaration name: (identifier) @function)
(operator_definition name: (identifier) @function)
(call function: (identifier) @function.call)
(call function: (scoped_identifier (identifier) @function.call .))
(call function: (member (identifier) @function.method .))

(struct_definition name: (identifier) @type)
(spec_definition name: (identifier) @type)
(enum_definition name: (identifier) @type)
(module_definition name: (identifier) @module)
(type_alias name: (identifier) @type)
(generic_type (identifier) @type)

[
  "fn" "proto" "struct" "enum" "spec" "mod" "template" "operator" "pub" "from" "use" "link" "type"
] @keyword

[
  "if" "elif" "else" "while" "for" "in" "break" "continue" "return" "match" "case" "default"
] @keyword

[
  "and" "or" "not" "is" "as"
] @keyword.operator

(directive) @keyword.directive

[
  "+" "-" "*" "/" "%" "=" "+=" "-=" "*=" "/=" "%="
  "==" "!=" "<" ">" "<=" ">=" "<<" ">>" "&" "|" "^" "~" "&&" "||" "!" "?"
] @operator

["(" ")" "[" "]" "{" "}"] @punctuation.bracket
["," ":" "." "::"] @punctuation.delimiter
