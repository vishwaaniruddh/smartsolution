import * as React from "react"
import { cn } from "../../utils/cn"
import { useI18n } from "../../i18n/I18nContext"
import { translateChildren } from "../../i18n/translateNode"

const alertVariants = {
  default: "bg-neutral-50 border-neutral-200 text-neutral-900",
  destructive: "bg-red-50 border-red-200 text-red-800 [&>svg]:text-red-600",
  warning: "bg-amber-50 border-amber-200 text-amber-800 [&>svg]:text-amber-600",
  success: "bg-emerald-50 border-emerald-200 text-emerald-800 [&>svg]:text-emerald-600",
  info: "bg-blue-50 border-blue-200 text-blue-800 [&>svg]:text-blue-600",
}

const Alert = React.forwardRef(({ className, variant = "default", ...props }, ref) => (
  <div
    ref={ref}
    role="alert"
    className={cn(
      "relative w-full rounded-lg border p-4 [&>svg~*]:pl-7 [&>svg+div]:translate-y-[-3px] [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-4 [&>svg]:text-neutral-900",
      alertVariants[variant] || alertVariants.default,
      className
    )}
    {...props}
  />
))
Alert.displayName = "Alert"

const AlertTitle = React.forwardRef(({ className, children, ...props }, ref) => {
  const { t } = useI18n();
  return (
    <h5
      ref={ref}
      className={cn("mb-1 font-semibold leading-none tracking-tight text-neutral-900", className)}
      {...props}
    >
      {translateChildren(children, t)}
    </h5>
  );
})
AlertTitle.displayName = "AlertTitle"

const AlertDescription = React.forwardRef(({ className, children, ...props }, ref) => {
  const { t } = useI18n();
  return (
    <div
      ref={ref}
      className={cn("text-sm opacity-90 [&_p]:leading-relaxed text-neutral-600", className)}
      {...props}
    >
      {translateChildren(children, t)}
    </div>
  );
})
AlertDescription.displayName = "AlertDescription"

export { Alert, AlertTitle, AlertDescription }
