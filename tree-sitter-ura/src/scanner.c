#include "tree_sitter/parser.h"

#include <stdbool.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

enum TokenType {
    NEWLINE,
    INDENT,
    DEDENT,
};

#define MAX_DEPTH 64

typedef struct {
    uint16_t stack[MAX_DEPTH];
    uint8_t depth;
} Scanner;

static void skip_spaces(TSLexer *lexer) {
    while (lexer->lookahead == ' ' || lexer->lookahead == '\t' || lexer->lookahead == '\r')
        lexer->advance(lexer, true);
}

static bool skip_comment(TSLexer *lexer) {
    if (lexer->lookahead == '/') {
        lexer->advance(lexer, true);
        if (lexer->lookahead == '/') {
            while (lexer->lookahead && lexer->lookahead != '\n')
                lexer->advance(lexer, true);
            return true;
        }
        if (lexer->lookahead == '*') {
            lexer->advance(lexer, true);
            while (lexer->lookahead) {
                if (lexer->lookahead == '*') {
                    lexer->advance(lexer, true);
                    if (lexer->lookahead == '/') {
                        lexer->advance(lexer, true);
                        return true;
                    }
                } else {
                    lexer->advance(lexer, true);
                }
            }
            return true;
        }
        return false;
    }
    return false;
}

static uint16_t measure_indent(TSLexer *lexer) {
    uint16_t indent = 0;
    for (;;) {
        if (lexer->lookahead == ' ') {
            indent += 1;
            lexer->advance(lexer, true);
        } else if (lexer->lookahead == '\t') {
            indent = (uint16_t)((indent + 4) / 4 * 4);
            lexer->advance(lexer, true);
        } else if (lexer->lookahead == '\r') {
            lexer->advance(lexer, true);
        } else if (lexer->lookahead == '\n') {
            indent = 0;
            lexer->advance(lexer, true);
        } else if (lexer->lookahead == '/' ) {
            lexer->mark_end(lexer);
            if (!skip_comment(lexer))
                return indent;
            if (lexer->lookahead == '\n' || lexer->lookahead == 0)
                indent = 0;
        } else {
            return indent;
        }
    }
}

void *tree_sitter_ura_external_scanner_create(void) {
    Scanner *scanner = calloc(1, sizeof(Scanner));
    scanner->stack[0] = 0;
    scanner->depth = 1;
    return scanner;
}

void tree_sitter_ura_external_scanner_destroy(void *payload) {
    free(payload);
}

unsigned tree_sitter_ura_external_scanner_serialize(void *payload, char *buffer) {
    Scanner *scanner = payload;
    unsigned size = 0;
    buffer[size++] = (char)scanner->depth;
    for (uint8_t i = 0; i < scanner->depth && size + 1 < TREE_SITTER_SERIALIZATION_BUFFER_SIZE; i++) {
        buffer[size++] = (char)(scanner->stack[i] & 0xff);
        buffer[size++] = (char)(scanner->stack[i] >> 8);
    }
    return size;
}

void tree_sitter_ura_external_scanner_deserialize(void *payload, const char *buffer, unsigned length) {
    Scanner *scanner = payload;
    scanner->depth = 1;
    scanner->stack[0] = 0;
    if (length == 0)
        return;
    unsigned size = 0;
    scanner->depth = (uint8_t)buffer[size++];
    if (scanner->depth == 0 || scanner->depth > MAX_DEPTH)
        scanner->depth = 1;
    for (uint8_t i = 0; i < scanner->depth && size + 1 < length; i++) {
        uint16_t lo = (unsigned char)buffer[size++];
        uint16_t hi = (unsigned char)buffer[size++];
        scanner->stack[i] = (uint16_t)(lo | (hi << 8));
    }
}

bool tree_sitter_ura_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid) {
    Scanner *scanner = payload;
    if (lexer->lookahead == 0) {
        if (valid[DEDENT] && scanner->depth > 1) {
            scanner->depth--;
            lexer->result_symbol = DEDENT;
            return true;
        }
        return false;
    }

    if (valid[NEWLINE] && lexer->lookahead == '\n') {
        lexer->advance(lexer, false);
        lexer->result_symbol = NEWLINE;
        lexer->mark_end(lexer);
        return true;
    }

    if (!(valid[INDENT] || valid[DEDENT]))
        return false;

    lexer->mark_end(lexer);
    uint16_t indent = measure_indent(lexer);
    if (lexer->lookahead == 0 && valid[DEDENT] && scanner->depth > 1) {
        scanner->depth--;
        lexer->result_symbol = DEDENT;
        return true;
    }

    uint16_t current = scanner->stack[scanner->depth - 1];
    if (valid[INDENT] && indent > current && scanner->depth < MAX_DEPTH) {
        scanner->stack[scanner->depth++] = indent;
        lexer->result_symbol = INDENT;
        return true;
    }
    if (valid[DEDENT] && indent < current && scanner->depth > 1) {
        scanner->depth--;
        lexer->result_symbol = DEDENT;
        return true;
    }
    return false;
}
