/**
 * The member names of the classes a generated SDK property can collide with:
 * the `Resource` base class every resource class extends, and the SDK entry
 * class that holds one property per namespace.
 *
 * A namespace class such as `ItemsResource` holds its nested resources as
 * properties (`sdk.items.headers`). It inherits from `Resource` only when the
 * namespace has a direct resource, which it then extends; in that case a
 * property called `headers`, `query` or `get` would redeclare a base member
 * and the SDK would not compile. `sdkResourcePaths.ts` uses these lists to
 * pick a free property name, and the core package seeds its operation names
 * from the base list (`inheritedOperationNames.ts`).
 *
 * A spec in the core package generates the base class for every HTTP client
 * variant and fails unless the list equals the members those classes declare,
 * apart from `legacyTokenMemberNames`. Constant data with no behavior.
 */

/**
 * Names of the token helpers earlier releases declared on the base class. No
 * emitted source declares them any more; they stay reserved so operation
 * names that already moved beside them (`getToken1`) do not change.
 */
export const legacyTokenMemberNames: readonly string[] = [
  'clearToken',
  'getToken',
  'setToken',
]

/**
 * Every member the generated `Resource` base class declares, in source
 * spelling: public, protected and private, for all HTTP client variants
 * (`getAxiosOptions` and `setAxiosOptions` exist only in the axios variant),
 * followed by `legacyTokenMemberNames`.
 */
export const resourceBaseMemberNames: readonly string[] = [
  'authHeaders',
  'clearAuthHeaders',
  'clearQuery',
  'client',
  'decodeBinaryBytes',
  'decodeBinaryFile',
  'delete',
  'disableLogs',
  'enableLogs',
  'encodePathParam',
  'fetch',
  'get',
  'getAuthHeaders',
  'getAxiosOptions',
  'getConfig',
  'getHeaders',
  'getQuery',
  'head',
  'headers',
  'interceptors',
  'isRedirectResult',
  'logger',
  'options',
  'patch',
  'post',
  'put',
  'query',
  'resolveServerUrl',
  'serializePathParam',
  'setAuthHeaders',
  'setAxiosOptions',
  'setConfig',
  'setHeaders',
  'setQuery',
  'toBinaryPart',
  'trace',
  'validateResponse',
  'withResourceHeaders',
  ...legacyTokenMemberNames,
]

/** Members the SDK entry class declares beside its namespace properties. */
export const sdkEntryMemberNames: readonly string[] = ['client']
