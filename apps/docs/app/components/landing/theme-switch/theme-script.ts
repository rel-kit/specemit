/** Where the visitor's choice is kept; nothing is stored until they choose. */
export const themeStorageKey = 'specemit-theme'

/**
 * Runs in `<head>` before first paint, so a dark page never flashes white: the
 * saved choice, or the system setting without one.
 */
export const themeScript = `(function(){var t;try{t=localStorage.getItem('${themeStorageKey}')}catch(e){}if(t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')})()`
