/**
 * The only reader of `NEXT_PUBLIC_GUIDE_URL`, the address of the developer
 * guide the landing page links to. `readGuideUrl` decodes it with
 * `effect/Config` and returns the URL only when it is an absolute `http(s)`
 * address; unset, empty or anything else gives `undefined`, and the landing
 * page then hides every guide link rather than linking nowhere (a relative
 * path is refused because the static site serves only `/`, so any other path
 * is its not-found page). The default record spells the variable as the
 * literal `process.env.NEXT_PUBLIC_GUIDE_URL` so Next.js inlines it into
 * client bundles.
 */
import * as Config from 'effect/Config'
import * as ConfigProvider from 'effect/ConfigProvider'
import * as Effect from 'effect/Effect'

/** Environment variable holding the guide address. */
export const guideUrlVariable = 'NEXT_PUBLIC_GUIDE_URL'

/**
 * Whether a value is an absolute `http:` or `https:` URL.
 * @param value - Candidate address.
 * @returns `true` only for a parseable absolute web URL.
 */
const isWebUrl = (value: string): boolean =>
  URL.canParse(value) && /^https?:$/.test(new URL(value).protocol)

/** The guide address, or `undefined` when it is missing or not a web URL. */
const guideUrlConfig = Config.String(guideUrlVariable).pipe(
  Config.withDefault(''),
  Config.map((value) => value.trim()),
  Config.map((value) => (isWebUrl(value) ? value : undefined)),
)

/**
 * Literal environment read; see the file overview for why it is spelled out.
 * @returns A fresh record on every call so specs can change the environment.
 */
const currentEnvironment = (): Readonly<
  Record<string, string | undefined>
> => ({
  [guideUrlVariable]: process.env.NEXT_PUBLIC_GUIDE_URL,
})

/**
 * Read the guide address synchronously, for the landing page.
 * @param environment - Variable values to decode; defaults to the process environment.
 * @returns The absolute guide URL, or `undefined` to hide guide links. Never throws.
 * @example
 * `readGuideUrl({ NEXT_PUBLIC_GUIDE_URL: 'https://guide.example.com' }) // 'https://guide.example.com'`
 */
export const readGuideUrl = (
  environment: Readonly<
    Record<string, string | undefined>
  > = currentEnvironment(),
): string | undefined =>
  Effect.runSync(
    guideUrlConfig
      .parse(
        ConfigProvider.fromUnknown(
          Object.fromEntries(
            Object.entries(environment).filter(([, v]) => v !== undefined),
          ),
        ),
      )
      .pipe(Effect.catch(() => Effect.succeed(undefined))),
  )
