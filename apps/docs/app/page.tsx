import { ProductionLanding } from './components/landing/production-landing'
import { readGuideUrl } from './guide-link'

/**
 * The landing page: the CLI landing page, rendered at build time into the
 * static export. The guide link comes from `NEXT_PUBLIC_GUIDE_URL` through
 * `readGuideUrl`.
 */
export default function HomePage() {
  return <ProductionLanding guideUrl={readGuideUrl()} />
}
