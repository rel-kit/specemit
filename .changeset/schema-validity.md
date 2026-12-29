---
'specemit': patch
---

Generated validators now follow JSON Schema for inline object schemas, in requests and responses:

- A plain `type: object` schema accepts any JSON values. It used to accept only empty-object values, so fields such as SendGrid `dynamic_template_data` could not be sent.
- `additionalProperties: true` next to `properties` no longer adds a required key named `[key: string]`; the object is validated as a loose object with its declared properties.
- An inline object accepts undeclared keys unless its schema says `additionalProperties: false`, and `additionalProperties: <schema>` validates their values. Named component schemas already behaved this way. The SDK's own input object (`body` plus the named parameters) still rejects unknown keys.
- An OpenAPI 3.0 schema with `nullable: true` and an `enum` without `null` now accepts `null`, as its generated type already said. The repair is reported as `OPENAPI_NULLABLE_ENUM_NULL_ADDED`. For an OpenAPI 3.1 schema whose `type` lists `null` while its `enum` does not, the generated type no longer includes `null`, matching the validator.
