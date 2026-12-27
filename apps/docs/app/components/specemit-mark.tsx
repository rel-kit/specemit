import Image from 'next/image'
import { cn } from '@specemit/ui/lib/utils'

export const SpecemitMark = ({ className }: { className?: string }) => (
  <Image
    alt=""
    aria-hidden="true"
    className={cn('block h-9 shrink-0 dark:invert', className)}
    height={506}
    src="/brand/specemit-mark.png"
    style={{ width: 'auto' }}
    width={720}
  />
)
