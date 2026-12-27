;(async () => {
  const nav = document.querySelector('nav[aria-label], aside nav, nav')
  const side = [...document.querySelectorAll('a[href]')]
    .filter((a) => a.closest('aside, nav'))
    .map((a) => new URL(a.href).pathname)
  const pages = [...new Set(side.filter((p) => !p.includes('#')))]
  const groups = [...document.querySelectorAll('aside *')]
    .filter(
      (e) => e.children.length === 0 && !e.closest('a') && e.textContent.trim(),
    )
    .map((e) => e.textContent.trim())
  const report = {
    pages: pages.length,
    groupLabels: groups,
    checked: [],
    broken: [],
    missingMedia: [],
  }
  const seen = new Map()
  const status = async (u) => {
    if (!seen.has(u)) {
      const r = await fetch(u, { method: 'GET' })
      seen.set(u, r.status)
    }
    return seen.get(u)
  }
  for (const p of pages) {
    const html = await (await fetch(p)).text()
    const doc = new DOMParser().parseFromString(html, 'text/html')
    const links = [
      ...doc.querySelectorAll(
        'main a[href], article a[href], .blume-content a[href]',
      ),
    ]
      .map((a) => a.getAttribute('href'))
      .filter((h) => h && !/^(mailto:|tel:|javascript:)/.test(h))
    const imgs = [...doc.querySelectorAll('img[src]')].map((i) =>
      i.getAttribute('src'),
    )
    for (const h of links) {
      const u = new URL(h, location.origin + p)
      if (u.origin !== location.origin) {
        report.checked.push({ page: p, external: u.href })
        continue
      }
      const s = await status(u.pathname)
      report.checked.push({ page: p, href: u.pathname + u.hash, status: s })
      if (s !== 200) report.broken.push({ page: p, href: h, status: s })
    }
    for (const src of imgs) {
      const u = new URL(src, location.origin + p)
      if (u.origin !== location.origin) continue
      const s = await status(u.pathname)
      if (s !== 200) report.missingMedia.push({ page: p, src, status: s })
    }
  }
  report.internalLinksChecked = report.checked.filter((c) => c.href).length
  report.externalLinksSkipped = [
    ...new Set(report.checked.filter((c) => c.external).map((c) => c.external)),
  ]
  delete report.checked
  return JSON.stringify(report, null, 1)
})()
