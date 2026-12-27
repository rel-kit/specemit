/**
 * The two page scripts that make captures stable. `stableStyleSource` runs in
 * every new document (the preview page and the embedded Scalar frame) before
 * its own scripts: it finishes CSS animations and transitions instantly, so
 * reveal animations end in their final state instead of being frozen halfway,
 * and hides the text caret. `settleExpression` is evaluated repeatedly after
 * navigation: it returns an empty string until fonts, images and (for Scalar)
 * the embedded reference have finished, then a fingerprint of the layout; the
 * caller captures only when two fingerprints in a row agree.
 */
import type { PreviewView } from './capture.types'

/** Source for `Page.addScriptToEvaluateOnNewDocument`. */
export const stableStyleSource = `(() => {
  const css = '*, *::before, *::after { animation-duration: 0s !important; animation-delay: 0s !important; animation-iteration-count: 1 !important; transition-duration: 0s !important; transition-delay: 0s !important; caret-color: transparent !important; scroll-behavior: auto !important; }'
  const add = () => {
    const style = document.createElement('style')
    style.textContent = css
    ;(document.head ?? document.documentElement).appendChild(style)
  }
  if (document.documentElement) add()
  else document.addEventListener('DOMContentLoaded', add)
})()`

/**
 * Expression that reports whether a document has finished loading.
 * @param view - The view being captured; Scalar views also wait for the frame.
 * @returns JavaScript for `Runtime.evaluate` (with `awaitPromise`) that resolves to `''` while loading and to a layout fingerprint when ready.
 */
export const settleExpression = (view: PreviewView): string => `(async () => {
  const ready = async (doc) => {
    if (!doc || doc.readyState !== 'complete') return false
    await doc.fonts.ready
    return [...doc.images].every((image) => image.complete)
  }
  if (!(await ready(document))) return ''
  const frame = ${view.embedsScalar ? "document.querySelector('iframe')" : 'null'}
  const inner = frame ? frame.contentDocument : null
  if (${view.embedsScalar} && !(await ready(inner))) return ''
  if (${view.embedsScalar} && !inner.querySelector('.scalar-app .section, .scalar-app [id^="tag/"]')) return ''
  const size = (doc) => doc.documentElement.scrollHeight + ':' + doc.body.innerText.length
  return [size(document), inner ? size(inner) : '-', document.documentElement.dataset.theme].join('|')
})()`

/** Expression returning the theme Blume applied to the page. */
export const themeExpression = 'document.documentElement.dataset.theme ?? ""'

/**
 * Expression that finds machine-specific text in the page: the preview prints project-relative paths, so none of these strings may appear.
 * @param forbidden - Strings that must not appear: the repository, the project folder and the home folder.
 * @returns JavaScript resolving to `''` when the page is clean, or to the first forbidden string found.
 */
export const leakExpression = (
  forbidden: ReadonlyArray<string>,
): string => `(() => {
  const forbidden = ${JSON.stringify(forbidden)}
  const texts = [document, ...[...document.querySelectorAll('iframe')].map((frame) => frame.contentDocument)]
    .filter(Boolean).map((doc) => doc.documentElement.textContent)
  return forbidden.find((value) => texts.some((text) => text.includes(value))) ?? ''
})()`
