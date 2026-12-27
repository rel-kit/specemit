import { Loader2Icon } from "lucide-react"
import * as React from "react"

import { cn } from "@specemit/ui/lib/utils"

function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  const LoaderIcon = Loader2Icon as React.ElementType

  return (
    <LoaderIcon
      role="status"
      aria-label="Loading"
      className={cn("size-4 animate-spin", className)}
      {...props}
    />
  )
}

export { Spinner }
