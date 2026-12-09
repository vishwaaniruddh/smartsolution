import * as React from "react"
import { cn } from "../../utils/cn"
import { useI18n } from "../../i18n/I18nContext"
import { translateChildren } from "../../i18n/translateNode"

const buttonVariants = {
  default: "bg-neutral-900 text-neutral-50 hover:bg-neutral-800 shadow-sm font-medium",
  destructive: "bg-red-600 text-white hover:bg-red-700 shadow-sm font-medium",
  outline: "border border-neutral-200 bg-white text-neutral-900 hover:bg-neutral-100 hover:text-neutral-900 shadow-sm font-medium",
  secondary: "bg-neutral-100 text-neutral-900 hover:bg-neutral-200/80 font-medium",
  ghost: "hover:bg-neutral-100 text-neutral-700 hover:text-neutral-900 font-medium",
  link: "text-neutral-900 underline-offset-4 hover:underline",
  success: "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm font-medium",
  primary: "bg-neutral-900 text-neutral-50 hover:bg-neutral-800 shadow-sm font-medium",
}

const buttonSizes = {
  default: "h-9 px-4 py-2 text-sm",
  sm: "h-8 rounded-md px-3 text-xs",
  lg: "h-11 rounded-md px-8 text-base",
  icon: "h-8 w-8 p-0 flex items-center justify-center rounded-md",
}

const Button = React.forwardRef(
  ({ className, variant = "default", size = "default", disabled, children, title, ...props }, ref) => {
    const { t } = useI18n();
    return (
      <button
        className={cn(
          "inline-flex items-center justify-center whitespace-nowrap rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-neutral-950 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
          buttonVariants[variant] || buttonVariants.default,
          buttonSizes[size] || buttonSizes.default,
          className
        )}
        ref={ref}
        disabled={disabled}
        title={typeof title === "string" ? t(title) : title}
        {...props}
      >
        {translateChildren(children, t)}
      </button>
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
