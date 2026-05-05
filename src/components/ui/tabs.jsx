import { cn } from "../../lib/utils";

export function Tabs({ className, ...props }) {
  return <div className={cn("w-full", className)} {...props} />;
}

export function TabsList({ className, ...props }) {
  return (
    <div
      className={cn("inline-flex h-9 items-center justify-center rounded-lg bg-muted p-1 text-muted-foreground", className)}
      {...props}
    />
  );
}

export function TabsTrigger({ active, className, ...props }) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium transition-all",
        active && "bg-background text-foreground shadow-sm",
        className
      )}
      {...props}
    />
  );
}

export function TabsContent({ className, ...props }) {
  return <div className={cn("mt-4", className)} {...props} />;
}
