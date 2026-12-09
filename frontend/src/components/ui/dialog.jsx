import * as React from "react"
import { createPortal } from "react-dom"
import { X } from "lucide-react"
import { cn } from "../../utils/cn"
import { useI18n } from "../../i18n/I18nContext"
import { translateChildren } from "../../i18n/translateNode"

const maxWidthMap = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
  '3xl': 'max-w-3xl',
  '4xl': 'max-w-4xl',
  '5xl': 'max-w-5xl',
  '6xl': 'max-w-6xl',
  '7xl': 'max-w-7xl',
  full: 'max-w-[95vw]',
  'max-w-sm': 'max-w-sm',
  'max-w-md': 'max-w-md',
  'max-w-lg': 'max-w-lg',
  'max-w-xl': 'max-w-xl',
  'max-w-2xl': 'max-w-2xl',
  'max-w-3xl': 'max-w-3xl',
  'max-w-4xl': 'max-w-4xl',
  'max-w-5xl': 'max-w-5xl',
  'max-w-6xl': 'max-w-6xl',
  'max-w-7xl': 'max-w-7xl',
};

const Dialog = ({ open, isOpen, onClose, onOpenChange, children, className, maxWidth = "md" }) => {
  const isVisible = open !== undefined ? open : isOpen;
  if (!isVisible) return null;

  const handleClose = () => {
    if (typeof onClose === 'function') onClose();
    if (typeof onOpenChange === 'function') onOpenChange(false);
  };

  const resolvedClass = maxWidthMap[maxWidth] || 'max-w-md';

  return createPortal(
    <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity animate-in fade-in" 
        onClick={handleClose} 
      />
      {/* Dialog Box */}
      <div 
        className={cn(
          "relative z-10 w-full bg-white border border-neutral-200 rounded-xl p-6 shadow-xl text-neutral-900 max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95",
          resolvedClass,
          className
        )}
      >
        {children}
        <button
          onClick={handleClose}
          type="button"
          className="absolute top-4 right-4 h-8 w-8 rounded-lg border border-transparent hover:border-neutral-200 hover:bg-neutral-100 text-neutral-400 hover:text-neutral-700 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
          <span className="sr-only">Close</span>
        </button>
      </div>
    </div>,
    document.body
  );
}

const DialogHeader = ({ className, ...props }) => (
  <div className={cn("flex flex-col space-y-1.5 pb-3 border-b border-neutral-100 mb-4", className)} {...props} />
)

const DialogTitle = ({ className, children, ...props }) => {
  const { t } = useI18n();
  return (
    <h2 className={cn("text-lg font-semibold leading-none tracking-tight text-neutral-900 flex items-center gap-2", className)} {...props}>
      {translateChildren(children, t)}
    </h2>
  );
}

const DialogDescription = ({ className, children, ...props }) => {
  const { t } = useI18n();
  return (
    <p className={cn("text-xs text-neutral-500 mt-1", className)} {...props}>
      {translateChildren(children, t)}
    </p>
  );
}

const DialogFooter = ({ className, ...props }) => (
  <div className={cn("flex items-center justify-end gap-2 pt-4 border-t border-neutral-100 mt-5", className)} {...props} />
)

export { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter }
