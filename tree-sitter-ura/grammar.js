// Tree-sitter grammar for Ura. Blocks open with ':' and indentation.
// Word lists stay in sync with syntaxes/ura.tmLanguage.json.

const PREC = {
    coalesce: 0,
    or: 1,
    and: 2,
    bit_or: 3,
    bit_xor: 4,
    bit_and: 5,
    equality: 6,
    compare: 7,
    shift: 8,
    add: 9,
    mul: 10,
    unary: 11,
    cast: 12,
    call: 13,
    member: 14,
};

module.exports = grammar({
    name: 'ura',

    extras: $ => [
        /[ \t\r\f]/,
        $.comment,
    ],

    externals: $ => [
        $.newline,
        $.indent,
        $.dedent,
    ],

    word: $ => $.identifier,

    conflicts: $ => [
        [$.type, $.primary],
        [$.declaration, $.expression_statement],
        [$._suite, $.expression],
    ],

    rules: {
        source_file: $ => seq(
            repeat($._line),
            repeat($.dedent),
        ),

        _line: $ => choice(
            $.newline,
            seq($._statement, optional($.newline)),
        ),

        comment: $ => token(choice(
            seq('//', /.*/),
            seq('/*', /[^*]*\*+([^/*][^*]*\*+)*/, '/'),
        )),

        _statement: $ => choice(
            $.use_statement,
            $.link_statement,
            $.function_definition,
            $.proto_declaration,
            $.struct_definition,
            $.spec_definition,
            $.enum_definition,
            $.module_definition,
            $.type_alias,
            $.template_definition,
            $.operator_definition,
            $.if_statement,
            $.while_statement,
            $.for_statement,
            $.match_statement,
            $.directive,
            $.return_statement,
            $.break_statement,
            $.continue_statement,
            $.declaration,
            $.assignment,
            $.expression_statement,
        ),

        use_statement: $ => seq('use', $.string),
        link_statement: $ => seq('link', $.string),

        function_definition: $ => seq(
            optional('pub'),
            optional($.template_params),
            'fn',
            field('name', $.identifier),
            $.parameters,
            optional(field('returns', $.type)),
            $._suite,
        ),

        proto_declaration: $ => seq(
            'proto',
            field('name', $.identifier),
            $.parameters,
            optional(field('returns', $.type)),
            optional($._suite),
        ),

        struct_definition: $ => seq(
            optional('pub'),
            'struct',
            field('name', $.identifier),
            optional($.type_args),
            ':',
            $.indent,
            repeat($._line),
            $.dedent,
        ),

        spec_definition: $ => seq(
            optional('pub'),
            'spec',
            field('name', $.identifier),
            ':',
            $.indent,
            repeat($._line),
            $.dedent,
        ),

        enum_definition: $ => seq(
            optional('pub'),
            'enum',
            field('name', $.identifier),
            ':',
            choice(
                seq($.newline, $.indent, repeat($._line), $.dedent),
                seq($.identifier, repeat(seq(',', $.identifier))),
            ),
        ),

        module_definition: $ => seq(
            optional('pub'),
            'mod',
            field('name', $.identifier),
            ':',
            $.indent,
            repeat($._line),
            $.dedent,
        ),

        type_alias: $ => seq('type', field('name', $.identifier), '=', $.type),

        template_definition: $ => seq(
            'template',
            $.template_params,
            ':',
            $.indent,
            repeat($._line),
            $.dedent,
        ),

        template_params: $ => seq('<', $.identifier, repeat(seq(',', $.identifier)), '>'),

        operator_definition: $ => seq(
            optional('pub'),
            'operator',
            field('name', choice($.identifier, $._operator_symbol)),
            $.parameters,
            optional(field('returns', $.type)),
            $._suite,
        ),

        _operator_symbol: $ => choice(
            '+', '-', '*', '/', '%', '=', '==', '!=', '<', '>', '<=', '>=',
            '<<', '>>', '&', '|', '^', '~', '+=', '-=',
        ),

        if_statement: $ => seq(
            'if',
            $.expression,
            $._suite,
            repeat($.elif_clause),
            optional($.else_clause),
        ),
        elif_clause: $ => seq('elif', $.expression, $._suite),
        else_clause: $ => seq('else', $._suite),

        while_statement: $ => seq('while', $.expression, $._suite),

        for_statement: $ => seq(
            'for',
            field('name', $.identifier),
            'in',
            $.expression,
            $._suite,
        ),

        match_statement: $ => seq(
            'match',
            $.expression,
            ':',
            $.indent,
            repeat($.case_clause),
            optional($.default_clause),
            $.dedent,
        ),
        case_clause: $ => seq('case', $.expression, $._suite),
        default_clause: $ => seq('default', $._suite),

        directive: $ => choice(
            seq(
                choice('@if', '@elif', '@else', '@heap', '@run'),
                optional($.expression),
                ':',
                optional($._suite_body),
            ),
            seq(choice('@end', '@error', '@name', '@version', '@main', '@entry', '@script', '@cmd', '@dep', '@url', '@path'), optional($.expression)),
        ),

        _suite: $ => seq(':', $._suite_body),
        _suite_body: $ => choice(
            $._statement,
            seq($.newline, $.indent, repeat1($._line), $.dedent),
        ),

        return_statement: $ => seq('return', optional($.expression)),
        break_statement: $ => 'break',
        continue_statement: $ => 'continue',

        declaration: $ => seq(
            optional('pub'),
            field('name', $.identifier),
            field('type', $.type),
            optional(seq('=', $.expression)),
        ),

        assignment: $ => seq(
            field('left', choice($.expression, $.unpack)),
            field('op', choice('=', '+=', '-=', '*=', '/=', '%=', '<<=', '>>=', '&=', '|=', '^=')),
            field('right', $.expression),
        ),

        unpack: $ => seq('{', $.identifier, repeat(seq(',', $.identifier)), '}'),

        expression_statement: $ => $.expression,

        parameters: $ => seq(
            '(',
            optional(seq(
                $._parameter,
                repeat(seq(',', $._parameter)),
                optional(','),
            )),
            ')',
        ),
        _parameter: $ => choice(
            seq('...', optional($.identifier)),
            seq(optional('&'), $.identifier, optional($.type)),
        ),

        type: $ => choice(
            $.primitive_type,
            $.reference_type,
            $.array_type,
            $.generic_type,
            $.function_type,
            $.identifier,
        ),
        primitive_type: $ => choice(
            'bool', 'i1', 'char', 'unic',
            'i8', 'i16', 'i32', 'i64', 'i128', 'i256',
            'u8', 'u16', 'u32', 'u64', 'u128', 'u256',
            'f16', 'f32', 'f64', 'f80', 'f128', 'void',
        ),
        reference_type: $ => seq('&', $.type),
        array_type: $ => prec.left(seq($.type, '[', ']')),
        generic_type: $ => seq($.identifier, $.type_args),
        type_args: $ => seq('<', $.type, repeat(seq(',', $.type)), '>'),
        function_type: $ => seq('fn', '(', optional(seq($.type, repeat(seq(',', $.type)))), ')', optional($.type)),

        expression: $ => choice(
            $.binary_expression,
            $.unary_expression,
            $.cast_expression,
            $.call,
            $.member,
            $.index,
            $.if_expression,
            $.match_expression,
            $.primary,
        ),

        primary: $ => choice(
            $.identifier,
            $.scoped_identifier,
            $.number,
            $.string,
            $.format_string,
            $.char,
            $.boolean,
            $.array,
            $.struct_literal,
            $.paren_expression,
            'self',
        ),

        paren_expression: $ => seq('(', $.expression, ')'),

        scoped_identifier: $ => prec.left(seq(
            choice($.identifier, $.scoped_identifier),
            '::',
            $.identifier,
        )),

        member: $ => prec.left(PREC.member, seq($.expression, '.', $.identifier)),
        index: $ => prec.left(PREC.member, seq($.expression, '[', $.expression, ']')),

        call: $ => prec(PREC.call, seq(
            field('function', choice($.identifier, $.scoped_identifier, $.member, $.call)),
            optional($.type_args),
            '(',
            optional(seq($.expression, repeat(seq(',', $.expression)), optional(','))),
            ')',
            optional($._suite),
        )),

        cast_expression: $ => prec.left(PREC.cast, seq($.expression, 'as', $.type)),

        unary_expression: $ => prec(PREC.unary, seq(
            choice('not', '-', '!', '~', '&'),
            $.expression,
        )),

        binary_expression: $ => {
            const table = [
                [PREC.coalesce, '?'],
                [PREC.or, choice('or', '||')],
                [PREC.and, choice('and', '&&')],
                [PREC.bit_or, '|'],
                [PREC.bit_xor, '^'],
                [PREC.bit_and, '&'],
                [PREC.equality, choice('==', '!=', 'is')],
                [PREC.compare, choice('<', '>', '<=', '>=')],
                [PREC.shift, choice('<<', '>>')],
                [PREC.add, choice('+', '-')],
                [PREC.mul, choice('*', '/', '%')],
            ];
            return choice(...table.map(([precedence, operator]) =>
                prec.left(precedence, seq($.expression, operator, $.expression)),
            ));
        },

        if_expression: $ => prec.right(seq('if', $.expression, ':', $.expression, 'else', ':', $.expression)),

        match_expression: $ => seq(
            'match',
            $.expression,
            ':',
            repeat1(seq('case', $.expression, ':', $.expression)),
            optional(seq('default', ':', $.expression)),
        ),

        array: $ => seq('[', optional(seq($.expression, repeat(seq(',', $.expression)), optional(','))), ']'),

        struct_literal: $ => seq(
            '{',
            optional(seq(
                $.field_init,
                repeat(seq(',', $.field_init)),
                optional(','),
            )),
            '}',
        ),
        field_init: $ => seq(field('name', $.identifier), ':', $.expression),

        boolean: $ => choice('True', 'False'),

        identifier: $ => /[A-Za-z_][A-Za-z0-9_]*/,

        number: $ => token(choice(
            /\d(_?\d)*( \d{3})*(\.\d(_?\d)*( \d{3})*)?([eE][+-]?\d(_?\d)*)?(f(16|32|64|80|128))?/,
            /\d(_?\d)*( \d{3})*u?/,
        )),

        string: $ => seq(
            '"',
            repeat(choice($.escape, $.string_content)),
            '"',
        ),
        format_string: $ => seq(
            '$',
            '"',
            repeat(choice($.escape, $.interpolation, $.string_content)),
            '"',
        ),
        interpolation: $ => seq('{', $.expression, '}'),
        string_content: $ => token.immediate(prec(1, /[^\\"{\n]+/)),
        escape: $ => token.immediate(/\\./),

        char: $ => seq("'", optional(choice($.escape, token.immediate(/[^\\'\n]/))), "'"),
    },
});
