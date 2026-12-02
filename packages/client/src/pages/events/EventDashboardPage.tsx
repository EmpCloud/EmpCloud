import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/api/client";
import { showToast } from "@/components/ui/Toast";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell, SurfacePanel } from "@/components/ui/PagePattern";
import { Link } from "react-router-dom";
import {
  Calendar,
  Plus,
  Users,
  TrendingUp,
  MapPin,
  Video,
  Clock,
  CalendarDays,
  Trash2,
  Pencil,
  Loader2,
  ArrowRight,
  CalendarX2,
} from "lucide-react";

const EVENT_TYPES = [
  "meeting",
  "training",
  "celebration",
  "team_building",
  "town_hall",
  "holiday",
  "workshop",
  "social",
  "other",
];

const EVENT_TYPE_LABELS: Record<string, string> = {
  meeting: "Meeting",
  training: "Training",
  celebration: "Celebration",
  team_building: "Team Building",
  town_hall: "Town Hall",
  holiday: "Holiday",
  workshop: "Workshop",
  social: "Social",
  other: "Other",
};

export default function EventDashboardPage() {
  const { t, i18n } = useTranslation();
  const [showForm, setShowForm] = useState(false);
  // When set, the form is editing an existing event (PUT) rather than creating one (POST).
  const [editingId, setEditingId] = useState<number | null>(null);
  const queryClient = useQueryClient();

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventType, setEventType] = useState("other");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isAllDay, setIsAllDay] = useState(false);
  const [location, setLocation] = useState("");
  const [virtualLink, setVirtualLink] = useState("");
  const [targetType, setTargetType] = useState("all");
  const [targetIds, setTargetIds] = useState("");
  const [maxAttendees, setMaxAttendees] = useState("");
  const [isMandatory, setIsMandatory] = useState(false);

  const { data: dashboard, isLoading } = useQuery({
    queryKey: ["events-dashboard"],
    queryFn: () => api.get("/events/dashboard").then((r) => r.data.data),
  });

  const createMutation = useMutation({
    mutationFn: (data: object) => api.post("/events", data).then((r) => r.data.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["events"] });
      resetForm();
      showToast("success", t("eventDashboard.toast.created"));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: object }) =>
      api.put(`/events/${id}`, data).then((r) => r.data.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["events"] });
      resetForm();
      showToast("success", t("eventDashboard.toast.updated"));
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (eventId: number) => api.post(`/events/${eventId}/cancel`).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });

  const [deleteTarget, setDeleteTarget] = useState<{ id: number; title: string } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const deleteMutation = useMutation({
    mutationFn: (eventId: number) => api.delete(`/events/${eventId}`).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["events"] });
      setDeleteTarget(null);
      setDeleteError(null);
    },
    onError: (err: any) =>
      setDeleteError(err?.response?.data?.error?.message || t("eventDashboard.deleteModal.error")),
  });

  function resetForm() {
    setTitle("");
    setDescription("");
    setEventType("other");
    setStartDate("");
    setEndDate("");
    setIsAllDay(false);
    setLocation("");
    setVirtualLink("");
    setTargetType("all");
    setTargetIds("");
    setMaxAttendees("");
    setIsMandatory(false);
    setDateError("");
    setEditingId(null);
    setShowForm(false);
  }

  // `<input type="datetime-local">` expects "YYYY-MM-DDTHH:mm" in LOCAL time. The
  // API returns an ISO/UTC timestamp, so convert to a local wall-clock string
  // (subtracting the tz offset) before binding, else the value shows blank.
  function toLocalInput(value?: string | null): string {
    if (!value) return "";
    const d = new Date(value);
    if (isNaN(d.getTime())) return "";
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  }

  const startEdit = (event: any) => {
    setEditingId(event.id);
    setTitle(event.title || "");
    setDescription(event.description || "");
    setEventType(event.event_type || "other");
    setStartDate(toLocalInput(event.start_date));
    setEndDate(toLocalInput(event.end_date));
    setIsAllDay(!!event.is_all_day);
    setLocation(event.location || "");
    setVirtualLink(event.virtual_link || "");
    setTargetType(event.target_type || "all");
    setTargetIds(
      event.target_ids == null
        ? ""
        : typeof event.target_ids === "string"
          ? event.target_ids
          : JSON.stringify(event.target_ids),
    );
    setMaxAttendees(event.max_attendees != null ? String(event.max_attendees) : "");
    setIsMandatory(!!event.is_mandatory);
    setDateError("");
    setShowForm(true);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const [dateError, setDateError] = useState("");

  const openCreateForm = () => {
    setEditingId(null);
    setShowForm(true);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDateError("");

    if (endDate && startDate && new Date(endDate) < new Date(startDate)) {
      setDateError(t("eventDashboard.form.errors.endBeforeStart"));
      return;
    }

    const payload = {
      title,
      description: description || null,
      event_type: eventType,
      start_date: startDate,
      end_date: endDate || null,
      is_all_day: isAllDay,
      location: location || null,
      virtual_link: virtualLink || null,
      target_type: targetType,
      target_ids: targetIds || null,
      max_attendees: maxAttendees ? parseInt(maxAttendees) : null,
      is_mandatory: isMandatory,
    };

    const isEditing = editingId != null;
    try {
      if (isEditing) {
        await updateMutation.mutateAsync({ id: editingId, data: payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
    } catch (err: any) {
      // Keep the form open with the user's input intact so they can retry.
      showToast(
        "error",
        err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          (isEditing ? t("eventDashboard.toast.updateFailed") : t("eventDashboard.toast.createFailed")),
      );
    }
  };

  return (
    <PageShell>
      <PageHeader
        title={t("eventDashboard.header.title")}
        description={t("eventDashboard.header.subtitle")}
        icon={CalendarDays}
        size="prominent"
        actions={
          <button
            type="button"
            onClick={() => {
              if (showForm) {
                resetForm();
              } else {
                openCreateForm();
              }
            }}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            <Plus aria-hidden="true" className="h-4 w-4" /> {t("eventDashboard.header.createEvent")}
          </button>
        }
      />

      {/* Stats Cards */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label={t("eventDashboard.upcoming.loading")}>
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-[124px] animate-pulse rounded-xl border border-border bg-card p-5">
              <div className="mb-5 h-10 w-10 rounded-lg bg-muted" />
              <div className="mb-2 h-6 w-12 rounded bg-muted" />
              <div className="h-3 w-28 rounded bg-muted" />
            </div>
          ))}
        </div>
      ) : dashboard ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {([
            { label: t("eventDashboard.stats.upcomingEvents"), value: dashboard.upcoming_count, icon: Calendar, iconBg: "bg-blue-100/80 dark:bg-blue-950/50", iconColor: "text-blue-600 dark:text-blue-400", cardTone: "border-blue-200/80 bg-gradient-to-br from-blue-50/70 to-card dark:border-blue-900/60 dark:from-blue-950/20", accent: "bg-blue-500", href: "/events" },
            { label: t("eventDashboard.stats.thisMonth"), value: dashboard.month_count, icon: CalendarDays, iconBg: "bg-emerald-100/80 dark:bg-emerald-950/50", iconColor: "text-emerald-600 dark:text-emerald-400", cardTone: "border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 to-card dark:border-emerald-900/60 dark:from-emerald-950/20", accent: "bg-emerald-500", href: "/events" },
            { label: t("eventDashboard.stats.totalRsvps"), value: dashboard.total_attendees, icon: Users, iconBg: "bg-violet-100/80 dark:bg-violet-950/50", iconColor: "text-violet-600 dark:text-violet-400", cardTone: "border-violet-200/80 bg-gradient-to-br from-violet-50/70 to-card dark:border-violet-900/60 dark:from-violet-950/20", accent: "bg-violet-500", href: "/events/my" },
            { label: t("eventDashboard.stats.eventTypes"), value: dashboard.type_breakdown?.length || 0, icon: TrendingUp, iconBg: "bg-amber-100/80 dark:bg-amber-950/50", iconColor: "text-amber-600 dark:text-amber-400", cardTone: "border-amber-200/80 bg-gradient-to-br from-amber-50/70 to-card dark:border-amber-900/60 dark:from-amber-950/20", accent: "bg-amber-500", anchorId: "type-breakdown" },
          ] as const).map((card) => {
            const Icon = card.icon;
            const content = (
              <div className="relative z-10 flex h-full flex-col justify-between gap-4">
                <div className="flex items-start justify-between">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.iconBg}`}>
                    <Icon aria-hidden="true" className={`h-5 w-5 ${card.iconColor}`} />
                  </div>
                  <ArrowRight aria-hidden="true" className="h-4 w-4 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                </div>
                <div>
                  <p className="text-2xl font-bold tabular-nums text-foreground">{card.value}</p>
                  <p className="mt-0.5 text-sm font-medium text-muted-foreground">{card.label}</p>
                </div>
                <span aria-hidden="true" className={`absolute -bottom-5 -right-5 h-20 w-20 rounded-full opacity-[0.08] ${card.accent}`} />
              </div>
            );
            const sharedClass =
              `group relative block min-h-[124px] w-full overflow-hidden rounded-xl border p-5 text-left shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ${card.cardTone}`;
            if ("href" in card) {
              return (
                <Link key={card.label} to={card.href} className={sharedClass}>
                  {content}
                </Link>
              );
            }
            return (
              <button
                key={card.label}
                type="button"
                onClick={() => {
                  document.getElementById(card.anchorId)?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className={sharedClass}
              >
                {content}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Type Breakdown */}
      {dashboard?.type_breakdown?.length > 0 && (
        <SurfacePanel id="type-breakdown" className="scroll-mt-4 p-5">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300">
              <TrendingUp aria-hidden="true" className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-semibold text-foreground">{t("eventDashboard.typeBreakdown.title")}</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {dashboard.type_breakdown.map((tb: any) => (
              <div
                key={tb.event_type}
                className="rounded-lg border border-border bg-muted/30 p-3"
              >
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-foreground">
                    {t(`eventDashboard.eventType.${tb.event_type}`, {
                      defaultValue: EVENT_TYPE_LABELS[tb.event_type] || tb.event_type,
                    })}
                  </span>
                  <span className="rounded-md bg-brand-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-brand-700 dark:bg-brand-950/40 dark:text-brand-300">{tb.count}</span>
                </div>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={Math.max(...dashboard.type_breakdown.map((item: any) => Number(item.count) || 0), 1)}
                  aria-valuenow={Number(tb.count) || 0}
                  className="h-1.5 overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className="h-full rounded-full bg-brand-500"
                    style={{ width: `${Math.max(6, ((Number(tb.count) || 0) / Math.max(...dashboard.type_breakdown.map((item: any) => Number(item.count) || 0), 1)) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </SurfacePanel>
      )}

      {/* Create / Edit Event Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="space-y-5 rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-semibold text-foreground">
            {editingId != null ? t("eventDashboard.form.editTitle") : t("eventDashboard.form.title")}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-muted-foreground mb-1">{t("eventDashboard.form.fields.title")}</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
                placeholder={t("eventDashboard.form.placeholders.title")}
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-muted-foreground mb-1">{t("eventDashboard.form.fields.description")}</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px] min-h-[80px]"
                placeholder={t("eventDashboard.form.placeholders.description")}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">{t("eventDashboard.form.fields.eventType")}</label>
              <select
                value={eventType}
                onChange={(e) => {
                  const nextType = e.target.value;
                  setEventType(nextType);
                  if (nextType === "holiday") setVirtualLink("");
                }}
                className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
              >
                {EVENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t(`eventDashboard.eventType.${type}`, { defaultValue: EVENT_TYPE_LABELS[type] })}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isAllDay}
                  onChange={(e) => setIsAllDay(e.target.checked)}
                  className="rounded border-border"
                />
                {t("eventDashboard.form.fields.allDay")}
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isMandatory}
                  onChange={(e) => setIsMandatory(e.target.checked)}
                  className="rounded border-border"
                />
                {t("eventDashboard.form.fields.mandatory")}
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">{t("eventDashboard.form.fields.startDate")}</label>
              <input
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">{t("eventDashboard.form.fields.endDate")}</label>
              <input
                type="datetime-local"
                value={endDate}
                onChange={(e) => { setEndDate(e.target.value); setDateError(""); }}
                min={startDate || undefined}
                className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">{t("eventDashboard.form.fields.location")}</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="bg-card text-foreground w-full pl-9 pr-3 py-2 border border-border rounded-md text-[13px]"
                  placeholder={t("eventDashboard.form.placeholders.location")}
                />
              </div>
            </div>

            {eventType !== "holiday" && (
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1">{t("eventDashboard.form.fields.virtualLink")}</label>
                <div className="relative">
                  <Video className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <input
                    type="url"
                    value={virtualLink}
                    onChange={(e) => setVirtualLink(e.target.value)}
                    className="bg-card text-foreground w-full pl-9 pr-3 py-2 border border-border rounded-md text-[13px]"
                    placeholder={t("eventDashboard.form.placeholders.virtualLink")}
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">{t("eventDashboard.form.fields.targetAudience")}</label>
              <select
                value={targetType}
                onChange={(e) => setTargetType(e.target.value)}
                className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
              >
                <option value="all">{t("eventDashboard.form.targetType.all")}</option>
                <option value="department">{t("eventDashboard.form.targetType.department")}</option>
                <option value="role">{t("eventDashboard.form.targetType.role")}</option>
              </select>
            </div>

            {targetType !== "all" && (
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1">{t("eventDashboard.form.fields.targetIds")}</label>
                <input
                  type="text"
                  value={targetIds}
                  onChange={(e) => setTargetIds(e.target.value)}
                  className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
                  placeholder='["1","2"]'
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">{t("eventDashboard.form.fields.maxAttendees")}</label>
              <div className="relative">
                <Users className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  type="number"
                  value={maxAttendees}
                  onChange={(e) => setMaxAttendees(e.target.value)}
                  className="bg-card text-foreground w-full pl-9 pr-3 py-2 border border-border rounded-md text-[13px]"
                  placeholder={t("eventDashboard.form.placeholders.maxAttendees")}
                  min="1"
                />
              </div>
            </div>
          </div>

          {dateError && (
            <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm rounded-lg px-4 py-3">
              {dateError}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 text-sm border border-border rounded-lg text-muted-foreground hover:bg-muted"
            >
              {t("eventDashboard.form.cancel")}
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending}
              className="flex items-center gap-2 bg-brand-600 text-white px-4 py-2 rounded-md text-[13px] font-medium hover:bg-brand-700 disabled:opacity-50"
            >
              <Calendar className="h-4 w-4" />{" "}
              {editingId != null ? t("eventDashboard.form.updateSubmit") : t("eventDashboard.form.submit")}
            </button>
          </div>
        </form>
      )}

      {/* Upcoming Events */}
      <SurfacePanel>
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{t("eventDashboard.upcoming.title")}</h2>
          <Link to="/events" className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-brand-600 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-400 dark:hover:bg-brand-950/30">
            {t("eventDashboard.upcoming.viewAll")} <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="divide-y divide-border">
          {isLoading ? (
            <div className="p-6 text-center text-muted-foreground text-sm">{t("eventDashboard.upcoming.loading")}</div>
          ) : !dashboard?.upcoming_events?.length ? (
            <div className="flex min-h-[230px] flex-col items-center justify-center px-6 py-10 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300">
                <CalendarX2 aria-hidden="true" className="h-7 w-7" />
              </div>
              <h3 className="text-base font-semibold text-foreground">{t("eventDashboard.upcoming.empty")}</h3>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">{t("eventDashboard.header.subtitle")}</p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={openCreateForm}
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
                >
                  <Plus aria-hidden="true" className="h-4 w-4" /> {t("eventDashboard.header.createEvent")}
                </button>
                <Link
                  to="/events"
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  {t("eventDashboard.upcoming.viewAll")} <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ) : (
            dashboard.upcoming_events.map((event: any) => (
              <div key={event.id} className="p-4 flex items-center justify-between hover:bg-muted/50 transition-colors">
                <div className="flex-1 min-w-0">
                  <Link
                    to={`/events/${event.id}`}
                    className="text-sm font-medium text-foreground hover:text-brand-600"
                  >
                    {event.title}
                  </Link>
                  <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(event.start_date).toLocaleDateString(i18n.resolvedLanguage || i18n.language || undefined, {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {t("eventDashboard.upcoming.attending", { count: event.attending_count || 0 })}
                    </span>
                  </div>
                </div>
                <div className="flex gap-3 items-center">
                  <Link
                    to={`/events/${event.id}`}
                    className="text-xs text-brand-600 dark:text-brand-400 hover:underline"
                  >
                    {t("eventDashboard.upcoming.view")}
                  </Link>
                  {event.status !== "cancelled" && (
                    <button
                      onClick={() => startEdit(event)}
                      className="flex items-center gap-1 text-xs text-muted-foreground hover:text-brand-600"
                      title={t("eventDashboard.upcoming.editTitle")}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {t("eventDashboard.upcoming.edit")}
                    </button>
                  )}
                  {event.status !== "cancelled" && (
                    <button
                      onClick={() => cancelMutation.mutate(event.id)}
                      disabled={cancelMutation.isPending}
                      className="text-xs text-red-500 hover:underline disabled:opacity-50"
                    >
                      {t("eventDashboard.upcoming.cancel")}
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setDeleteTarget({ id: event.id, title: event.title });
                      setDeleteError(null);
                    }}
                    className="text-xs text-muted-foreground hover:text-red-600"
                    title={t("eventDashboard.upcoming.deleteTitle")}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </SurfacePanel>

      {/* Delete confirmation modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => !deleteMutation.isPending && setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-lg bg-card shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-red-50 dark:bg-red-950/40">
                  <Trash2 className="h-5 w-5 text-red-600 dark:text-red-400" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-foreground">{t("eventDashboard.deleteModal.title")}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("eventDashboard.deleteModal.body", { name: deleteTarget.title })}
                  </p>
                </div>
              </div>
            </div>
            {deleteError && (
              <div className="mx-6 mb-4 rounded-md bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300">
                {deleteError}
              </div>
            )}
            <div className="flex justify-end gap-3 rounded-b-lg border-t border-border bg-muted px-6 py-4">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleteMutation.isPending}
                className="rounded-md border border-border px-4 py-2 text-[13px] font-medium text-muted-foreground hover:bg-card disabled:opacity-50"
              >
                {t("eventDashboard.deleteModal.cancel")}
              </button>
              <button
                type="button"
                onClick={() => deleteMutation.mutate(deleteTarget.id)}
                disabled={deleteMutation.isPending}
                className="flex items-center gap-2 rounded-md bg-red-600 px-4 py-2 text-[13px] font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleteMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> {t("eventDashboard.deleteModal.deleting")}
                  </>
                ) : (
                  t("eventDashboard.deleteModal.confirm")
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
