import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide transition-colors",
  {
    variants: {
      variant: {
        measured:
          "border-emerald-500/35 bg-emerald-500/10 text-emerald-300",
        experimental:
          "border-cyan-500/35 bg-cyan-500/10 text-cyan-300",
        research:
          "border-amber-500/35 bg-amber-500/10 text-amber-300",
        unavailable:
          "border-slate-600/60 bg-slate-800/60 text-slate-300",
        danger:
          "border-rose-500/35 bg-rose-500/10 text-rose-300",
      },
    },
    defaultVariants: {
      variant: "unavailable",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

