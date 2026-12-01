import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function PageShell({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("space-y-4 px-2 pb-6", className)} {...props} />;
}

export function StatGrid({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4", className)} {...props} />;
}

type StatTone = "brand" | "success" | "warning" | "danger" | "violet" | "neutral";

const toneStyles: Record<StatTone, { border: string; icon: string; accent: string; detail: string }> = {
  brand: {
    border: "border-blue-100 dark:border-blue-900/50",
    icon: "bg-blue-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300",
    accent: "bg-blue-100/70 dark:bg-blue-900/20",
    detail: "text-muted-foreground",
  },
  success: {
    border: "border-emerald-100 dark:border-emerald-900/50",
    icon: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300",
    accent: "bg-emerald-100/70 dark:bg-emerald-900/20",
    detail: "text-emerald-600 dark:text-emerald-400",
  },
  warning: {
    border: "border-amber-100 dark:border-amber-900/50",
    icon: "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300",
    accent: "bg-amber-100/70 dark:bg-amber-900/20",
    detail: "text-muted-foreground",
  },
  danger: {
    border: "border-rose-100 dark:border-rose-900/50",
    icon: "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300",
    accent: "bg-rose-100/70 dark:bg-rose-900/20",
    detail: "text-rose-600 dark:text-rose-400",
  },
  violet: {
    border: "border-violet-100 dark:border-violet-900/50",
    icon: "bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300",
    accent: "bg-violet-100/70 dark:bg-violet-900/20",
    detail: "text-muted-foreground",
  },
  neutral: {
    border: "border-border",
    icon: "bg-muted text-muted-foreground",
    accent: "bg-muted/70",
    detail: "text-muted-foreground",
  },
};

export type StatCardProps = ComponentProps<"section"> & {
  label: ReactNode;
  value: ReactNode;
  detail?: ReactNode;
  icon: LucideIcon;
  tone?: StatTone;
};

export function StatCard({ label, value, detail, icon: Icon, tone = "brand", className, ...props }: StatCardProps) {
  const styles = toneStyles[tone];
  return (
    <section className={cn("relative min-h-[102px] overflow-hidden rounded-xl border bg-card p-5 shadow-sm", styles.border, className)} {...props}>
      <span aria-hidden="true" className={cn("absolute -bottom-12 -right-5 h-24 w-36 -rotate-12 rounded-[50%]", styles.accent)} />
      <div className="relative z-10 flex min-w-0 items-center gap-4">
        <span aria-hidden="true" className={cn("inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl", styles.icon)}>
          <Icon className="h-7 w-7" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-slate-700 dark:text-slate-200">{label}</p>
          <p className="mt-1 text-[28px] font-bold leading-none tabular-nums text-foreground">{value}</p>
          {detail && <p className={cn("mt-1.5 truncate text-[12px] font-medium", styles.detail)}>{detail}</p>}
        </div>
      </div>
    </section>
  );
}

export function SurfacePanel({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("overflow-hidden rounded-xl border border-border bg-card shadow-sm", className)} {...props} />;
}

export function FilterPanel({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("rounded-xl border border-border bg-card p-4 shadow-sm", className)} {...props} />;
}
