import * as React from "react"
import { cn } from "../../utils/cn"
import { useI18n } from "../../i18n/I18nContext"

const Input = React.forwardRef(({ className, type, placeholder, title, ...props }, ref) => {
  const { t } = useI18n();
  return (
    <input
      type={type}
      placeholder={typeof placeholder === "string" ? t(placeholder) : placeholder}
      title={typeof title === "string" ? t(title) : title}
      className={cn(
        "flex h-9 w-full rounded-lg border border-neutral-200 bg-white px-3.5 py-1 text-sm text-neutral-900 shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-neutral-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-neutral-950 focus-visible:border-neutral-950 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props}
    />
  )
})
Input.displayName = "Input"

export { Input }
