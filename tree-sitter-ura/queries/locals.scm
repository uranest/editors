(function_definition) @local.scope
(struct_definition) @local.scope
(module_definition) @local.scope
(for_statement) @local.scope

(declaration name: (identifier) @local.definition)
(function_definition name: (identifier) @local.definition)
(parameters (identifier) @local.definition)
(for_statement name: (identifier) @local.definition)

(identifier) @local.reference
