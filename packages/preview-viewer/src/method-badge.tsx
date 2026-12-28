/** The coloured HTTP method label shared by the API Reference, MCP and Postman views. */
import { cn } from '@specemit/ui/lib/utils'

/** Colour classes per method. */
const colors: Readonly<Record<string, string>> = {
  GET: 'bg-emerald-50 text-emerald-700',
  POST: 'bg-blue-50 text-blue-700',
  PUT: 'bg-amber-50 text-amber-700',
  PATCH: 'bg-amber-50 text-amber-700',
  DELETE: 'bg-rose-50 text-rose-700',
}

/** An HTTP method in its colour. */
export const MethodBadge = ({ method }: { readonly method: string }) => (
  <span
    className={cn(
      'inline-flex shrink-0 rounded px-2 py-1 font-mono text-xs font-semibold',
      colors[method.toUpperCase()] ?? 'bg-slate-100 text-slate-700',
    )}
  >
    {method.toUpperCase()}
  </span>
)
