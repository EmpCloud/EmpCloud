import "./feedback-list.css";
import { Link } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import api from "@/api/client";
import { useAuthStore } from "@/lib/auth-store";
import {
  MessageSquare,
  Send,
  Star,
  Hourglass,
  CalendarDays,
  ChevronDown,
  Users,
  Clock,
  CheckCircle,
  AlertTriangle,
  Eye,
  Archive,
  Search,
  Filter,
  Reply,
  Trash2,
  X,
} from "lucide-react";

const HR_ROLES = ["hr_admin", "org_admin", "super_admin"];

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: typeof Clock }> = {
  new: { label: "New", color: "bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300", icon: Clock },
  acknowledged: { label: "Acknowledged", color: "bg-yellow-100 dark:bg-yellow-950/40 text-yellow-700 dark:text-yellow-300", icon: Eye },
  under_review: { label: "Under Review", color: "bg-purple-100 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300", icon: Search },
  resolved: { label: "Resolved", color: "bg-green-100 dark:bg-green-950/40 text-green-700 dark:text-green-300", icon: CheckCircle },
  archived: { label: "Archived", color: "bg-muted text-muted-foreground", icon: Archive },
};

const CATEGORY_COLORS: Record<string, string> = {
  workplace: "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300",
  management: "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300",
  process: "bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300",
  culture: "bg-pink-50 dark:bg-pink-950/40 text-pink-700 dark:text-pink-300",
  harassment: "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300",
  safety: "bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300",
  suggestion: "bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300",
  other: "bg-muted text-muted-foreground",
};

const SENTIMENT_COLORS: Record<string, string> = {
  positive: "text-green-600 dark:text-green-400",
  neutral: "text-muted-foreground",
  negative: "text-red-600 dark:text-red-400",
};

const CATEGORIES = [
  "workplace", "management", "process", "culture", "harassment", "safety", "suggestion", "other",
];
const STATUSES = ["new", "acknowledged", "under_review", "resolved", "archived"];

function FeedbackModal({ title, onClose, restoreFocus, children, busy = false }: { title: string; onClose: () => void; restoreFocus: () => void; children: React.ReactNode; busy?: boolean }) {
  const { t } = useTranslation();
  return <Dialog.Root open onOpenChange={open => { if (!open && !busy) onClose(); }}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" /><Dialog.Content aria-describedby={undefined} className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-6 shadow-xl max-h-[90vh] overflow-y-auto" onCloseAutoFocus={event => { event.preventDefault(); restoreFocus(); }} onEscapeKeyDown={event => { if (busy) event.preventDefault(); }} onPointerDownOutside={event => { if (busy) event.preventDefault(); }}><div className="mb-4 flex items-center justify-between gap-4"><Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title><Dialog.Close asChild><button disabled={busy} aria-label={t("common.close")} className="rounded-lg p-2 hover:bg-muted"><X size={20} aria-hidden="true" /></button></Dialog.Close></div>{children}</Dialog.Content></Dialog.Portal></Dialog.Root>;
}

export default function FeedbackListPage() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const dialogReturnFocus = useRef<HTMLButtonElement | null>(null);
  const restoreFocus = () => dialogReturnFocus.current?.isConnected ? dialogReturnFocus.current.focus() : document.getElementById("feedback-list-title")?.focus();
  const user = useAuthStore((s) => s.user);
  const isHR = !!(user && HR_ROLES.includes(user.role));
  const [page, setPage] = useState(1);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  // Respond modal state
  const [respondingTo, setRespondingTo] = useState<any>(null);
  const [responseText, setResponseText] = useState("");

  // Status update modal state
  const [statusUpdateId, setStatusUpdateId] = useState<number | null>(null);
  const [newStatus, setNewStatus] = useState("");

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; subject: string } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["feedback-list", page, categoryFilter, statusFilter, urgentOnly, searchTerm],
    queryFn: () =>
      api
        .get("/feedback", {
          params: {
            page,
            category: categoryFilter || undefined,
            status: statusFilter || undefined,
            is_urgent: urgentOnly ? true : undefined,
            search: searchTerm || undefined,
          },
        })
        .then((r) => r.data),
  });

  const { data: dashboardData, isError: statsError } = useQuery({
    queryKey: ["feedback-list-stats"],
    queryFn: () => api.get("/feedback/dashboard").then((r) => r.data),
  });

  const statusCounts: Record<string, number> = {};
  const byStatus = dashboardData?.data?.byStatus || [];
  for (const row of byStatus) {
    statusCounts[row.status] = Number(row.count) || 0;
  }

  const respondMutation = useMutation({
    mutationFn: ({ id, admin_response }: { id: number; admin_response: string }) =>
      api.post(`/feedback/${id}/respond`, { admin_response }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["feedback-list"] });
      qc.invalidateQueries({ queryKey: ["feedback-list-stats"] });
      qc.invalidateQueries({ queryKey: ["feedback-dashboard"] });
      setRespondingTo(null);
      setResponseText("");
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      api.put(`/feedback/${id}/status`, { status }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["feedback-list"] });
      qc.invalidateQueries({ queryKey: ["feedback-list-stats"] });
      qc.invalidateQueries({ queryKey: ["feedback-dashboard"] });
      setStatusUpdateId(null);
      setNewStatus("");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/feedback/${id}`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["feedback-list"] });
      qc.invalidateQueries({ queryKey: ["feedback-list-stats"] });
      qc.invalidateQueries({ queryKey: ["feedback-dashboard"] });
      dialogReturnFocus.current = null;
      setDeleteTarget(null);
      setDeleteError(null);
    },
    onError: (err: any) =>
      setDeleteError(err?.response?.data?.error?.message || t("feedback.list.deleteFailed")),
  });

  const feedbackList = data?.data || [];
  const meta = data?.meta;

  return (
    <div className="feedback-list-ui">
      <div className="fl-header">
        <span className="fl-brand"><MessageSquare aria-hidden="true" /></span>
        <div>
          <h1 id="feedback-list-title" tabIndex={-1} className="text-xl font-semibold tracking-tight text-foreground">{t("feedback.list.title")}</h1>
          <p className="text-muted-foreground mt-1">{t("feedback.list.subtitle")}</p>
        </div>
        <Link to="/feedback/submit" className="fl-submit"><Send size={18} aria-hidden="true" />{t("nav.submitFeedback")}</Link>
      </div>

      {/* Status Count Cards */}
      <div className="fl-stats">
        {(["new", "acknowledged", "under_review", "resolved"] as const).map((s) => {
          const cfg = STATUS_CONFIG[s];
          const Icon = s === "new" ? MessageSquare : s === "acknowledged" ? Star : s === "under_review" ? Hourglass : cfg.icon;
          const active = statusFilter === s;
          return (
            <button
              key={s}
              type="button"
              onClick={() => {
                setStatusFilter(active ? "" : s);
                setPage(1);
              }}
              aria-pressed={active}
              className={`fl-stat fl-stat-${s} ${active ? "is-active" : ""}`}
            >
              <span className="fl-stat-icon"><Icon aria-hidden="true" /></span>
              <span><strong>{statsError || !dashboardData ? "—" : new Intl.NumberFormat(i18n.language).format(statusCounts[s] ?? 0)}</strong><span>{t(`feedback.list.status.${s}`)}</span></span>
              <svg viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden="true"><path d="M0 50 Q80 15 160 55 T310 40 T400 25 V80 H0Z" /></svg>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="fl-filters">
        <div className="fl-filter-title">
          <Filter className="h-4 w-4" /> {t("feedback.list.filters")}
        </div>
        <div className="fl-filter-fields">
          <select
            aria-label={t("feedback.list.allCategories")}
            value={categoryFilter}
            onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
            className="bg-card text-foreground px-3 py-2 border border-border rounded-md text-[13px]"
          >
            <option value="">{t("feedback.list.allCategories")}</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{t(`feedback.list.category.${c}`)}</option>
            ))}
          </select>

          <select
            aria-label={t("feedback.list.allStatuses")}
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="bg-card text-foreground px-3 py-2 border border-border rounded-md text-[13px]"
          >
            <option value="">{t("feedback.list.allStatuses")}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{t(`feedback.list.status.${s}`)}</option>
            ))}
          </select>

          <label className="bg-card text-foreground flex items-center gap-2 px-3 py-2 border border-border rounded-md text-[13px] cursor-pointer">
            <input
              type="checkbox"
              checked={urgentOnly}
              onChange={(e) => { setUrgentOnly(e.target.checked); setPage(1); }}
              className="h-4 w-4 rounded border-border text-red-600 dark:text-red-400 focus:ring-red-500"
            />
            <AlertTriangle className="h-4 w-4 text-red-500" />
            {t("feedback.list.urgentOnly")}
          </label>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              aria-label={t("feedback.list.searchPlaceholder")}
              type="search"
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
              placeholder={t("feedback.list.searchPlaceholder")}
              className="bg-card text-foreground w-full pl-9 pr-3 py-2 border border-border rounded-md text-[13px]"
            />
          </div>
        </div>
      </div>

      {/* Feedback Cards */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="bg-card rounded-lg border border-border p-8 text-center text-muted-foreground">
            {t("feedback.list.loading")}
          </div>
        ) : isError ? (
          <div role="alert" className="fl-state"><AlertTriangle aria-hidden="true" /><p>{t("feedbackDashboard.loadError")}</p><button onClick={() => refetch()} disabled={isFetching}>{t("common.retry")}</button></div>
        ) : feedbackList.length === 0 ? (
          <div className="bg-card rounded-lg border border-border p-8 text-center text-muted-foreground">
            <MessageSquare className="h-8 w-8 mx-auto mb-3 opacity-50" />
            <p>{t("feedback.list.empty")}</p>
          </div>
        ) : (
          feedbackList.map((f: any) => {
            const statusCfg = STATUS_CONFIG[f.status] || STATUS_CONFIG.new;
            const StatusIcon = statusCfg.icon;
            const catColor = CATEGORY_COLORS[f.category] || CATEGORY_COLORS.other;
            const sentimentColor = SENTIMENT_COLORS[f.sentiment] || SENTIMENT_COLORS.neutral;

            return (
              <details key={f.id} open className={`fl-feedback ${f.is_urgent ? "is-urgent" : ""}`}>
                <summary className="fl-summary">
                  <span className="fl-message-icon"><MessageSquare aria-hidden="true" /></span>
                  <div className="fl-summary-body">
                    <h2>{f.subject}</h2>
                    <p>{f.message}</p>
                    <div className="fl-badges">
                      <span className={`fl-badge ${catColor}`}>{t(`feedback.list.category.${f.category}`, { defaultValue: f.category })}</span>
                      <span className={`fl-badge ${statusCfg.color}`}><StatusIcon size={13} aria-hidden="true" />{t(`feedback.list.status.${f.status}`, { defaultValue: statusCfg.label })}</span>
                      {f.sentiment && <span className={`fl-badge fl-sentiment ${sentimentColor}`}><MessageSquare size={13} aria-hidden="true" />{t(`feedback.list.sentiment.${f.sentiment}`, { defaultValue: f.sentiment })}</span>}
                      {Boolean(f.is_urgent) && <span className="fl-badge fl-urgent"><AlertTriangle size={13} aria-hidden="true" />{t("feedback.list.urgent")}</span>}
                    </div>
                  </div>
                  <time dateTime={f.created_at}><CalendarDays size={15} aria-hidden="true" />{new Date(f.created_at).toLocaleString(i18n.language, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</time>
                  <ChevronDown className="fl-chevron" size={18} aria-hidden="true" />
                </summary>
                <div className="fl-expanded">
                  {f.admin_response && (
                    <div className="fl-response">
                      <p className="fl-response-label"><Users size={19} aria-hidden="true" />{t("feedback.list.hrResponse")}</p>
                      <p className="text-[13px] text-brand-800 dark:text-brand-200">{f.admin_response}</p>
                    </div>
                  )}

                  <div className="fl-row-actions">
                    <button
                      onClick={(event) => { dialogReturnFocus.current = event.currentTarget; respondMutation.reset(); setRespondingTo(f); setResponseText(f.admin_response || ""); }}
                      className="flex items-center gap-1.5 text-xs font-medium text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 border border-brand-200 px-3 py-1.5 rounded-md hover:bg-brand-50 dark:hover:bg-brand-950/40"
                    >
                      <Reply className="h-3.5 w-3.5" />
                      {f.admin_response ? t("feedback.list.editResponse") : t("feedback.list.respond")}
                    </button>
                    <button
                      onClick={(event) => { dialogReturnFocus.current = event.currentTarget; statusMutation.reset(); setStatusUpdateId(f.id); setNewStatus(f.status); }}
                      className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground border border-border px-3 py-1.5 rounded-md hover:bg-muted"
                    >
                      {t("feedback.list.updateStatus")}
                    </button>
                    {isHR && (
                      <button
                        onClick={(event) => { dialogReturnFocus.current = event.currentTarget; setDeleteTarget({ id: f.id, subject: f.subject }); setDeleteError(null); }}
                        className="flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 border border-red-200 px-3 py-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {t("feedback.list.delete")}
                      </button>
                    )}
                  </div>
                </div>
              </details>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {meta && meta.total_pages > 1 && (
        <div className="flex items-center justify-between mt-6">
          <p className="text-sm text-muted-foreground">
            {t("feedback.list.pageOf", { page: meta.page, total_pages: meta.total_pages, total: meta.total })}
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="bg-card text-foreground px-3 py-1.5 text-[13px] border border-border rounded-md hover:bg-muted transition-colors disabled:opacity-50"
            >
              {t("feedback.list.previous")}
            </button>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= meta.total_pages}
              className="bg-card text-foreground px-3 py-1.5 text-[13px] border border-border rounded-md hover:bg-muted transition-colors disabled:opacity-50"
            >
              {t("feedback.list.next")}
            </button>
          </div>
        </div>
      )}

      {respondingTo && <FeedbackModal title={t("feedback.list.respondTitle")} onClose={() => setRespondingTo(null)} restoreFocus={restoreFocus} busy={respondMutation.isPending}>
        <p className="mb-4 rounded-lg bg-muted p-3 text-sm">{respondingTo.subject}</p>
        <label htmlFor="feedback-response" className="mb-2 block text-sm font-medium">{t("feedback.list.hrResponse")}</label>
        <textarea id="feedback-response" value={responseText} onChange={event => setResponseText(event.target.value)} className="mb-4 min-h-[120px] w-full rounded-lg border border-border bg-card p-3 text-sm" placeholder={t("feedback.list.responsePlaceholder")} />
        {respondMutation.isError && <p role="alert" className="mb-4 text-sm text-red-600">{t("common.error")}</p>}
        <div className="flex justify-end gap-3"><button disabled={respondMutation.isPending} onClick={() => setRespondingTo(null)} className="rounded-lg border border-border px-4 py-2 text-sm">{t("common.cancel")}</button><button disabled={respondMutation.isPending || !responseText.trim()} onClick={() => respondMutation.mutate({ id: respondingTo.id, admin_response: responseText })} className="rounded-lg bg-brand-600 px-4 py-2 text-sm text-white disabled:opacity-50">{respondMutation.isPending ? t("feedback.list.sending") : t("feedback.list.sendResponse")}</button></div>
      </FeedbackModal>}
      {statusUpdateId !== null && <FeedbackModal title={t("feedback.list.updateStatusTitle")} onClose={() => setStatusUpdateId(null)} restoreFocus={restoreFocus} busy={statusMutation.isPending}>
        <label htmlFor="feedback-status" className="mb-2 block text-sm font-medium">{t("feedback.list.updateStatus")}</label>
        <select id="feedback-status" value={newStatus} onChange={event => setNewStatus(event.target.value)} className="mb-4 w-full rounded-lg border border-border bg-card p-3 text-sm">{STATUSES.map(status => <option key={status} value={status}>{t(`feedback.list.status.${status}`)}</option>)}</select>
        {statusMutation.isError && <p role="alert" className="mb-4 text-sm text-red-600">{t("common.error")}</p>}
        <div className="flex justify-end gap-3"><button disabled={statusMutation.isPending} onClick={() => setStatusUpdateId(null)} className="rounded-lg border border-border px-4 py-2 text-sm">{t("common.cancel")}</button><button disabled={statusMutation.isPending} onClick={() => statusMutation.mutate({ id: statusUpdateId, status: newStatus })} className="rounded-lg bg-brand-600 px-4 py-2 text-sm text-white disabled:opacity-50">{statusMutation.isPending ? t("feedback.list.updating") : t("feedback.list.update")}</button></div>
      </FeedbackModal>}
      {deleteTarget && <FeedbackModal title={t("feedback.list.deleteTitle")} onClose={() => setDeleteTarget(null)} restoreFocus={restoreFocus} busy={deleteMutation.isPending}>
        <p className="mb-4 text-sm text-muted-foreground">{t("feedback.list.deleteConfirm", { subject: deleteTarget.subject })}</p>
        {deleteError && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{deleteError}</p>}
        <div className="flex justify-end gap-3"><button autoFocus disabled={deleteMutation.isPending} onClick={() => setDeleteTarget(null)} className="rounded-lg border border-border px-4 py-2 text-sm">{t("common.cancel")}</button><button disabled={deleteMutation.isPending} onClick={() => deleteMutation.mutate(deleteTarget.id)} className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white disabled:opacity-50">{deleteMutation.isPending ? t("feedback.list.deleting") : t("feedback.list.delete")}</button></div>
      </FeedbackModal>}
    </div>
  );
}
