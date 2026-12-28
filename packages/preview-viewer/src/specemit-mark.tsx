/** The Specemit logo mark. */
import { cn } from '@specemit/ui/lib/utils'
import mark from './assets/specemit-mark.png'

/** The mark, sized by its height. */
export const SpecemitMark = ({
  className,
}: {
  readonly className?: string
}) => (
  <img
    alt=""
    className={cn('block h-9 w-auto shrink-0', className)}
    height={506}
    src={mark}
    width={720}
  />
)
