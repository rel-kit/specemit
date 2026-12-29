/**
 * Knows the string formats the generated validators enforce (`email`, `uuid`,
 * `uri`, `date-time`, `date`, `ipv4`, `ipv6`; see the `string` case of
 * `schemaEmitter.ts`) and gives a sample for each. `exampleScalars.ts`
 * uses it to test a documented or sampled example value and to replace one
 * that the SDK would reject, such as a description sentence written into the
 * `example` of a `format: uuid` parameter. Any other format is an annotation
 * the validators ignore, so every string satisfies it. Pure and synchronous.
 */

/** ISO calendar date. */
const datePattern = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

/** ISO date-time with a required `Z` or numeric offset, as `z.iso.datetime({ offset: true })` takes it. */
const dateTimePattern =
  /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d+)?)?(Z|[+-]([01]\d|2[0-3]):[0-5]\d)$/

/** UUID of versions 1 to 8, or the nil and max UUIDs. */
const uuidPattern =
  /^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|0{8}-0{4}-0{4}-0{4}-0{12}|f{8}-f{4}-f{4}-f{4}-f{12})$/i

/** Mailbox with one `@` and a dotted domain; stricter addresses are not needed to judge a sample. */
const emailPattern =
  /^[A-Za-z0-9_'+\-.]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/

/** Dotted IPv4 address with octets from 0 to 255. */
const ipv4Pattern =
  /^((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/

/** Full or `::`-compressed IPv6 address without an embedded IPv4 part. */
const ipv6Pattern =
  /^(([0-9a-f]{1,4}:){7}[0-9a-f]{1,4}|(([0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4})?::(([0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4})?)$/i

/** Sample and test of every enforced format, by `format` value. */
const enforcedFormats: Readonly<
  Record<
    string,
    { readonly sample: string; readonly accepts: (value: string) => boolean }
  >
> = {
  date: { sample: '2024-01-15', accepts: (value) => datePattern.test(value) },
  'date-time': {
    sample: '2024-01-15T09:30:00Z',
    accepts: (value) => dateTimePattern.test(value),
  },
  email: {
    sample: 'user@example.com',
    accepts: (value) => emailPattern.test(value),
  },
  ipv4: { sample: '192.0.2.1', accepts: (value) => ipv4Pattern.test(value) },
  ipv6: { sample: '2001:db8::1', accepts: (value) => ipv6Pattern.test(value) },
  uri: {
    sample: 'https://example.com',
    accepts: (value) => URL.canParse(value),
  },
  uuid: {
    sample: '123e4567-e89b-42d3-a456-426614174000',
    accepts: (value) => uuidPattern.test(value),
  },
}

/**
 * Give a value the generated validator accepts for a format.
 * @param format - The schema's `format`.
 * @returns A sample for an enforced format, or `undefined` for a format the validators do not check.
 */
export const formatSample = (format: string): string | undefined =>
  Object.hasOwn(enforcedFormats, format)
    ? enforcedFormats[format]?.sample
    : undefined

/**
 * Tell whether a string satisfies a format the way the generated validator checks it.
 * @param format - The schema's `format`.
 * @param value - Candidate example value.
 * @returns False only for an enforced format the value does not match; true for every other format.
 */
export const acceptsFormat = (format: string, value: string): boolean =>
  !Object.hasOwn(enforcedFormats, format) ||
  (enforcedFormats[format]?.accepts(value) ?? true)
