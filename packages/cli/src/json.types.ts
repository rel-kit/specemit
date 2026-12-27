/**
 * JSON value types shared by the manifest, the `--json` result document and
 * target option records. They describe data that is serialized with
 * `JSON.stringify` and read back through `effect/Schema`, so every member is a
 * plain JSON value with no `undefined`, functions or class instances.
 */

/** A JSON scalar. */
export type JsonPrimitive = string | number | boolean | null

/** Any JSON value, used where the CLI writes or reads JSON documents. */
export type JsonValue = JsonPrimitive | JsonArray | JsonRecord

/** A JSON array. */
export type JsonArray = ReadonlyArray<JsonValue>

/** A JSON object with string keys. */
export type JsonRecord = { readonly [key: string]: JsonValue }
