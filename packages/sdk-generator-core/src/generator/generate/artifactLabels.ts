/**
 * Human-readable labels of generated SDK artifacts. `oop.ts` asks for the
 * README heading here, so the README names the API the contract describes
 * instead of the generated class (`# Stripe API SDK`, not `# SdkClient SDK`).
 * Pure and synchronous.
 */

/**
 * Build the README's first heading.
 * @param title - The contract's `info.title`, possibly empty or padded.
 * @param className - Generated SDK class name, used when the contract has no title.
 * @returns `<title> SDK` on one line, without a second `SDK` when the title already ends with it; `<className> SDK` when the title is blank.
 */
export const readmeTitle = (
  title: string | undefined,
  className: string,
): string => {
  const name = (title ?? '').replace(/\s+/g, ' ').trim() || className
  return /\bsdk$/i.test(name) ? name : `${name} SDK`
}
