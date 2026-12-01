import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import api from "@/api/client";
import { ArrowRight, CheckCircle, Clock, FileSearch, FileText, Loader2, ShieldAlert, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell, StatCard, StatGrid, SurfacePanel } from "@/components/ui/PagePattern";

const SEVERITY_COLOR: Record<string, string> = {
  low: "bg-blue-500",
  medium: "bg-yellow-500",
  high: "bg-orange-500",
  critical: "bg-red-500",
};

const STATUS_BADGE: Record<string, string> = {
  submitted: "bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300",
  under_investigation: "bg-yellow-100 dark:bg-yellow-950/40 text-yellow-700 dark:text-yellow-300",
  escalated: "bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300",
  resolved: "bg-green-100 dark:bg-green-950/40 text-green-700 dark:text-green-300",
  dismissed: "bg-muted text-muted-foreground",
  closed: "bg-muted text-muted-foreground",
};

export default function WhistleblowingDashboardPage() {
  const { t, i18n } = useTranslation();
  const { data, isLoading } = useQuery({
    queryKey: ["whistleblowing-dashboard"],
    queryFn: () => api.get("/whistleblowing/dashboard").then((r) => r.data.data),
  });

  if (isLoading) {
    return (
      <PageShell>
        <PageHeader
          title={t("whistleblowingDashboard.header.title")}
          description={t("whistleblowingDashboard.header.subtitle")}
          icon={ShieldAlert}
          size="prominent"
        />
        <div className="flex min-h-64 flex-col items-center justify-center gap-3" role="status" aria-live="polite">
          <Loader2 aria-hidden="true" className="h-7 w-7 animate-spin text-brand-600 motion-reduce:animate-none" />
          <p className="text-sm text-muted-foreground">{t("common.loading", { defaultValue: "Loading\u2026" })}</p>
        </div>
      </PageShell>
    );
  }

  if (!data) return null;

  const totalReports = Number(data.total) || 0;
  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage || i18n.language, {
      year: "numeric",
      month: "short",
      day: "2-digit",
    }).format(new Date(value));

  const percentageOfTotal = (count: number) =>
    totalReports > 0 ? Math.min(100, Math.round((Number(count) / totalReports) * 100)) : 0;

  return (
    <PageShell>
      <PageHeader
        title={t("whistleblowingDashboard.header.title")}
        description={t("whistleblowingDashboard.header.subtitle")}
        icon={ShieldAlert}
        size="prominent"
        actions={
          <Link
            to="/whistleblowing/reports"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            {t("whistleblowingDashboard.header.viewAllReports")}
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        }
      />

      {/* Stat Cards */}
      <StatGrid>
        <Link to="/whistleblowing/reports" className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          <StatCard className="h-full transition-colors duration-150 hover:border-brand-300" icon={FileText} label={t("whistleblowingDashboard.stats.totalReports")} value={totalReports} tone="brand" />
        </Link>
        <Link to="/whistleblowing/reports" className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          <StatCard className="h-full transition-colors duration-150 hover:border-amber-300" icon={Clock} label={t("whistleblowingDashboard.stats.open")} value={data.open} tone="warning" />
        </Link>
        <Link to="/whistleblowing/reports" className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          <StatCard className="h-full transition-colors duration-150 hover:border-emerald-300" icon={CheckCircle} label={t("whistleblowingDashboard.stats.resolved")} value={data.resolved} tone="success" />
        </Link>
        <Link to="/whistleblowing/reports" className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          <StatCard
            className="h-full transition-colors duration-150 hover:border-violet-300"
            icon={TrendingUp}
            label={t("whistleblowingDashboard.stats.avgResolution")}
            value={data.avg_resolution_days !== null
              ? t("whistleblowingDashboard.stats.avgResolutionDays", { count: data.avg_resolution_days })
              : t("whistleblowingDashboard.stats.noValue")}
            tone="violet"
          />
        </Link>
      </StatGrid>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* By Severity */}
        <SurfacePanel>
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-base font-semibold text-foreground">{t("whistleblowingDashboard.section.bySeverity")}</h2>
          </div>
          <div className="space-y-4 p-5">
            {data.by_severity?.map((item: { severity: string; count: number }) => (
              <div key={item.severity}>
                <div className="mb-2 flex items-center justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-2">
                    <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${SEVERITY_COLOR[item.severity] || "bg-muted-foreground/40"}`} />
                    <span className="truncate text-sm font-medium text-foreground">{t(`whistleblowingDashboard.severity.${item.severity}`, { defaultValue: item.severity })}</span>
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-foreground">{Number(item.count)}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className={`h-full rounded-full ${SEVERITY_COLOR[item.severity] || "bg-muted-foreground/40"}`} style={{ width: `${percentageOfTotal(item.count)}%` }} />
                </div>
              </div>
            ))}
            {(!data.by_severity || data.by_severity.length === 0) && (
              <p className="text-[13px] text-muted-foreground">{t("whistleblowingDashboard.empty.noData")}</p>
            )}
          </div>
        </SurfacePanel>

        {/* By Category */}
        <SurfacePanel>
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-base font-semibold text-foreground">{t("whistleblowingDashboard.section.byCategory")}</h2>
          </div>
          <div className="space-y-4 p-5">
            {data.by_category?.map((item: { category: string; count: number }) => (
              <div key={item.category}>
                <div className="mb-2 flex items-center justify-between gap-4">
                  <span className="truncate text-sm font-medium text-foreground">{t(`whistleblowingDashboard.category.${item.category}`, { defaultValue: item.category.replace(/_/g, " ") })}</span>
                  <span className="text-sm font-semibold tabular-nums text-foreground">{Number(item.count)}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-brand-500" style={{ width: `${percentageOfTotal(item.count)}%` }} />
                </div>
              </div>
            ))}
            {(!data.by_category || data.by_category.length === 0) && (
              <p className="text-[13px] text-muted-foreground">{t("whistleblowingDashboard.empty.noData")}</p>
            )}
          </div>
        </SurfacePanel>
      </div>

      {/* Recent Reports */}
      <SurfacePanel>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300">
              <FileSearch className="h-5 w-5" />
            </span>
            <h2 className="truncate text-base font-semibold text-foreground">{t("whistleblowingDashboard.section.recentReports")}</h2>
          </div>
          <Link to="/whistleblowing/reports" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-brand-600 transition-colors duration-150 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-brand-950/40">
            {t("whistleblowingDashboard.header.viewAllReports")}
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
        {data.recent && data.recent.length > 0 ? (
          <div className="overflow-x-auto">
          <table className="w-full min-w-[880px]">
            <thead className="bg-muted text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              <tr>
                <th className="px-4 py-2.5 text-left">{t("whistleblowingDashboard.table.caseNumber")}</th>
                <th className="px-4 py-2.5 text-left">{t("whistleblowingDashboard.table.category")}</th>
                <th className="px-4 py-2.5 text-left">{t("whistleblowingDashboard.table.severity")}</th>
                <th className="px-4 py-2.5 text-left">{t("whistleblowingDashboard.table.subject")}</th>
                <th className="px-4 py-2.5 text-left">{t("whistleblowingDashboard.table.status")}</th>
                <th className="px-4 py-2.5 text-left">{t("whistleblowingDashboard.table.date")}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.recent.map((r: { id: number; case_number: string; category: string; severity: string; subject: string; status: string; created_at: string }) => (
                <tr key={r.id} className="hover:bg-muted/50 transition-colors duration-150">
                  <td className="px-4 py-2.5">
                    <Link to={`/whistleblowing/reports/${r.id}`} translate="no" className="rounded-sm font-mono text-[13px] tabular-nums text-brand-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-400">
                      {r.case_number}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 text-[13px] text-muted-foreground capitalize">{t(`whistleblowingDashboard.category.${r.category}`, { defaultValue: r.category.replace(/_/g, " ") })}</td>
                  <td className="px-4 py-2.5">
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                      r.severity === "critical" ? "bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300" :
                      r.severity === "high" ? "bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300" :
                      r.severity === "medium" ? "bg-yellow-100 dark:bg-yellow-950/40 text-yellow-700 dark:text-yellow-300" :
                      "bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300"
                    }`}>
                      {t(`whistleblowingDashboard.severity.${r.severity}`, { defaultValue: r.severity })}
                    </span>
                  </td>
                  <td className="max-w-xs truncate px-4 py-2.5 text-[13px] font-medium text-foreground" title={r.subject}>{r.subject}</td>
                  <td className="px-4 py-2.5">
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${STATUS_BADGE[r.status] || ""}`}>
                      {t(`whistleblowingDashboard.status.${r.status}`, { defaultValue: r.status.replace(/_/g, " ") })}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-[13px] text-muted-foreground"><time dateTime={r.created_at} className="tabular-nums">{formatDate(r.created_at)}</time></td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        ) : (
          <div className="flex min-h-56 flex-col items-center justify-center px-6 py-12 text-center">
            <span aria-hidden="true" className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <FileSearch className="h-6 w-6" />
            </span>
            <h2 className="text-base font-semibold text-foreground">{t("whistleblowingDashboard.empty.noReports")}</h2>
          </div>
        )}
      </SurfacePanel>
    </PageShell>
  );
}
