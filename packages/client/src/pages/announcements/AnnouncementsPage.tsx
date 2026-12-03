import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/api/client";
import { useAuthStore } from "@/lib/auth-store";
import { usePermissions } from "@/lib/use-permissions";
import {
  Megaphone,
  Plus,
  Check,
  AlertTriangle,
  AlertCircle,
  Info,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Pencil,
  Radio,
  Clock3,
  Archive,
  Search,
  SlidersHorizontal,
  CalendarDays,
} from "lucide-react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { showToast } from "@/components/ui/Toast";
import RichTextEditor, { isRichTextEmpty } from "@/components/ui/RichTextEditor";
import { PageShell } from "@/components/ui/PagePattern";
import { cn } from "@/lib/utils";

// Roles for the targeting dropdown. Labels come from i18n
// (announcements.page.roles.*).
const AVAILABLE_ROLES = ["employee", "manager", "hr_admin", "org_admin"];

// Priority → colour + icon. Label text comes from i18n
// (announcements.page.priority.*).
const PRIORITY_CONFIG: Record<string, { color: string; icon: typeof Info }> = {
  urgent: { color: "bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-900/50", icon: AlertCircle },
  high: { color: "bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-900/50", icon: AlertTriangle },
  normal: { color: "bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-900/50", icon: Info },
  low: { color: "bg-muted text-muted-foreground border-border", icon: Info },
};

const HR_ROLES = ["hr_admin", "org_admin", "super_admin"];
const ANNOUNCEMENTS_PER_PAGE = 10;
const ANNOUNCEMENTS_PER_PAGE_OPTIONS = [10, 25, 50];

type AnnouncementStatus = "active" | "scheduled" | "archived";
type AnnouncementFilter = "all" | AnnouncementStatus;

function getAnnouncementStatus(announcement: any): AnnouncementStatus {
  const now = Date.now();
  const publishTime = announcement.published_at
    ? new Date(announcement.published_at).getTime()
    : null;
  const expiryTime = announcement.expires_at
    ? new Date(announcement.expires_at).getTime()
    : null;

  if (announcement.is_active === false || (expiryTime !== null && expiryTime <= now)) {
    return "archived";
  }
  if (publishTime !== null && publishTime > now) return "scheduled";
  return "active";
}

function stripHtml(value: string) {
  return value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function MetricBars({ tone }: { tone: "blue" | "green" | "amber" | "rose" }) {
  const tones = {
    blue: "bg-blue-400",
    green: "bg-emerald-400",
    amber: "bg-amber-300",
    rose: "bg-rose-300",
  };

  return (
    <span aria-hidden="true" className="absolute bottom-4 right-4 flex items-end gap-1 opacity-70">
      {[10, 15, 21, 27, 34].map((height) => (
        <span key={height} className={cn("w-1.5 rounded-sm", tones[tone])} style={{ height }} />
      ))}
    </span>
  );
}

function AnnouncementMetric({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  icon: typeof Megaphone;
  tone: "blue" | "green" | "amber" | "rose";
}) {
  const tones = {
    blue: "border-blue-100 bg-gradient-to-br from-white to-blue-50/80 text-blue-600 dark:from-card dark:to-blue-950/20",
    green: "border-emerald-100 bg-gradient-to-br from-white to-emerald-50/80 text-emerald-600 dark:from-card dark:to-emerald-950/20",
    amber: "border-amber-100 bg-gradient-to-br from-white to-amber-50/80 text-amber-600 dark:from-card dark:to-amber-950/20",
    rose: "border-rose-100 bg-gradient-to-br from-white to-rose-50/80 text-rose-600 dark:from-card dark:to-rose-950/20",
  };
  const iconTones = {
    blue: "bg-blue-100/80 text-blue-600 dark:bg-blue-950/50",
    green: "bg-emerald-100/80 text-emerald-600 dark:bg-emerald-950/50",
    amber: "bg-amber-100/80 text-amber-600 dark:bg-amber-950/50",
    rose: "bg-rose-100/80 text-rose-600 dark:bg-rose-950/50",
  };

  return (
    <section className={cn("relative min-h-[88px] overflow-hidden rounded-xl border p-4 shadow-sm", tones[tone])}>
      <div className="relative z-10 flex items-center gap-3">
        <span className={cn("inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", iconTones[tone])}>
          <Icon aria-hidden="true" className="h-5 w-5" />
        </span>
        <div>
          <p className="text-2xl font-bold leading-none tabular-nums text-foreground">{value}</p>
          <p className="mt-1.5 text-xs font-medium text-muted-foreground">{label}</p>
        </div>
      </div>
      <MetricBars tone={tone} />
    </section>
  );
}

function useAnnouncements(page: number, perPage: number) {
  return useQuery({
    queryKey: ["announcements", page, perPage],
    queryFn: () => api.get("/announcements", { params: { page, per_page: perPage } }).then((r) => r.data),
  });
}

function useUnreadCount() {
  return useQuery({
    queryKey: ["announcements-unread"],
    queryFn: () => api.get("/announcements/unread-count").then((r) => r.data.data.count),
  });
}

function useCreateAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: object) => api.post("/announcements", data).then((r) => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["announcements"] });
      qc.invalidateQueries({ queryKey: ["announcements-unread"] });
    },
  });
}

function useUpdateAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: object }) =>
      api.put(`/announcements/${id}`, data).then((r) => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["announcements"] });
      qc.invalidateQueries({ queryKey: ["announcements-unread"] });
    },
  });
}

function useMarkAsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.post(`/announcements/${id}/read`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["announcements"] });
      qc.invalidateQueries({ queryKey: ["announcements-unread"] });
    },
  });
}

function useDeleteAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/announcements/${id}`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["announcements"] });
      qc.invalidateQueries({ queryKey: ["announcements-unread"] });
    },
  });
}

export default function AnnouncementsPage() {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(ANNOUNCEMENTS_PER_PAGE);
  const [showForm, setShowForm] = useState(false);
  const [statusFilter, setStatusFilter] = useState<AnnouncementFilter>("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<"latest" | "oldest">("latest");
  const [showFilters, setShowFilters] = useState(false);
  // When set, the form is editing this announcement id; null = create mode.
  const [editId, setEditId] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  // Confirm-delete dialog state (replaces window.confirm). Holds the
  // announcement awaiting confirmation so the dialog can show its title.
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; title: string } | null>(null);
  const { data, isLoading } = useAnnouncements(page, perPage);
  const { data: unreadCount } = useUnreadCount();
  const createAnnouncement = useCreateAnnouncement();
  const updateAnnouncement = useUpdateAnnouncement();
  const markAsRead = useMarkAsRead();
  const user = useAuthStore((s) => s.user);

  const isHR = user && HR_ROLES.includes(user.role);
  // Mirror the recent custom-role fixes: server gates POST on
  // announcements:create|manage and DELETE on announcements:manage, so the
  // UI must accept the same custom-role permission grants.
  const { has } = usePermissions();
  const canManage = isHR || has("announcements:manage");
  const canCreate = isHR || has("announcements:create") || has("announcements:manage");
  const deleteAnnouncement = useDeleteAnnouncement();
  const announcements = data?.data || [];
  const meta = data?.meta;

  // The current API intentionally returns only published, non-expired active
  // announcements. Keep the UI future-ready for additional states without
  // inventing scheduled/archived records that are not returned by the API.
  const visibleStatusCounts = useMemo(() => {
    const counts: Record<AnnouncementStatus, number> = { active: 0, scheduled: 0, archived: 0 };
    announcements.forEach((announcement: any) => {
      counts[getAnnouncementStatus(announcement)] += 1;
    });
    if (counts.scheduled === 0 && counts.archived === 0 && typeof meta?.total === "number") {
      counts.active = meta.total;
    }
    return counts;
  }, [announcements, meta?.total]);

  const totalAnnouncements = typeof meta?.total === "number" ? meta.total : announcements.length;
  const filteredAnnouncements = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase(i18n.language);
    return [...announcements]
      .filter((announcement: any) => {
        if (statusFilter !== "all" && getAnnouncementStatus(announcement) !== statusFilter) return false;
        if (priorityFilter !== "all" && announcement.priority !== priorityFilter) return false;
        if (!query) return true;
        const haystack = `${announcement.title || ""} ${stripHtml(announcement.content || "")}`.toLocaleLowerCase(i18n.language);
        return haystack.includes(query);
      })
      .sort((left: any, right: any) => {
        const leftTime = left.published_at ? new Date(left.published_at).getTime() : 0;
        const rightTime = right.published_at ? new Date(right.published_at).getTime() : 0;
        return sortOrder === "latest" ? rightTime - leftTime : leftTime - rightTime;
      });
  }, [announcements, i18n.language, priorityFilter, searchQuery, sortOrder, statusFilter]);

  const formatPublishedAt = (value: string | null | undefined) => {
    if (!value) return t("announcements.page.draft");
    return new Intl.DateTimeFormat(i18n.language, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value));
  };

  // Form state
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [priority, setPriority] = useState("normal");
  const [targetType, setTargetType] = useState("all");

  // Fetch departments for target dropdown (must be after targetType state declaration)
  const { data: departments, isLoading: deptLoading } = useQuery({
    queryKey: ["departments"],
    queryFn: () => api.get("/organizations/me/departments").then((r) => r.data.data),
    enabled: !!canCreate && targetType === "department",
  });
  const [selectedTargetIds, setSelectedTargetIds] = useState<string[]>([]);
  const [expiresAt, setExpiresAt] = useState("");

  const resetForm = () => {
    setTitle("");
    setContent("");
    setPriority("normal");
    setTargetType("all");
    setSelectedTargetIds([]);
    setExpiresAt("");
  };

  const closeForm = () => {
    setShowForm(false);
    setEditId(null);
    resetForm();
  };

  // Prefill the form from an existing announcement and switch to edit mode.
  // target_ids is stored as a JSON string on the server; parse it back to the
  // string[] the checkbox UI expects. expires_at is sliced to the 16-char
  // "YYYY-MM-DDTHH:mm" shape a datetime-local input needs.
  const startEdit = (a: any) => {
    setEditId(a.id);
    setTitle(a.title ?? "");
    setContent(a.content ?? "");
    setPriority(a.priority ?? "normal");
    setTargetType(a.target_type ?? "all");
    let ids: string[] = [];
    if (a.target_ids) {
      try {
        const parsed = JSON.parse(a.target_ids);
        if (Array.isArray(parsed)) ids = parsed.map(String);
      } catch {
        ids = [];
      }
    }
    setSelectedTargetIds(ids);
    setExpiresAt(a.expires_at ? String(a.expires_at).slice(0, 16) : "");
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title,
      content,
      priority,
      target_type: targetType,
      target_ids: selectedTargetIds.length > 0 ? JSON.stringify(selectedTargetIds) : null,
      expires_at: expiresAt || null,
    };
    try {
      if (editId != null) {
        await updateAnnouncement.mutateAsync({ id: editId, data: payload });
        showToast("success", t("announcements.page.updateSuccess", { title: title.trim() }));
      } else {
        await createAnnouncement.mutateAsync(payload);
        showToast("success", t("announcements.page.createSuccess", { title: title.trim() }));
      }
      closeForm();
    } catch (err: any) {
      showToast(
        "error",
        err?.response?.data?.error?.message ??
          (editId != null ? t("announcements.page.updateError") : t("announcements.page.createError")),
      );
    }
  };

  const isSaving = createAnnouncement.isPending || updateAnnouncement.isPending;

  const handleTargetToggle = (id: string) => {
    setSelectedTargetIds((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const handleMarkRead = async (id: number) => {
    await markAsRead.mutateAsync(id);
  };

  const statusTabs: Array<{ value: AnnouncementFilter; label: string; count: number }> = [
    { value: "all", label: t("common.all"), count: totalAnnouncements },
    { value: "active", label: t("announcements.page.active"), count: visibleStatusCounts.active },
    { value: "scheduled", label: t("announcements.page.scheduled"), count: visibleStatusCounts.scheduled },
    { value: "archived", label: t("announcements.page.archived"), count: visibleStatusCounts.archived },
  ];

  const showingFrom = totalAnnouncements === 0 ? 0 : (Math.max(1, meta?.page || page) - 1) * perPage + 1;
  const showingTo = Math.min((meta?.page || page) * perPage, totalAnnouncements);

  return (
    <PageShell>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-brand-600 dark:border-blue-900/50 dark:bg-blue-950/40">
            <Megaphone aria-hidden="true" className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                {t("announcements.page.title")}
              </h1>
              {typeof unreadCount === "number" && unreadCount > 0 && (
                <span
                  aria-label={`${unreadCount} ${t("announcements.page.new")}`}
                  className="inline-flex min-w-6 items-center justify-center rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold tabular-nums text-white"
                >
                  {unreadCount}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">{t("announcements.page.subtitle")}</p>
          </div>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => (showForm ? closeForm() : (setEditId(null), resetForm(), setShowForm(true)))}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            {t("announcements.page.newAnnouncement")}
          </button>
        )}
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AnnouncementMetric
          label={t("announcements.page.totalAnnouncements")}
          value={totalAnnouncements}
          icon={Megaphone}
          tone="blue"
        />
        <AnnouncementMetric
          label={t("announcements.page.active")}
          value={visibleStatusCounts.active}
          icon={Radio}
          tone="green"
        />
        <AnnouncementMetric
          label={t("announcements.page.scheduled")}
          value={visibleStatusCounts.scheduled}
          icon={Clock3}
          tone="amber"
        />
        <AnnouncementMetric
          label={t("announcements.page.archived")}
          value={visibleStatusCounts.archived}
          icon={Archive}
          tone="rose"
        />
      </div>

      {/* Create Announcement Form */}
      {showForm && canCreate && (
        <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-sm">
          <h2 className="text-base font-semibold text-foreground">
            {editId != null ? t("announcements.page.editTitle") : t("announcements.page.createTitle")}
          </h2>

          <div>
            <label className="block text-[13px] font-medium text-muted-foreground mb-1">{t("announcements.page.fieldTitle")} <span className="text-red-500">*</span></label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
              placeholder={t("announcements.page.titlePlaceholder")}
              required
            />
          </div>

          <div>
            <label className="block text-[13px] font-medium text-muted-foreground mb-1">{t("announcements.page.fieldContent")} <span className="text-red-500">*</span></label>
            <RichTextEditor
              value={content}
              onChange={setContent}
              placeholder={t("announcements.page.contentPlaceholder")}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-[13px] font-medium text-muted-foreground mb-1">{t("announcements.page.fieldPriority")}</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
              >
                <option value="low">{t("announcements.page.priority.low")}</option>
                <option value="normal">{t("announcements.page.priority.normal")}</option>
                <option value="high">{t("announcements.page.priority.high")}</option>
                <option value="urgent">{t("announcements.page.priority.urgent")}</option>
              </select>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-muted-foreground mb-1">{t("announcements.page.fieldTarget")}</label>
              <select
                value={targetType}
                onChange={(e) => { setTargetType(e.target.value); setSelectedTargetIds([]); }}
                className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
              >
                <option value="all">{t("announcements.page.targetAll")}</option>
                <option value="department">{t("announcements.page.targetDepartment")}</option>
                <option value="role">{t("announcements.page.targetRole")}</option>
              </select>
            </div>

            {targetType === "department" && (
              <div>
                <label className="block text-[13px] font-medium text-muted-foreground mb-1">
                  {t("announcements.page.selectDepartments")}
                </label>
                <div className="w-full border border-border rounded-md p-2 max-h-40 overflow-y-auto bg-card">
                  {deptLoading ? (
                    <p className="text-xs text-muted-foreground p-1">{t("announcements.page.loadingDepartments")}</p>
                  ) : (departments || []).length === 0 ? (
                    <p className="text-xs text-muted-foreground p-1">{t("announcements.page.noDepartments")}</p>
                  ) : (
                    (departments || []).map((dept: any) => (
                      <label key={dept.id} className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-muted cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedTargetIds.includes(String(dept.id))}
                          onChange={() => handleTargetToggle(String(dept.id))}
                          className="rounded border-border text-brand-600 dark:text-brand-400"
                        />
                        <span className="text-sm text-muted-foreground">{dept.name}</span>
                      </label>
                    ))
                  )}
                </div>
                {selectedTargetIds.length > 0 && (
                  <p className="text-xs text-muted-foreground mt-1">{t("announcements.page.departmentsSelected", { count: selectedTargetIds.length })}</p>
                )}
              </div>
            )}
            {targetType === "role" && (
              <div>
                <label className="block text-[13px] font-medium text-muted-foreground mb-1">
                  {t("announcements.page.selectRoles")}
                </label>
                <div className="w-full border border-border rounded-md p-2 max-h-40 overflow-y-auto bg-card">
                  {AVAILABLE_ROLES.map((role) => (
                    <label key={role} className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-muted cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedTargetIds.includes(role)}
                        onChange={() => handleTargetToggle(role)}
                        className="rounded border-border text-brand-600 dark:text-brand-400"
                      />
                      <span className="text-sm text-muted-foreground">{t(`announcements.page.roles.${role}`)}</span>
                    </label>
                  ))}
                </div>
                {selectedTargetIds.length > 0 && (
                  <p className="text-xs text-muted-foreground mt-1">{t("announcements.page.rolesSelected", { count: selectedTargetIds.length })}</p>
                )}
              </div>
            )}

            <div>
              <label className="block text-[13px] font-medium text-muted-foreground mb-1">{t("announcements.page.fieldExpires")}</label>
              <input
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={closeForm}
              className="px-4 py-2 text-[13px] border border-border rounded-md text-muted-foreground hover:bg-muted/50 transition-colors"
            >
              {t("announcements.page.cancel")}
            </button>
            <button
              type="submit"
              disabled={isSaving || !title.trim() || isRichTextEmpty(content)}
              className="flex items-center gap-2 bg-brand-600 text-white px-4 py-2 rounded-md text-[13px] font-medium hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Megaphone className="h-4 w-4" />{" "}
              {editId != null ? t("announcements.page.saveChanges") : t("announcements.page.publish")}
            </button>
          </div>
        </form>
      )}

      <section className="rounded-xl border border-border bg-card p-3 shadow-sm">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label={t("announcements.page.title")}>
            {statusTabs.map((tab) => (
              <button
                key={tab.value}
                id={`announcement-tab-${tab.value}`}
                type="button"
                role="tab"
                aria-selected={statusFilter === tab.value}
                aria-controls="announcement-results"
                onClick={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
                className={cn(
                  "inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                  statusFilter === tab.value
                    ? "bg-blue-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                )}
              >
                {tab.label}
                <span
                  className={cn(
                    "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] tabular-nums",
                    statusFilter === tab.value ? "bg-white text-brand-700 shadow-sm dark:bg-card" : "bg-muted text-muted-foreground",
                  )}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label className="relative block min-w-0 sm:w-80">
              <span className="sr-only">{t("announcements.page.searchPlaceholder")}</span>
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => {
                  setSearchQuery(event.target.value);
                  setPage(1);
                }}
                placeholder={t("announcements.page.searchPlaceholder")}
                className="min-h-10 w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:focus:ring-brand-950/50"
              />
            </label>
            <button
              type="button"
              aria-expanded={showFilters}
              aria-controls="announcement-priority-filter"
              onClick={() => setShowFilters((current) => !current)}
              className={cn(
                "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                showFilters || priorityFilter !== "all"
                  ? "border-brand-200 bg-blue-50 text-brand-700 dark:border-brand-900/50 dark:bg-brand-950/40"
                  : "border-border bg-card text-foreground hover:bg-muted/50",
              )}
            >
              <SlidersHorizontal aria-hidden="true" className="h-4 w-4" />
              {t("announcements.page.filters")}
            </button>
            <label className="relative block">
              <span className="sr-only">{t("announcements.page.latestFirst")}</span>
              <select
                value={sortOrder}
                onChange={(event) => setSortOrder(event.target.value as "latest" | "oldest")}
                className="min-h-10 appearance-none rounded-lg border border-border bg-card py-2 pl-3 pr-9 text-sm font-medium text-foreground outline-none transition-colors focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:focus:ring-brand-950/50"
              >
                <option value="latest">{t("announcements.page.latestFirst")}</option>
                <option value="oldest">{t("announcements.page.oldestFirst")}</option>
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            </label>
          </div>
        </div>

        {showFilters && (
          <div id="announcement-priority-filter" className="mt-3 flex flex-wrap items-end gap-3 border-t border-border pt-3">
            <label className="min-w-56 text-xs font-semibold text-muted-foreground">
              {t("announcements.page.filterPriority")}
              <select
                value={priorityFilter}
                onChange={(event) => {
                  setPriorityFilter(event.target.value);
                  setPage(1);
                }}
                className="mt-1 min-h-10 w-full rounded-lg border border-border bg-background px-3 text-sm font-normal text-foreground outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:focus:ring-brand-950/50"
              >
                <option value="all">{t("announcements.page.allPriorities")}</option>
                <option value="urgent">{t("announcements.page.priority.urgent")}</option>
                <option value="high">{t("announcements.page.priority.high")}</option>
                <option value="normal">{t("announcements.page.priority.normal")}</option>
                <option value="low">{t("announcements.page.priority.low")}</option>
              </select>
            </label>
            {priorityFilter !== "all" && (
              <button
                type="button"
                onClick={() => setPriorityFilter("all")}
                className="min-h-10 rounded-lg border border-border px-3 text-sm font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground"
              >
                {t("common.reset")}
              </button>
            )}
          </div>
        )}
      </section>

      <div
        id="announcement-results"
        className="space-y-3"
        role="tabpanel"
        aria-labelledby={`announcement-tab-${statusFilter}`}
      >
        {isLoading ? (
          <div aria-live="polite" className="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground shadow-sm">
            {t("announcements.page.loading")}
          </div>
        ) : announcements.length === 0 ? (
          <div aria-live="polite" className="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground shadow-sm">
            {t("announcements.page.empty")}
          </div>
        ) : filteredAnnouncements.length === 0 ? (
          <div aria-live="polite" className="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground shadow-sm">
            {t("announcements.page.noMatches")}
          </div>
        ) : (
          filteredAnnouncements.map((a: any) => {
            const config = PRIORITY_CONFIG[a.priority] || PRIORITY_CONFIG.normal;
            const PriorityIcon = config.icon;
            const isRead = !!a.read_at;
            const isExpanded = expandedId === a.id;
            const status = getAnnouncementStatus(a);
            const announcementContent = a.content || "";

            return (
              <article
                key={a.id}
                className={cn(
                  "overflow-hidden rounded-xl border bg-card shadow-sm transition-colors hover:border-brand-300",
                  isRead ? "border-border" : "border-brand-200",
                )}
              >
                <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center">
                  <span className="inline-flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-blue-100 text-brand-600 dark:from-brand-950/50 dark:to-blue-950/30">
                    <Megaphone aria-hidden="true" className="h-10 w-10 -rotate-12" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold", config.color)}>
                        <PriorityIcon aria-hidden="true" className="h-3 w-3" />
                        {t(`announcements.page.priority.${a.priority}`, { defaultValue: a.priority })}
                      </span>
                      {!isRead && (
                        <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700 dark:bg-brand-950/40 dark:text-brand-300">
                          {t("announcements.page.new")}
                        </span>
                      )}
                      {a.target_type !== "all" && (
                        <span className="text-xs text-muted-foreground">
                          {a.target_type === "department"
                            ? t("announcements.page.targetDepartment")
                            : a.target_type === "role"
                              ? t("announcements.page.targetRole")
                              : a.target_type}
                        </span>
                      )}
                    </div>

                    <h2 className="truncate text-base font-bold text-foreground">{a.title}</h2>
                    <div
                      className={cn("rich-text mt-1 text-sm text-muted-foreground", !isExpanded && "line-clamp-2")}
                      dangerouslySetInnerHTML={{ __html: announcementContent }}
                    />
                    {(announcementContent.length > 120 || (announcementContent.match(/\n/g) || []).length > 2) && (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          setExpandedId(isExpanded ? null : a.id);
                        }}
                        className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        {isExpanded ? t("announcements.page.showLess") : t("announcements.page.readMore")}
                        {isExpanded ? <ChevronUp aria-hidden="true" className="h-3 w-3" /> : <ChevronDown aria-hidden="true" className="h-3 w-3" />}
                      </button>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays aria-hidden="true" className="h-3.5 w-3.5" />
                        {formatPublishedAt(a.published_at)}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold",
                          status === "active" && "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
                          status === "scheduled" && "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
                          status === "archived" && "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
                        )}
                      >
                        {status === "active" && <Check aria-hidden="true" className="h-3 w-3" />}
                        {status === "scheduled" && <Clock3 aria-hidden="true" className="h-3 w-3" />}
                        {status === "archived" && <Archive aria-hidden="true" className="h-3 w-3" />}
                        {t(`announcements.page.${status}`)}
                      </span>
                      {a.expires_at && (
                        <span>
                          {t("announcements.page.expires", {
                            date: new Intl.DateTimeFormat(i18n.language, { month: "short", day: "numeric" }).format(new Date(a.expires_at)),
                          })}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 lg:self-start">
                    {!isRead && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(a.id)}
                        disabled={markAsRead.isPending}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-brand-200 px-3 text-xs font-semibold text-brand-700 transition-colors hover:bg-blue-50 disabled:opacity-50 dark:border-brand-900/50 dark:hover:bg-brand-950/40"
                      >
                        <Check aria-hidden="true" className="h-3.5 w-3.5" />
                        {t("announcements.page.markRead")}
                      </button>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => startEdit(a)}
                        aria-label={t("announcements.page.editAria", { title: a.title })}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                        {t("announcements.page.edit")}
                      </button>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ id: a.id, title: a.title })}
                        disabled={deleteAnnouncement.isPending}
                        aria-label={t("announcements.page.deleteAria", { title: a.title })}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/50 px-3 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50 dark:border-red-900/50 dark:bg-red-950/20 dark:text-red-400"
                      >
                        <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                        {t("announcements.page.delete")}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {meta && !isLoading && totalAnnouncements > 0 && (
        <footer className="flex flex-col gap-3 px-0.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-medium text-muted-foreground">
            {t("announcements.page.showingRange", {
              from: showingFrom,
              to: showingTo,
              total: totalAnnouncements,
            })}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative block">
              <span className="sr-only">{t("announcements.page.perPage", { count: perPage })}</span>
              <select
                value={perPage}
                onChange={(event) => {
                  setPerPage(Number(event.target.value));
                  setPage(1);
                }}
                className="min-h-9 appearance-none rounded-lg border border-border bg-card py-1.5 pl-3 pr-8 text-sm font-medium text-foreground outline-none transition-colors focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:focus:ring-brand-950/50"
              >
                {ANNOUNCEMENTS_PER_PAGE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {t("announcements.page.perPage", { count: option })}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            </label>
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page === 1}
              aria-label={t("announcements.page.previous")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft aria-hidden="true" className="h-4 w-4" />
            </button>
            <span className="inline-flex h-9 min-w-9 items-center justify-center rounded-lg bg-brand-600 px-3 text-sm font-bold text-white shadow-sm">
              {meta.page}
            </span>
            <button
              type="button"
              onClick={() => setPage((current) => current + 1)}
              disabled={page >= meta.total_pages}
              aria-label={t("announcements.page.next")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </footer>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title={deleteTarget ? t("announcements.page.deleteConfirmTitle", { title: deleteTarget.title }) : t("announcements.page.deleteConfirmTitleGeneric")}
        description={t("announcements.page.deleteConfirmDesc")}
        confirmText={t("announcements.page.delete")}
        variant="danger"
        loading={deleteAnnouncement.isPending}
        onConfirm={() => {
          if (deleteTarget) {
            deleteAnnouncement.mutate(deleteTarget.id, {
              onSuccess: () => setDeleteTarget(null),
            });
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </PageShell>
  );
}
