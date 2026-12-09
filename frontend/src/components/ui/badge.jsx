import * as React from "react"
import { cn } from "../../utils/cn"
import { useI18n } from "../../i18n/I18nContext"
import { translateChildren } from "../../i18n/translateNode"

const badgeVariants = {
  default: "bg-neutral-900 text-neutral-50 hover:bg-neutral-800",
  secondary: "bg-neutral-100 text-neutral-900 hover:bg-neutral-200/80 border-neutral-200",
  destructive: "bg-red-50 text-red-700 border-red-200/80",
  success: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  warning: "bg-amber-50 text-amber-700 border-amber-200/80",
  purple: "bg-purple-50 text-purple-700 border-purple-200/80",
  outline: "text-neutral-900 border-neutral-200 bg-white",
}

function Badge({ className, variant = "default", children, ...props }) {
  const { t } = useI18n();
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-medium transition-colors",
        badgeVariants[variant] || badgeVariants.default,
        className
      )}
      {...props}
    >
      {translateChildren(children, t)}
    </div>
  )
}

export { Badge, badgeVariants }
