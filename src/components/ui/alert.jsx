import { cva } from "class-variance-authority";
import { cn } from "../../lib/utils";

const alertVariants = cva("relative w-full rounded-lg border p-4 text-sm shadow-sm", {
  variants: {
    variant: {
      default: "bg-background text-foreground",
      warning: "border-amber-200 bg-amber-50 text-amber-900",
      destructive: "border-destructive/50 text-destructive"
    }
  },
  defaultVariants: {
    variant: "default"
  }
});

export function Alert({ className, variant, ...props }) {
  return <div role="alert" className={cn(alertVariants({ variant, className }))} {...props} />;
}

export function AlertDescription({ className, ...props }) {
  return <div className={cn("text-sm leading-relaxed", className)} {...props} />;
}
