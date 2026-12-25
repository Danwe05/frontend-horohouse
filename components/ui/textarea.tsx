import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "placeholder:text-ink-faint flex field-sizing-content min-h-24 w-full rounded-xl border border-field bg-white px-4 py-3 text-[16px] text-ink transition-[border-color,box-shadow] outline-none focus-visible:border-ink focus-visible:ring-1 focus-visible:ring-ink aria-invalid:border-destructive disabled:cursor-not-allowed disabled:bg-surface-alt disabled:opacity-60",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
