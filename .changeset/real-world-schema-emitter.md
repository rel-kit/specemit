---
'specemit': patch
---

`sdk`, `docs` and `mcp` no longer fail on JSON Schema keywords the generator cannot express exactly. Annotations such as `contentEncoding` and `contentMediaType` are ignored; a schema without `type` takes the type its sibling keywords or `enum` values imply; `not`, `propertyNames` and `dependentRequired` are enforced by the generated validators; other narrowing keywords (`patternProperties`, `if`/`then`/`else`, `unevaluatedProperties`, `contains`), response `links` and `callbacks` are left out and reported as warnings with a code and JSON Pointer in the command result. Shared Swagger 2.0 body parameters (Kubernetes) now become the operation's request body, a parse failure names its cause and location, inline enums on properties named `default` or `object` get a valid type name, and types used only through a dictionary's values are declared.
