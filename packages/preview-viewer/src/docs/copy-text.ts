/** Copies text to the clipboard, with a fallback for browsers that refuse the Clipboard API. */

/**
 * Copy through a hidden textarea.
 * @param text - Text to copy.
 * @returns Whether the browser copied it.
 */
const copyWithSelection = (text: string): boolean => {
  const area = document.createElement('textarea')
  area.value = text
  area.readOnly = true
  area.style.cssText = 'position:fixed;top:0;left:-9999px'
  document.body.append(area)
  area.select()
  try {
    return document.execCommand('copy')
  } finally {
    area.remove()
  }
}

/**
 * Copy text.
 * @param text - Text to copy.
 * @returns Whether it reached the clipboard.
 */
export const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return copyWithSelection(text)
  }
}
