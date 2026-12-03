import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  BarChart3,
  Box,
  ChevronRight,
  Clock3,
  Database,
  Package,
  UserCheck,
  Wrench,
} from "lucide-react";
import api from "@/api/client";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell, StatCard } from "@/components/ui/PagePattern";
import { Panel } from "@/components/ui/Panel";
import { cn } from "@/lib/utils";

type AssetActivity = {
  id: string;
  action: string;
  asset_id: string;
  asset_tag: string;
  asset_name: string;
  performed_by_name?: string | null;
  notes?: string | null;
  created_at: string;
};

type ExpiringWarranty = {
  id: string;
  asset_tag: string;
  name: string;
  warranty_expiry: string;
  assigned_to_name?: string | null;
};

type AssetDashboard = {
  total: number;
  available: number;
  assigned: number;
  in_repair: number;
  retired: number;
  lost: number;
  damaged: number;
  expiring_warranties?: ExpiringWarranty[];
  category_breakdown?: Array<{ category: string; count: number }>;
  top_assignees?: Array<{ user_id: string; name: string; count: number }>;
  recent_activity?: AssetActivity[];
};

const ACTION_BADGES: Record<string, string> = {
  created: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  assigned: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  returned: "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300",
  sent_to_repair: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  repaired: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  retired: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  lost: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
  found: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  damaged: "bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300",
  updated: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300",
};

const ACTIVITY_FILTERS = [
  "all",
  "assigned",
  "returned",
  "updated",
  "retired",
  "created",
  "lost",
] as const;

function useDashboard() {
  return useQuery<AssetDashboard>({
    queryKey: ["asset-dashboard"],
    queryFn: () => api.get("/assets/dashboard").then((response) => response.data.data),
  });
}

export default function AssetDashboardPage() {
  const { t, i18n } = useTranslation();
  const { data: stats, isLoading, isError, refetch } = useDashboard();
  const [activityFilter, setActivityFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [assigneeSort, setAssigneeSort] = useState<"assets" | "name">("assets");

  const formatDate = useMemo(
    () => new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium" }),
    [i18n.language],
  );
  const formatDateTime = useMemo(
    () => new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium", timeStyle: "short" }),
    [i18n.language],
  );

  if (isLoading) {
    return (
      <PageShell>
        <div className="flex min-h-64 items-center justify-center" role="status">
          <span className="text-sm text-muted-foreground">{t("assetDashboard.loading")}</span>
        </div>
      </PageShell>
    );
  }

  if (isError || !stats) {
    return (
      <PageShell>
        <div
          role="alert"
          className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-rose-200 bg-background px-6 py-10 text-center shadow-sm dark:border-rose-900/50"
        >
          <span
            aria-hidden="true"
            className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300"
          >
            <AlertTriangle className="h-6 w-6" />
          </span>
          <h1 className="text-lg font-semibold text-foreground">
            {t("assetDashboard.errorTitle", {
              defaultValue: "Unable to load the asset dashboard",
            })}
          </h1>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            {t("assetDashboard.errorDescription", {
              defaultValue: "We couldn't load the latest asset data. Check your connection and try again.",
            })}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-brand-600 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            {t("common.retry", { defaultValue: "Try again" })}
          </button>
        </div>
      </PageShell>
    );
  }

  const statCards = [
    { label: t("assetDashboard.totalAssets"), value: stats.total, icon: Package, tone: "brand" as const, to: "/assets" },
    { label: t("assetDashboard.available"), value: stats.available, icon: Box, tone: "success" as const, to: "/assets?status=available" },
    { label: t("assetDashboard.assigned"), value: stats.assigned, icon: UserCheck, tone: "brand" as const, to: "/assets?status=assigned" },
    { label: t("assetDashboard.inRepair"), value: stats.in_repair, icon: Wrench, tone: "warning" as const, to: "/assets?status=in_repair" },
    { label: t("assetDashboard.lostDamaged"), value: (stats.lost || 0) + (stats.damaged || 0), icon: AlertTriangle, tone: "danger" as const, to: "/assets" },
    { label: t("assetDashboard.retired"), value: stats.retired || 0, icon: Archive, tone: "violet" as const, to: "/assets?status=retired" },
  ];

  const accounted =
    (stats.available || 0) +
    (stats.assigned || 0) +
    (stats.in_repair || 0) +
    (stats.lost || 0) +
    (stats.damaged || 0) +
    (stats.retired || 0);
  const unaccounted = Math.max(0, (stats.total || 0) - accounted);
  const activities = stats.recent_activity || [];
  const filteredActivities = activityFilter === "all"
    ? activities
    : activities.filter((activity) => activity.action === activityFilter);
  const categories = stats.category_breakdown || [];
  const filteredCategories = categoryFilter === "all"
    ? categories
    : categories.filter((category) => category.category === categoryFilter);
  const visibleCategories = showAllCategories
    ? filteredCategories
    : filteredCategories.slice(0, 8);
  const sortedAssignees = [...(stats.top_assignees || [])].sort((left, right) => (
    assigneeSort === "name"
      ? left.name.localeCompare(right.name, i18n.language)
      : right.count - left.count || left.name.localeCompare(right.name, i18n.language)
  ));

  return (
    <PageShell>
      <PageHeader
        size="prominent"
        icon={Database}
        title={t("assetDashboard.title")}
        description={t("assetDashboard.subtitle")}
        actions={(
          <Link
            to="/assets"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            {t("assetDashboard.viewAllAssets")}
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        )}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {statCards.map((card) => (
          <Link
            key={card.label}
            to={card.to}
            className="group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            <StatCard
              label={card.label}
              value={card.value}
              icon={card.icon}
              tone={card.tone}
              className="h-full transition-colors duration-150 group-hover:border-brand-300"
            />
          </Link>
        ))}
      </div>

      {unaccounted > 0 && (
        <div className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100 sm:flex-row sm:items-center sm:justify-between">
          <span className="tabular-nums">{t("assetDashboard.unaccounted", { count: unaccounted })}</span>
          <Link
            to="/assets"
            className="w-fit rounded-md font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
          >
            {t("assetDashboard.viewAll")}
          </Link>
        </div>
      )}

      {!!stats.expiring_warranties?.length && (
        <section className="overflow-hidden rounded-xl border border-amber-200 bg-amber-50 shadow-sm dark:border-amber-900/50 dark:bg-amber-950/30">
          <div className="flex items-center gap-3 border-b border-amber-200 px-4 py-3 dark:border-amber-900/50">
            <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <h2 className="text-sm font-semibold text-amber-950 dark:text-amber-100">
              {t("assetDashboard.warrantiesExpiring", { count: stats.expiring_warranties.length })}
            </h2>
          </div>
          <div className="divide-y divide-amber-200/80 dark:divide-amber-900/40">
            {stats.expiring_warranties.slice(0, 5).map((asset) => (
              <Link
                key={asset.id}
                to={`/assets/${asset.id}`}
                className="group flex min-h-12 flex-col gap-1 px-4 py-3 transition-colors duration-150 hover:bg-amber-100/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-600 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-amber-950 dark:text-amber-100">
                    {asset.asset_tag} · {asset.name}
                  </span>
                  {asset.assigned_to_name && (
                    <span className="mt-0.5 block truncate text-xs text-amber-800 dark:text-amber-300">{asset.assigned_to_name}</span>
                  )}
                </span>
                <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                  {t("assetDashboard.expires", { date: formatDate.format(new Date(asset.warranty_expiry)) })}
                  <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel
          title={t("assetDashboard.byCategory")}
          icon={BarChart3}
          action={categories.length > 0 ? (
            <div>
              <label className="sr-only" htmlFor="asset-dashboard-category-filter">
                {t("assetDashboard.categoryFilter", { defaultValue: "Filter asset categories" })}
              </label>
              <select
                id="asset-dashboard-category-filter"
                value={categoryFilter}
                onChange={(event) => {
                  setCategoryFilter(event.target.value);
                  setShowAllCategories(false);
                }}
                className="min-h-9 max-w-48 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <option value="all">{t("assetDashboard.allCategories", { defaultValue: "All Categories" })}</option>
                {categories.map((category) => (
                  <option key={category.category} value={category.category}>{category.category}</option>
                ))}
              </select>
            </div>
          ) : undefined}
          bodyClassName="p-4"
        >
          {visibleCategories.length ? (
            <div className="space-y-4">
              {visibleCategories.map((category) => {
                const percentage = stats.total > 0 ? Math.round((category.count / stats.total) * 100) : 0;
                return (
                  <div key={category.category} className="min-w-0">
                    <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                      <span className="truncate font-medium text-foreground">{category.category}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">{category.count} ({percentage}%)</span>
                    </div>
                    <div
                      className="h-2 overflow-hidden rounded-full bg-muted"
                      role="progressbar"
                      aria-label={t("assetDashboard.categoryShare", {
                        defaultValue: "{{category}} represents {{percentage}}% of assets",
                        category: category.category,
                        percentage,
                      })}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percentage}
                    >
                      <div className="h-full rounded-full bg-brand-500" style={{ width: `${percentage}%` }} />
                    </div>
                  </div>
                );
              })}
              {filteredCategories.length > 8 && (
                <button
                  type="button"
                  onClick={() => setShowAllCategories((current) => !current)}
                  className="inline-flex min-h-10 w-full items-center justify-center rounded-lg bg-muted px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  {showAllCategories
                    ? t("common.showLess", { defaultValue: "Show less" })
                    : t("assetDashboard.showMoreCategories", {
                      defaultValue: "Show {{count}} more categories",
                      count: filteredCategories.length - 8,
                    })}
                </button>
              )}
            </div>
          ) : (
            <EmptyState
              icon={Package}
              title={categoryFilter === "all"
                ? t("assetDashboard.noAssets")
                : t("assetDashboard.noAssetsInCategory", { defaultValue: "No assets in this category" })}
              action={categoryFilter !== "all" ? (
                <button
                  type="button"
                  onClick={() => setCategoryFilter("all")}
                  className="inline-flex min-h-10 items-center justify-center rounded-lg border border-border bg-background px-4 text-sm font-semibold text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  {t("common.reset", { defaultValue: "Reset filter" })}
                </button>
              ) : undefined}
              className="py-10"
            />
          )}
        </Panel>

        <Panel
          title={t("assetDashboard.topAssignees")}
          icon={UserCheck}
          action={sortedAssignees.length > 0 ? (
            <div>
              <label className="sr-only" htmlFor="asset-dashboard-assignee-sort">
                {t("assetDashboard.assigneeSort", { defaultValue: "Sort top assignees" })}
              </label>
              <select
                id="asset-dashboard-assignee-sort"
                value={assigneeSort}
                onChange={(event) => setAssigneeSort(event.target.value as "assets" | "name")}
                className="min-h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <option value="assets">{t("assetDashboard.byAssets", { defaultValue: "By Assets" })}</option>
                <option value="name">{t("assetDashboard.byName", { defaultValue: "By Name" })}</option>
              </select>
            </div>
          ) : undefined}
          bodyClassName="p-3"
        >
          {sortedAssignees.length ? (
            <div className="space-y-2">
              {sortedAssignees.map((assignee, index) => (
                <Link
                  key={assignee.user_id}
                  to={`/assets?assigned_to=${assignee.user_id}`}
                  className="group flex min-h-14 items-center justify-between gap-3 rounded-lg border border-transparent px-3 py-2 transition-colors duration-150 hover:border-border hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-violet-700 dark:bg-violet-950/40 dark:text-violet-300">
                      {assignee.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || index + 1}
                    </span>
                    <span className="truncate text-sm font-semibold text-foreground">{assignee.name}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-950/40 dark:text-brand-300">
                    {t("assetDashboard.assetsCount", { count: assignee.count })}
                    <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState icon={UserCheck} title={t("assetDashboard.noAssignments")} className="py-10" />
          )}
        </Panel>
      </div>

      <Panel
        title={t("assetDashboard.recentActivity")}
        icon={Clock3}
        action={activities.length > 0 ? (
          <div
            className="flex max-w-full flex-wrap items-center gap-1"
            role="group"
            aria-label={t("assetDashboard.recentActivity")}
          >
            {ACTIVITY_FILTERS.map((action) => (
              <button
                key={action}
                type="button"
                aria-pressed={activityFilter === action}
                onClick={() => setActivityFilter(action)}
                className={cn(
                  "min-h-9 rounded-lg px-3 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                  activityFilter === action
                    ? "bg-brand-600 text-white"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {action === "all"
                  ? t("assetDashboard.viewAll")
                  : t(`assetDashboard.action.${action}`, { defaultValue: action.replace(/_/g, " ") })}
              </button>
            ))}
          </div>
        ) : undefined}
        bodyClassName="divide-y divide-border"
      >
        {filteredActivities.length ? filteredActivities.map((activity) => (
          <Link
            key={activity.id}
            to={`/assets/${activity.asset_id}`}
            className="group grid min-h-16 grid-cols-1 gap-2 px-4 py-3 transition-colors duration-150 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center"
          >
            <span className={cn("w-fit rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize", ACTION_BADGES[activity.action] || "bg-muted text-muted-foreground")}>
              {t(`assetDashboard.action.${activity.action}`, { defaultValue: activity.action.replace(/_/g, " ") })}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-foreground group-hover:text-brand-700 dark:group-hover:text-brand-300">
                {activity.asset_tag} · {activity.asset_name}
              </span>
              <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                {[activity.notes, activity.performed_by_name].filter(Boolean).join(" · ")}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-2 text-xs tabular-nums text-muted-foreground">
              {formatDateTime.format(new Date(activity.created_at))}
              <ChevronRight
                aria-hidden="true"
                className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
              />
            </span>
          </Link>
        )) : (
          <EmptyState icon={Clock3} title={t("assetDashboard.noActivity")} className="py-10" />
        )}
      </Panel>
    </PageShell>
  );
}
