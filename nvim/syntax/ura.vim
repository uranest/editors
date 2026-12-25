" Vim syntax for Ura.
" Rules follow syntaxes/ura.tmLanguage.json, which is what VS Code uses.
" Keep the word lists in sync with that file, server/src/core/keywords.ts,
" and the compiler tables in src/c/main.c.

if exists("b:current_syntax")
  finish
endif

syntax case match

" Comments. VS Code: // to end of line, and /* */.
syntax keyword uraTodo TODO FIXME XXX contained
syntax region uraComment start="//" end="$" contains=uraTodo
syntax region uraBlockComment start="/\*" end="\*/" contains=uraTodo

" Escapes. VS Code accepts \n \t \r \b \f \v \a \e \0 \? \{ \} \\ \" \'.
syntax match uraEscape /\\[ntrbfvae0?{}\\"']/ contained
syntax match uraBadEscape /\\./ contained

" $"...{expr}..."  The braces hold Ura code, same as the VS Code grammar.
syntax region uraInterp matchgroup=uraInterpDelim start=/\\\@<!{/ end=/}/ contained contains=TOP
syntax region uraFormatString matchgroup=uraFormat start=/$"/ end=/"/ skip=/\\"/ contains=uraEscape,uraBadEscape,uraInterp
syntax region uraString start=/"/ end=/"/ skip=/\\"/ contains=uraEscape,uraBadEscape
syntax region uraChar start=/'/ end=/'/ skip=/\\'/ contains=uraEscape,uraBadEscape

" Directives.
syntax match uraDirective /@\%(if\|elif\|else\|end\|error\|name\|version\|main\|entry\|script\|cmd\|dep\|url\|path\|heap\|run\)\>/
syntax match uraInstalled /\<installed\ze\s*(/

" Declarations. `type` is a keyword only in `type Name =`.
syntax match uraDecl /\<\%(fn\|proto\|struct\|enum\|spec\|mod\|template\|operator\|pub\|from\)\>/
syntax match uraTypeKw /\<type\ze\s\+[A-Za-z_][A-Za-z0-9_]*\s*=/
syntax match uraImport /\<\%(use\|link\)\>/
syntax match uraFunction /\<\%(fn\|proto\)\s\+\zs[A-Za-z_][A-Za-z0-9_]*\>/
syntax match uraStruct /\<\%(struct\|enum\|spec\|mod\)\s\+\zs[A-Za-z_][A-Za-z0-9_]*\>/
syntax match uraTypeNameDecl /\<type\s\+\zs[A-Za-z_][A-Za-z0-9_]*\ze\s*=/
syntax match uraOperatorName /\<operator\s*\zs[^[:space:](]\+\ze\s*(/

" Keywords, types, constants.
syntax keyword uraKeyword if elif else while for in break continue return match case default
syntax keyword uraWordOp and or not is as
syntax keyword uraType bool i1 char unic i8 i16 i32 i64 i128 i256 u8 u16 u32 u64 u128 u256 f16 f32 f64 f80 f128 void
syntax keyword uraBoolean True False
syntax keyword uraSelf self
syntax match uraUraVar /\<ura::\%(line\|filename\|function\|argc\|argv\)\>/

" Names. Scope first, then calls, then types, then members.
syntax match uraScope /\<[A-Za-z_][A-Za-z0-9_]*\ze\s*::/
syntax match uraCall /\<[A-Za-z_][A-Za-z0-9_]*\ze\s*\%(<[^()]*>\)\?\s*(/

" Built-ins only as calls, and not after . or ::. Defined after calls so they win.
syntax match uraBuiltin /\m\%([.:]\)\@<!\<\%(sizeof\|typeof\|assert\|clean\|isZero\|memory_alloc\|memory_copy\|memory_free\)\>\ze\s*(/
syntax match uraConstant /\<[A-Z][A-Z0-9_]\+\>/
syntax match uraTypeName /\<[A-Z][A-Za-z0-9_]*\>/
syntax match uraMember /\.\s*\zs[A-Za-z_][A-Za-z0-9_]*\>\(\s*\%(<[^()]*>\)\?\s*(\)\@!/

" Numbers, including _ and a thousands space.
syntax match uraFloat /\<\d\%(_\?\d\)*\%( \d\{3}\)*\%(\.\d\%(_\?\d\)*\%( \d\{3}\)*\)\?\%([eE][+-]\?\d\%(_\?\d\)*\)\?f\%(16\|32\|64\|80\|128\)\?\>/
syntax match uraFloat /\<\d\%(_\?\d\)*\%( \d\{3}\)*\%(\.\d\%(_\?\d\)*\%( \d\{3}\)*\([eE][+-]\?\d\%(_\?\d\)*\)\?\|[eE][+-]\?\d\%(_\?\d\)*\)\>/
syntax match uraBadUnsigned /\<\d\%(_\?\d\)*\%( \d\{3}\)*u\>/
syntax match uraNumber /\<\d\%(_\?\d\)*\%( \d\{3}\)*\>/

" Reference marker, then the other operators.
syntax match uraRef /\m\%(\w\|[\])&]\)\@<!&\ze[A-Za-z_&(]/
syntax match uraOperator /\.\.\.\|+=\|-=\|\*=\|\/=\|%=\|<<=\|>>=\|&=\||=\|\^=\|==\|!=\|<=\|>=\|&&\|||\|<<\|>>\|+\|-\|\*\|\/\|%\|=\||\|&\|\^\|\~\|!\|<\|>\|\?/

highlight default link uraComment Comment
highlight default link uraBlockComment Comment
highlight default link uraTodo Todo
highlight default link uraEscape SpecialChar
highlight default link uraBadEscape Error
highlight default link uraFormat Special
highlight default link uraFormatString String
highlight default link uraString String
highlight default link uraChar Character
highlight default link uraInterp Normal
highlight default link uraInterpDelim Delimiter
highlight default link uraDirective PreProc
highlight default link uraInstalled Function
highlight default link uraDecl Define
highlight default link uraTypeKw Define
highlight default link uraImport Include
highlight default link uraFunction Function
highlight default link uraStruct Structure
highlight default link uraTypeNameDecl Type
highlight default link uraOperatorName Function
highlight default link uraKeyword Keyword
highlight default link uraWordOp Keyword
highlight default link uraType Type
highlight default link uraBoolean Boolean
highlight default link uraSelf Identifier
highlight default link uraUraVar Identifier
highlight default link uraBuiltin Function
highlight default link uraScope Type
highlight default link uraCall Function
highlight default link uraConstant Constant
highlight default link uraTypeName Type
highlight default link uraMember Identifier
highlight default link uraFloat Float
highlight default link uraNumber Number
highlight default link uraBadUnsigned Error
highlight default link uraRef Operator
highlight default link uraOperator Operator

let b:current_syntax = "ura"
