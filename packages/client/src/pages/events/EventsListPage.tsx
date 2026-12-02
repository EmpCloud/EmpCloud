import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Calendar,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  HelpCircle,
  Loader2,
  MapPin,
  Plus,
  Star,
  Trash2,
  Users,
  Video,
  XCircle,
} from "lucide-react";
import api from "@/api/client";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterPanel, PageShell, SurfacePanel } from "@/components/ui/PagePattern";
import { useAuthStore } from "@/lib/auth-store";

const EVENT_TYPE_CONFIG: Record<string, { label: string; color: string }> = {
  meeting: { label: "Meeting", color: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300" },
  training: { label: "Training", color: "bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300" },
  celebration: { label: "Celebration", color: "bg-pink-50 text-pink-700 dark:bg-pink-950/40 dark:text-pink-300" },
  team_building: { label: "Team Building", color: "bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300" },
  town_hall: { label: "Town Hall", color: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300" },
  holiday: { label: "Holiday", color: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300" },
  workshop: { label: "Workshop", color: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300" },
  social: { label: "Social", color: "bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300" },
  other: { label: "Other", color: "bg-muted text-muted-foreground" },
};

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  upcoming: { label: "Upcoming", color: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300" },
  ongoing: { label: "Ongoing", color: "bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300" },
  completed: { label: "Completed", color: "bg-muted text-muted-foreground" },
  cancelled: { label: "Cancelled", color: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300" },
};

const HR_ROLES = ["hr_admin", "org_admin", "super_admin"];

export default function EventsListPage() {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; title: string } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const user = useAuthStore((state) => state.user);
  const isHR = Boolean(user && HR_ROLES.includes(user.role));
  const queryClient = useQueryClient();
  const locale = i18n.resolvedLanguage || i18n.language || undefined;

  const { data, isLoading } = useQuery({
    queryKey: ["events", page, typeFilter, statusFilter],
    queryFn: () =>
      api.get("/events", {
        params: {
          page,
          per_page: 20,
          ...(typeFilter ? { event_type: typeFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        },
      }).then((response) => response.data),
  });

  const rsvpMutation = useMutation({
    mutationFn: ({ eventId, status }: { eventId: number; status: string }) =>
      api.post(`/events/${eventId}/rsvp`, { status }).then((response) => response.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["events"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (eventId: number) => api.delete(`/events/${eventId}`).then((response) => response.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["events-dashboard"] });
      setDeleteTarget(null);
      setDeleteError(null);
    },
    onError: (error: any) =>
      setDeleteError(error?.response?.data?.error?.message || t("events.list.deleteFailed")),
  });

  const events = data?.data || [];
  const meta = data?.meta;
  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(locale, { weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
  const formatTime = (value: string) =>
    new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(value));

  return (
    <PageShell>
      <PageHeader
        title={t("events.list.title")}
        description={t("events.list.subtitle")}
        icon={Calendar}
        size="prominent"
        actions={isHR ? (
          <Link
            to="/events/dashboard"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            {t("events.list.manage")}
          </Link>
        ) : undefined}
      />

      <FilterPanel>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex min-h-11 items-center gap-2 text-sm font-semibold text-foreground sm:pr-2">
            <Filter aria-hidden="true" className="h-4 w-4 text-brand-600" />
            <span>{t("events.list.allTypes")}</span>
          </div>
          <label className="min-w-0 flex-1 sm:max-w-xs">
            <span className="sr-only">{t("events.list.allTypes")}</span>
            <select
              value={typeFilter}
              onChange={(event) => { setTypeFilter(event.target.value); setPage(1); }}
              className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <option value="">{t("events.list.allTypes")}</option>
              {Object.entries(EVENT_TYPE_CONFIG).map(([key, config]) => (
                <option key={key} value={key}>{t(`events.list.type.${key}`, { defaultValue: config.label })}</option>
              ))}
            </select>
          </label>
          <label className="min-w-0 flex-1 sm:max-w-xs">
            <span className="sr-only">{t("events.list.allStatuses")}</span>
            <select
              value={statusFilter}
              onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}
              className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <option value="">{t("events.list.allStatuses")}</option>
              {Object.entries(STATUS_CONFIG).map(([key, config]) => (
                <option key={key} value={key}>{t(`events.list.status.${key}`, { defaultValue: config.label })}</option>
              ))}
            </select>
          </label>
          {!isLoading && meta && (
            <p className="min-h-11 rounded-lg bg-muted/60 px-4 py-3 text-center text-xs font-medium text-muted-foreground sm:ml-auto">
              {t("events.list.pageOf", { page: meta.page, total_pages: meta.total_pages, total: meta.total })}
            </p>
          )}
        </div>
      </FilterPanel>

      {isLoading ? (
        <SurfacePanel className="flex min-h-64 items-center justify-center p-8" aria-live="polite" aria-busy="true">
          <div className="text-center">
            <Loader2 aria-hidden="true" className="mx-auto h-7 w-7 text-brand-600 motion-safe:animate-spin" />
            <p className="mt-3 text-sm font-medium text-muted-foreground">{t("events.list.loading")}</p>
          </div>
        </SurfacePanel>
      ) : events.length === 0 ? (
        <SurfacePanel className="flex min-h-72 flex-col items-center justify-center p-8 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300">
            <Calendar aria-hidden="true" className="h-8 w-8" />
          </span>
          <h2 className="mt-5 text-lg font-semibold text-foreground">{t("events.list.empty")}</h2>
        </SurfacePanel>
      ) : (
        <SurfacePanel>
          <div className="divide-y divide-border">
            {events.map((event: any) => {
              const typeConfig = EVENT_TYPE_CONFIG[event.event_type] || EVENT_TYPE_CONFIG.other;
              const statusConfig = STATUS_CONFIG[event.status] || STATUS_CONFIG.upcoming;
              const isMandatory = event.is_mandatory === true || event.is_mandatory === 1 || event.is_mandatory === "1";

              return (
                <article key={event.id} className="group transition-colors hover:bg-muted/30">
                  <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start lg:gap-6 lg:p-6">
                    <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-center dark:border-brand-900/60 dark:bg-brand-950/40">
                      <span className="text-xl font-bold leading-none text-brand-700 dark:text-brand-300">
                        {new Intl.DateTimeFormat(locale, { day: "2-digit" }).format(new Date(event.start_date))}
                      </span>
                      <span className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-brand-600 dark:text-brand-400">
                        {new Intl.DateTimeFormat(locale, { month: "short" }).format(new Date(event.start_date))}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 lg:py-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`inline-flex rounded-md px-2.5 py-1 text-[11px] font-semibold ${typeConfig.color}`}>
                          {t(`events.list.type.${event.event_type}`, { defaultValue: typeConfig.label })}
                        </span>
                        <span className={`inline-flex rounded-md px-2.5 py-1 text-[11px] font-semibold ${statusConfig.color}`}>
                          {t(`events.list.status.${event.status}`, { defaultValue: statusConfig.label })}
                        </span>
                        {isMandatory && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                            <Star aria-hidden="true" className="h-3.5 w-3.5" /> {t("events.list.mandatory")}
                          </span>
                        )}
                      </div>

                      <Link to={`/events/${event.id}`} className="mt-3 block break-words text-lg font-semibold text-foreground hover:text-brand-600 dark:hover:text-brand-400">
                        {event.title}
                      </Link>
                      {event.description && <p className="mt-1 line-clamp-2 text-[13px] leading-5 text-muted-foreground">{event.description}</p>}

                      <div className="mt-4 grid gap-x-6 gap-y-2.5 text-xs text-muted-foreground sm:grid-cols-2 xl:grid-cols-3">
                        <span className="flex items-center gap-2"><Calendar aria-hidden="true" className="h-4 w-4 text-brand-500" />{formatDate(event.start_date)}</span>
                        {!event.is_all_day ? (
                          <span className="flex items-center gap-2"><Clock aria-hidden="true" className="h-4 w-4 text-brand-500" />{formatTime(event.start_date)}{event.end_date && ` – ${formatTime(event.end_date)}`}</span>
                        ) : (
                          <span className="flex items-center gap-2"><Clock aria-hidden="true" className="h-4 w-4 text-brand-500" />{t("events.list.allDay")}</span>
                        )}
                        {event.location && <span className="flex min-w-0 items-center gap-2"><MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-500" /><span className="truncate">{event.location}</span></span>}
                        {(event.attending_count > 0 || event.max_attendees) && (
                          <span className="flex items-center gap-2"><Users aria-hidden="true" className="h-4 w-4 text-brand-500" />{t("events.list.attending", { count: event.attending_count || 0 })}{event.max_attendees ? t("events.list.maxSuffix", { max: event.max_attendees }) : ""}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-border pt-4 sm:ml-20 lg:ml-0 lg:w-52 lg:flex-col lg:items-stretch lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                      <Link to={`/events/${event.id}`} className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
                        {t("eventDashboard.upcoming.view")} <ArrowRight aria-hidden="true" className="h-4 w-4" />
                      </Link>
                      {event.virtual_link && (
                        <a href={event.virtual_link} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-brand-600 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-400 dark:hover:bg-brand-950/40">
                          <Video aria-hidden="true" className="h-4 w-4" /> {t("events.list.joinOnline")}
                        </a>
                      )}
                      {event.status !== "cancelled" && event.status !== "completed" && (
                        <div className="grid grid-cols-3 gap-1.5">
                          <RsvpButton event={event} status="attending" activeClass="bg-green-100 border-green-400 text-green-700 dark:bg-green-950/40 dark:border-green-700 dark:text-green-300" idleClass="border-green-200 text-green-600 hover:bg-green-50 dark:border-green-900 dark:text-green-400 dark:hover:bg-green-950/40" label={t("events.list.rsvpYes")} title={t("events.list.titleAttending")} icon={CheckCircle} pending={rsvpMutation.isPending} onSelect={() => rsvpMutation.mutate({ eventId: event.id, status: "attending" })} />
                          <RsvpButton event={event} status="maybe" activeClass="bg-amber-100 border-amber-400 text-amber-700 dark:bg-amber-950/40 dark:border-amber-700 dark:text-amber-300" idleClass="border-amber-200 text-amber-600 hover:bg-amber-50 dark:border-amber-900 dark:text-amber-400 dark:hover:bg-amber-950/40" label={t("events.list.rsvpMaybe")} title={t("events.list.titleMaybe")} icon={HelpCircle} pending={rsvpMutation.isPending} onSelect={() => rsvpMutation.mutate({ eventId: event.id, status: "maybe" })} />
                          <RsvpButton event={event} status="declined" activeClass="bg-red-100 border-red-400 text-red-700 dark:bg-red-950/40 dark:border-red-700 dark:text-red-300" idleClass="border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40" label={t("events.list.rsvpNo")} title={t("events.list.titleDecline")} icon={XCircle} pending={rsvpMutation.isPending} onSelect={() => rsvpMutation.mutate({ eventId: event.id, status: "declined" })} />
                        </div>
                      )}
                      {isHR && (
                        <button type="button" onClick={() => { setDeleteTarget({ id: event.id, title: event.title }); setDeleteError(null); }} className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-600 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/40" title={t("events.list.titleDelete")}>
                          <Trash2 aria-hidden="true" className="h-4 w-4" /> {t("events.list.delete")}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </SurfacePanel>
      )}

      {meta && meta.total_pages > 1 && (
        <nav className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between" aria-label={t("events.list.title")}>
          <p className="text-sm text-muted-foreground">{t("events.list.pageOf", { page: meta.page, total_pages: meta.total_pages, total: meta.total })}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1} className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-border bg-card px-3 text-[13px] font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-50">
              <ChevronLeft aria-hidden="true" className="h-4 w-4" /> {t("events.list.previous")}
            </button>
            <button type="button" onClick={() => setPage((current) => current + 1)} disabled={page >= meta.total_pages} className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-border bg-card px-3 text-[13px] font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-50">
              {t("events.list.next")} <ChevronRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </nav>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => !deleteMutation.isPending && setDeleteTarget(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="delete-event-title" className="w-full max-w-md rounded-xl border border-border bg-card shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="px-6 py-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 dark:bg-red-950/40"><Trash2 aria-hidden="true" className="h-5 w-5 text-red-600 dark:text-red-400" /></div>
                <div className="flex-1">
                  <h3 id="delete-event-title" className="text-lg font-semibold text-foreground">{t("events.list.deleteTitle")}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{t("events.list.deleteConfirm", { title: deleteTarget.title })}</p>
                </div>
              </div>
            </div>
            {deleteError && <div className="mx-6 mb-4 rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{deleteError}</div>}
            <div className="flex justify-end gap-3 rounded-b-xl border-t border-border bg-muted/60 px-6 py-4">
              <button type="button" onClick={() => setDeleteTarget(null)} disabled={deleteMutation.isPending} className="min-h-10 rounded-lg border border-border px-4 text-[13px] font-semibold text-muted-foreground hover:bg-card disabled:opacity-50">{t("events.list.cancel")}</button>
              <button type="button" onClick={() => deleteMutation.mutate(deleteTarget.id)} disabled={deleteMutation.isPending} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-red-600 px-4 text-[13px] font-semibold text-white hover:bg-red-700 disabled:opacity-50">
                {deleteMutation.isPending ? <><Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />{t("events.list.deleting")}</> : t("events.list.delete")}
              </button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}

type RsvpButtonProps = {
  event: any;
  status: string;
  activeClass: string;
  idleClass: string;
  label: string;
  title: string;
  icon: typeof CheckCircle;
  pending: boolean;
  onSelect: () => void;
};

function RsvpButton({ event, status, activeClass, idleClass, label, title, icon: Icon, pending, onSelect }: RsvpButtonProps) {
  return (
    <button type="button" onClick={onSelect} disabled={pending} className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-md border px-2 text-xs font-semibold disabled:opacity-50 ${event.my_rsvp_status === status ? activeClass : idleClass}`} title={title}>
      <Icon aria-hidden="true" className="h-3.5 w-3.5" /> {label}
    </button>
  );
}
