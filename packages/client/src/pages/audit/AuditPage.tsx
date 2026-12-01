import { useAuditLogs } from "@/api/hooks";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Filter,
  History,
  RotateCcw,
  Search,
  ShieldCheck,
  UserRound,
  Workflow,
} from "lucide-react";
import { DateRangePicker } from "@/components/DateRangePicker";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  FilterPanel,
  PageShell,
  StatCard,
  StatGrid,
  SurfacePanel,
} from "@/components/ui/PagePattern";

// Searchable single-select for the Action Type filter — the action list is long
// (30+ values), so a plain <select> is hard to scan. Type to filter; click or
// Enter to choose. Kept local to the audit page since it's the only consumer.
function ActionTypeSelect({
  value,
  options,
  onChange,
  ariaLabel,
  searchPlaceholder,
  noMatchLabel,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  ariaLabel: string;
  searchPlaceholder: string;
  noMatchLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const listboxId = useId();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const activeRef = useRef<HTMLButtonElement | null>(null);

  const selected = options.find((o) => o.value === value);
  const q = query.trim().toLowerCase();
  const filtered = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Reset + focus the search box on open.
  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      const id = window.setTimeout(() => inputRef.current?.focus(), 0);
      return () => window.clearTimeout(id);
    }
  }, [open]);

  useEffect(() => setActiveIndex(0), [query]);
  // Keep the keyboard-highlighted row in view.
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const choose = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (filtered.length) setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const opt = filtered[activeIndex];
      if (opt) choose(opt.value);
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 text-left text-[13px] text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
      >
        <span className="truncate">{selected?.label}</span>
        <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute z-30 mt-1 w-full rounded-md border border-border bg-card shadow-lg">
          <div className="border-b border-border p-2">
            <div className="relative">
              <Search aria-hidden="true" className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={inputRef}
                type="search"
                role="combobox"
                name="audit-action-search"
                autoComplete="off"
                spellCheck={false}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onInputKeyDown}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                aria-expanded={open}
                aria-controls={listboxId}
                aria-activedescendant={filtered[activeIndex] ? `${listboxId}-${activeIndex}` : undefined}
                className="min-h-10 w-full rounded-md border border-border bg-card py-1.5 pl-8 pr-2 text-[13px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30"
              />
            </div>
          </div>
          <ul id={listboxId} role="listbox" aria-label={searchPlaceholder} className="max-h-60 overflow-y-auto overscroll-contain py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-[13px] text-muted-foreground">{noMatchLabel}</li>
            ) : (
              filtered.map((o, i) => {
                const isSelected = o.value === value;
                const isActive = i === activeIndex;
                return (
                  <li key={o.value}>
                    <button
                      id={`${listboxId}-${i}`}
                      ref={isActive ? activeRef : undefined}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => choose(o.value)}
                      onMouseEnter={() => setActiveIndex(i)}
                      className={`flex min-h-10 w-full items-center px-3 py-1.5 text-left text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500/30 ${
                        isSelected ? "font-medium text-brand-700 dark:text-brand-300" : "text-muted-foreground"
                      } ${isActive ? "bg-muted" : ""}`}
                    >
                      {o.label}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

// Enum values stay frozen (these are what the server sends); the human
// labels come from `audit.actions.<value>` per locale.
const AUDIT_ACTION_VALUES = [
  "", "login", "logout", "login_failed", "register", "password_change",
  "password_reset", "user_created", "user_updated", "user_deactivated",
  "user_invited", "org_updated", "subscription_created",
  "subscription_updated", "subscription_cancelled", "seat_assigned",
  "seat_revoked", "token_issued", "token_revoked", "oauth_authorize",
  "oauth_token", "profile_updated", "attendance_checkin",
  "attendance_checkout", "leave_applied", "leave_approved", "leave_rejected",
  "leave_cancelled", "document_uploaded", "document_verified",
  "announcement_created", "policy_created", "policy_acknowledged",
];

// Color-code action categories
function getActionStyle(action: string): string {
  if (action.startsWith("login") || action === "logout" || action === "register") return "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300";
  if (action.startsWith("user_") || action === "password_change" || action === "password_reset") return "bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300";
  if (action.startsWith("leave_")) return "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300";
  if (action.startsWith("attendance_")) return "bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300";
  if (action.startsWith("subscription_") || action.startsWith("seat_")) return "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300";
  if (action.startsWith("oauth_") || action.startsWith("token_")) return "bg-muted text-muted-foreground";
  if (action.startsWith("document_") || action.startsWith("policy_") || action.startsWith("announcement_")) return "bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300";
  return "bg-muted text-muted-foreground";
}

export default function AuditPage() {
  const { t, i18n } = useTranslation();
  const tx = (k: string, opts?: Record<string, unknown>) =>
    t(`audit.${k}`, opts ?? {});
  const actionLabel = (value: string) =>
    value === ""
      ? (tx("allActions") as string)
      : (t(`audit.actions.${value}`, { defaultValue: value.replace(/_/g, " ") }) as string);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const { data, isLoading } = useAuditLogs({
    page,
    action: action || undefined,
    start_date: startDate || undefined,
    end_date: endDate || undefined,
  });

  const logs = data?.data || [];
  const meta = data?.meta;
  const visibleUserCount = useMemo(
    () =>
      new Set(
        logs
          .map((log: any) => log.user_id || log.user_email)
          .filter(Boolean),
      ).size,
    [logs],
  );
  const visibleSystemEvents = useMemo(
    () => logs.filter((log: any) => !log.user_id && !log.user_email).length,
    [logs],
  );

  const hasFilters = action || startDate || endDate;

  const clearFilters = () => {
    setAction("");
    setStartDate("");
    setEndDate("");
    setPage(1);
  };

  // Use the active locale for date formatting so e.g. ES renders
  // "18 may 2026, 9:38" instead of the en-IN fallback.
  const formatDate = (d: string) =>
    new Date(d).toLocaleString(i18n.language || undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });

  const formatFilterDate = (value: string) =>
    new Intl.DateTimeFormat(i18n.language || undefined, {
      dateStyle: "medium",
      timeZone: "UTC",
    }).format(new Date(`${value}T00:00:00Z`));

  return (
    <PageShell>
      <PageHeader
        size="prominent"
        icon={History}
        title={tx("title")}
        description={tx("subtitle")}
      />

      <StatGrid>
        <StatCard icon={History} tone="brand" label={tx("stats.totalEvents", { defaultValue: "Total Events" })} value={meta?.total ?? logs.length} detail={tx("stats.allTime", { defaultValue: "Complete audit trail" })} />
        <StatCard icon={Workflow} tone="success" label={tx("stats.visibleEvents", { defaultValue: "Visible Events" })} value={logs.length} detail={tx("stats.currentPage", { defaultValue: "On this page" })} />
        <StatCard icon={UserRound} tone="violet" label={tx("stats.uniqueActors", { defaultValue: "Unique Actors" })} value={visibleUserCount} detail={tx("stats.currentPage", { defaultValue: "On this page" })} />
        <StatCard icon={ShieldCheck} tone="warning" label={tx("stats.systemEvents", { defaultValue: "System Events" })} value={visibleSystemEvents} detail={tx("stats.currentPage", { defaultValue: "On this page" })} />
      </StatGrid>

      <FilterPanel>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter aria-hidden="true" className="h-4 w-4 text-brand-600" />
            <h2 className="text-[14px] font-semibold text-foreground">{tx("filters")}</h2>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-[13px] font-semibold text-brand-600 transition-colors hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 dark:hover:bg-brand-950/40"
            >
              <RotateCcw aria-hidden="true" className="h-4 w-4" /> {tx("clearAll")}
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {/* Action Type Filter — searchable single-select */}
          <div>
            <span className="mb-1.5 block text-[12px] font-medium text-muted-foreground">{tx("actionType")}</span>
            <ActionTypeSelect
              value={action}
              options={AUDIT_ACTION_VALUES.map((value) => ({ value, label: actionLabel(value) }))}
              onChange={(v) => { setAction(v); setPage(1); }}
              ariaLabel={tx("actionType") as string}
              searchPlaceholder={tx("searchActions") as string}
              noMatchLabel={tx("noActionMatches") as string}
            />
          </div>

          {/* Date range — single composite control matching the /attendance filter.
              Replaces the old separate From/To native date inputs; Apply drives
              start_date / end_date so the query contract is unchanged. */}
          <div>
            <DateRangePicker
              from={startDate}
              to={endDate}
              label={`${t("attendance.dateFrom")} — ${t("attendance.dateTo")}`}
              onApply={(f, to2) => {
                setStartDate(f);
                setEndDate(to2);
                setPage(1);
              }}
              allowEmpty
            />
          </div>
        </div>
      </FilterPanel>

      {/* Results Summary */}
      {hasFilters && meta && (
        <div role="status" aria-live="polite" className="flex flex-wrap gap-x-1 text-[13px] text-muted-foreground">
          <span>{tx("showingResults", { count: logs.length, total: meta.total })}</span>
          {action && <span>{tx("showingFor")} <strong className="font-semibold text-foreground">{actionLabel(action)}</strong></span>}
          {startDate && <span>{tx("showingFrom")} <strong className="font-semibold text-foreground">{formatFilterDate(startDate)}</strong></span>}
          {endDate && <span>{tx("showingTo")} <strong className="font-semibold text-foreground">{formatFilterDate(endDate)}</strong></span>}
        </div>
      )}

      <SurfacePanel aria-busy={isLoading}>
        <div className="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden="true" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300">
              <History className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-[18px] font-bold text-foreground">{tx("listTitle", { defaultValue: "Audit Events" })}</h2>
              <p className="text-[12px] text-muted-foreground">{tx("recordsCount", { count: meta?.total ?? logs.length, defaultValue: "{{count}} events" })}</p>
            </div>
          </div>
          {meta && meta.total_pages > 1 && (
            <p className="text-[13px] tabular-nums text-muted-foreground">{tx("pageOf", { page: meta.page, total_pages: meta.total_pages, total: meta.total })}</p>
          )}
        </div>
        <div className="overflow-x-auto">
        <table className="w-full min-w-[900px]">
          <caption className="sr-only">{tx("tableCaption", { defaultValue: "Organization audit events" })}</caption>
          <thead className="border-b border-border bg-slate-50/90 dark:bg-slate-900/50">
            <tr>
              <th scope="col" className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{tx("colTime")}</th>
              <th scope="col" className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{tx("colAction")}</th>
              <th scope="col" className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{tx("colUser")}</th>
              <th scope="col" className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{tx("colResource")}</th>
              <th scope="col" className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{tx("colIp")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <>
                {[1, 2, 3, 4, 5].map((i) => (
                  <tr key={i} aria-hidden="true" className="animate-pulse motion-reduce:animate-none">
                    <td className="px-4 py-3"><div className="h-4 w-32 rounded bg-muted" /></td>
                    <td className="px-4 py-3"><div className="h-6 w-24 rounded-full bg-muted" /></td>
                    <td className="px-4 py-3"><div className="h-8 w-36 rounded bg-muted" /></td>
                    <td className="px-4 py-3"><div className="h-4 w-20 rounded bg-muted" /></td>
                    <td className="px-4 py-3"><div className="h-4 w-24 rounded bg-muted" /></td>
                  </tr>
                ))}
              </>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-16 text-center">
                  <Search aria-hidden="true" className="mx-auto mb-3 h-9 w-9 text-muted-foreground/50" />
                  <p className="text-[14px] font-medium text-foreground">
                    {hasFilters ? tx("noMatchingFilters") : tx("noLogs")}
                  </p>
                  {hasFilters && (
                    <button type="button" onClick={clearFilters} className="mt-2 min-h-10 rounded-lg px-3 text-[13px] font-semibold text-brand-600 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 dark:hover:bg-brand-950/40">
                      {tx("clearFilters")}
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              logs.map((log: any) => (
                <tr key={log.id} className="transition-colors hover:bg-muted/50">
                  <td className="whitespace-nowrap px-4 py-3 text-[13px] tabular-nums text-muted-foreground">{formatDate(log.created_at)}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-md px-2.5 py-1 text-[11px] font-semibold ${getActionStyle(log.action)}`}>
                      {actionLabel(log.action)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[13px] text-muted-foreground">
                    <span className="block max-w-64 truncate font-medium text-foreground">
                      {log.user_first_name
                      ? `${log.user_first_name} ${log.user_last_name || ""}`.trim()
                      : log.user_id
                        ? (tx("userHash", { id: log.user_id }) as string)
                        : (tx("system") as string)}
                    </span>
                    {log.user_email && (
                      <span className="block max-w-64 truncate text-[11px]" title={log.user_email}>{log.user_email}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[13px] text-muted-foreground">
                    {log.resource_type ? (
                      <span translate="no" className="break-words text-[12px]">
                        {log.resource_type}
                        {log.resource_id && <span className="text-muted-foreground ml-1">#{log.resource_id}</span>}
                      </span>
                    ) : (
                      <span aria-label={tx("notAvailable", { defaultValue: "Not available" }) as string} className="text-muted-foreground/50">—</span>
                    )}
                  </td>
                  <td translate="no" className="px-4 py-3 font-mono text-[13px] tabular-nums text-muted-foreground">{log.ip_address || "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        </div>

        {meta && meta.total_pages > 1 && (
          <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13px] tabular-nums text-muted-foreground">
              {tx("pageOf", { page: meta.page, total_pages: meta.total_pages, total: meta.total })}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page === 1}
                aria-label={t("common.previous")}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-4 text-[13px] font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30"
              >
                <ChevronLeft aria-hidden="true" className="h-4 w-4" /> {t("common.previous")}
              </button>
              <button
                type="button"
                onClick={() => setPage((current) => current + 1)}
                disabled={page >= meta.total_pages}
                aria-label={t("common.next")}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-4 text-[13px] font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30"
              >
                {t("common.next")} <ChevronRight aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </SurfacePanel>
    </PageShell>
  );
}
