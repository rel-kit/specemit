/**
 * Types for the json-schema-faker build that `openapi-to-postmanv2` 6.3.3
 * bundles and requires internally. Only the option API used to install a
 * deterministic random source is declared.
 */
declare module 'openapi-to-postmanv2/assets/json-schema-faker.js' {
  /** The faker instance shared with the converter through the module cache. */
  interface BundledSchemaFaker {
    /**
     * Read the current random source.
     * @param name - The option name.
     * @returns The function the faker calls for every random draw.
     */
    option(name: 'random'): () => number

    /**
     * Replace options; unspecified options keep their values.
     * @param options - The random source to use from now on.
     */
    option(options: { readonly random: () => number }): void
  }

  const schemaFaker: BundledSchemaFaker
  export default schemaFaker
}
