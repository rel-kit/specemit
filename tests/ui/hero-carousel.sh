#!/usr/bin/env bash
# Browser check of the CLI landing page, run against a running docs server:
#   bash tests/ui/hero-carousel.sh [URL]   (default http://localhost:3001)
# At 320, 390, 768 and 1440 wide, in light and dark (which the page follows
# from the system): no horizontal overflow, every command inside its block, the docs
# screenshot loads at its declared 1440:1000 ratio in both themes and its
# enlarge dialog closes back to the button, the menu sheet traps focus and
# closes on navigation, and every control shows a visible focus indicator when
# reached with Tab. At each width the hero's copy button is exercised by pointer
# and by keyboard (Enter), and must copy exactly the command the block
# displays. Fails on any page error or console error.
set -euo pipefail
URL="${1:-http://localhost:3001}"
export AGENT_BROWSER_SESSION="landing-check-$$"
browser() { agent-browser "$@"; }
trap 'browser close >/dev/null 2>&1 || true' EXIT
fail() { echo "FAIL: $*" >&2; exit 1; }

layout_check() {
  browser eval --stdin <<'JS'
(async () => {
  const assert = (ok, message) => { if (!ok) throw new Error(message) }
  const settle = (ms = 400) => new Promise(resolve => setTimeout(resolve, ms))
  const h1 = document.querySelector('h1')
  assert(h1 && h1.getBoundingClientRect().height > 0, 'Hero heading must render')
  assert(document.documentElement.scrollWidth <= innerWidth, `Page overflows: ${document.documentElement.scrollWidth} > ${innerWidth}`)
  for (const code of document.querySelectorAll('code[data-command]')) {
    const box = code.getBoundingClientRect()
    const frame = code.parentElement.getBoundingClientRect()
    assert(box.right <= frame.right + 0.5 && box.left >= frame.left - 0.5, `Command ${code.dataset.command} escapes its block`)
    assert(frame.right <= innerWidth && frame.left >= 0, `Command block ${code.dataset.command} leaves the viewport`)
  }
  if (innerWidth < 1024) {
    document.querySelector('[aria-label="Open menu"]').click()
    await settle()
    const sheet = document.querySelector('[role="dialog"]')
    assert(sheet && sheet.contains(document.activeElement), 'Sheet must trap focus')
    assert(getComputedStyle(document.querySelector('[data-slot="sheet-overlay"]')).backdropFilter !== 'none', 'Backdrop must blur the page')
    sheet.querySelector('a[href="#outputs"]').click()
    await settle(900)
    // The agent-browser build on this machine never finishes CSS animations, so
    // Radix keeps the closed sheet mounted for its exit animation; check the state.
    const closed = document.querySelector('[role="dialog"]')?.getAttribute('data-state') ?? 'closed'
    assert(closed === 'closed' && document.querySelector('[aria-label="Open menu"]').getAttribute('aria-expanded') === 'false' && location.hash === '#outputs', 'Navigation must close the sheet')
  }
  window.scrollTo({ top: 0, behavior: 'instant' })
  return `layout ok at ${innerWidth}px`
})()
JS
}

# The docs screenshot in each theme, then its enlarge dialog.
showcase_check() {
  browser eval --stdin <<'JS'
(async () => {
  const settle = (ms) => new Promise(resolve => setTimeout(resolve, ms))
  const section = document.querySelector('section#docs')
  section.scrollIntoView({ behavior: 'instant' })
  for (const button of section.querySelectorAll('[aria-label="Screenshot theme"] button')) {
    button.click()
    const theme = button.textContent.trim().toLowerCase()
    let loaded = false
    for (let waited = 0; waited < 20000 && !loaded; waited += 200) {
      await settle(200)
      const img = section.querySelector('img')
      img.loading = 'eager'
      const box = img.getBoundingClientRect()
      loaded = img.src.includes(`-${theme}.png`) && img.complete && img.naturalWidth > 0
      if (loaded && !(Math.abs(img.naturalWidth / img.naturalHeight - 1.44) < 0.01 && Math.abs(box.width / box.height - 1.44) < 0.01)) throw new Error(`${theme} screenshot is not 1440:1000`)
      if (loaded && img.alt.length < 40) throw new Error('Screenshot needs alternative text')
    }
    if (!loaded) throw new Error(`${theme} screenshot did not load`)
  }
  const enlarge = section.querySelector('[aria-label="Enlarge the docs screenshot"]')
  enlarge.focus()
  enlarge.click()
  await settle(400)
  const dialog = document.querySelector('[role="dialog"]')
  if (!dialog?.contains(document.activeElement)) throw new Error('Dialog must take focus')
  dialog.querySelector('[data-slot="dialog-close"]').click()
  await settle(600)
  if (document.activeElement !== enlarge) throw new Error('Closing the dialog must return focus')
  return `showcase ok at ${innerWidth}px`
})()
JS
}

# Copy the hero command by pointer, then by keyboard. This
# headless browser can neither read nor paste its clipboard, so a spy records
# the exact text handed to the real `navigator.clipboard.writeText` (the call
# still goes through, and the button must report success).
copied() { browser eval "window.__copied ?? ''" | tr -d '"'; }
spy() {
  browser eval "(() => { const c = navigator.clipboard; if (!c.__spied) { const real = c.writeText.bind(c); c.writeText = (text) => { window.__copied = text; return real(text) }; c.__spied = true } window.__copied = '' })()" >/dev/null
}
copy_check() {
  local expected="$1" button="button[aria-label='Copy $1']"
  shown="$(browser eval "document.querySelector('code[data-command=start]').textContent.replace(/^\\\$ /, '')" | tr -d '"')"
  [ "$shown" = "$expected" ] || fail "displayed '$shown', expected '$expected'"
  spy
  browser click "$button" >/dev/null
  [ "$(copied)" = "$expected" ] || fail "pointer copy of '$expected' gave '$(copied)'"
  browser eval "document.querySelector(\"$button\").dataset.state" | grep -q copied || fail 'no visible confirmation'
  browser eval "document.querySelector(\"$button\").nextElementSibling.textContent" | grep -q "Copied: $expected" || fail 'no live announcement'
  sleep 2
  spy
  browser focus "$button" >/dev/null
  browser press Enter >/dev/null
  browser wait 300 >/dev/null
  [ "$(copied)" = "$expected" ] || fail "keyboard copy of '$expected' gave '$(copied)'"
}

# Tab through every control and require a visible focus indicator on each.
focus_check() {
  # Blur keeps Chrome's Tab starting point; focus an anchor at the top instead.
  browser eval "(() => { document.querySelectorAll('[data-focus-seen]').forEach(e => delete e.dataset.focusSeen); const start = document.createElement('span'); start.tabIndex = -1; document.body.prepend(start); start.focus(); window.scrollTo(0, 0) })()" >/dev/null
  local seen=0
  for _ in $(seq 1 100); do
    browser press Tab >/dev/null
    # Let the focus change settle before reading it (this browser lags a step).
    result="$(browser eval "(async () => { await new Promise(r => setTimeout(r, 250)); const e = document.activeElement; if (!e || e === document.body) return 'END'; if (e.tagName === 'NEXTJS-PORTAL') return 'SKIP dev tools'; if (e.dataset.focusSeen) return 'END'; e.dataset.focusSeen = '1'; const s = getComputedStyle(e); const ring = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none'; return (ring ? 'OK ' : 'NONE ') + e.tagName + ' ' + (e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30)) })()")"
    case "$result" in
      *END*) break ;;
      *SKIP*) continue ;;
      *NONE*) fail "no visible focus on $result" ;;
    esac
    seen=$((seen + 1))
  done
  # Every link and button on the page itself, less the hidden ones.
  local expected="$(browser eval "[...document.querySelectorAll('main a, main button')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').length")"
  [ "$seen" -ge "$expected" ] || fail "only $seen of $expected controls reached by Tab"
  echo "focus visible on $seen controls"
}

browser open "$URL" >/dev/null
browser errors --clear >/dev/null
browser console --clear >/dev/null
for theme in light dark; do
  for width in 320 390 768 1440; do
    browser set viewport "$width" 900 >/dev/null
    browser set media "$theme" >/dev/null
    browser open "$URL" >/dev/null
    browser wait 2000 >/dev/null
    browser eval "document.documentElement.classList.contains('dark')" | grep -q "$([ "$theme" = dark ] && echo true || echo false)" || fail "page did not follow the $theme system theme"
    showcase_check
    layout_check
    # Reload so the closed (still animating) sheet cannot cover later clicks.
    browser open "$URL" >/dev/null
    browser wait 800 >/dev/null
    copy_check "npx specemit"
    focus_check
    echo "passed $theme at ${width}px"
  done
done
errors="$(browser errors)"
console="$(browser console)"
echo "$console" | grep -i -E '\[error\]|error:' && fail "console errors"
[ -z "$(echo "$errors" | grep -v -i 'no errors' | tr -d '[:space:]')" ] || fail "page errors: $errors"
echo "landing page browser check passed"
