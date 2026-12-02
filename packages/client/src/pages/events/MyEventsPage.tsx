import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Calendar,
  CalendarCheck,
  CheckCircle,
  Clock,
  HelpCircle,
  Loader2,
  MapPin,
  Star,
  Users,
  Video,
} from "lucide-react";
import api from "@/api/client";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell, SurfacePanel } from "@/components/ui/PagePattern";

const EVENT_TYPE_COLOR: Record<string, string> = {
  meeting: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  training: "bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300",
  celebration: "bg-pink-50 text-pink-700 dark:bg-pink-950/40 dark:text-pink-300",
  team_building: "bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300",
  town_hall: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  holiday: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300",
  workshop: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300",
  social: "bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300",
  other: "bg-muted text-muted-foreground",
};

export default function MyEventsPage() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const locale = i18n.resolvedLanguage || i18n.language || undefined;

  const { data, isLoading } = useQuery({
    queryKey: ["my-events"],
    queryFn: () => api.get("/events/my").then((r) => r.data.data),
  });

  const rsvpMutation = useMutation({
    mutationFn: ({ eventId, status }: { eventId: number; status: string }) =>
      api.post(`/events/${eventId}/rsvp`, { status }).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-events"] });
    },
  });

  const events = data || [];
  const formatDate = (date: string) =>
    new Intl.DateTimeFormat(locale, { weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(new Date(date));
  const formatTime = (date: string) =>
    new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(date));

  return (
    <PageShell>
      <PageHeader
        title={t("events.my.title")}
        description={t("events.my.subtitle")}
        icon={CalendarCheck}
        size="prominent"
        actions={
          <Link
            to="/events"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            {t("events.my.browse")}
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        }
      />

      {isLoading ? (
        <SurfacePanel className="flex min-h-64 items-center justify-center p-8" aria-live="polite" aria-busy="true">
          <div className="text-center">
            <Loader2 aria-hidden="true" className="mx-auto h-7 w-7 text-brand-600 motion-safe:animate-spin" />
            <p className="mt-3 text-sm font-medium text-muted-foreground">{t("events.my.loading")}</p>
          </div>
        </SurfacePanel>
      ) : events.length === 0 ? (
        <SurfacePanel className="flex min-h-72 flex-col items-center justify-center p-8 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300">
            <Calendar aria-hidden="true" className="h-8 w-8" />
          </span>
          <h2 className="mt-5 text-lg font-semibold text-foreground">{t("events.my.empty")}</h2>
          <Link to="/events" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline dark:text-brand-400">
            {t("events.my.browse")}
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </SurfacePanel>
      ) : (
        <SurfacePanel className="overflow-hidden">
          <div className="divide-y divide-border">
          {events.map((event: any) => {
            const typeColor = EVENT_TYPE_COLOR[event.event_type] || EVENT_TYPE_COLOR.other;
            const isMandatory = event.is_mandatory === true || event.is_mandatory === 1 || event.is_mandatory === "1";
            return (
              <article key={event.id} className="group transition-colors duration-150 hover:bg-muted/30">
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
                      <span className={`inline-flex rounded-md px-2.5 py-1 text-[11px] font-semibold ${typeColor}`}>
                        {t(`events.list.type.${event.event_type}`, { defaultValue: event.event_type })}
                      </span>
                      {event.rsvp_status === "attending" && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                          <CheckCircle aria-hidden="true" className="h-3.5 w-3.5" /> {t("events.list.titleAttending")}
                        </span>
                      )}
                      {event.rsvp_status === "maybe" && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                          <HelpCircle aria-hidden="true" className="h-3.5 w-3.5" /> {t("events.list.titleMaybe")}
                        </span>
                      )}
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

                    <dl className="mt-4 grid gap-x-6 gap-y-2.5 text-xs text-muted-foreground sm:grid-cols-2 xl:grid-cols-3">
                      <div className="flex items-center gap-2"><Calendar aria-hidden="true" className="h-4 w-4 text-brand-500" /><span>{formatDate(event.start_date)}</span></div>
                      {!event.is_all_day && <div className="flex items-center gap-2"><Clock aria-hidden="true" className="h-4 w-4 text-brand-500" /><span>{formatTime(event.start_date)}{event.end_date && ` – ${formatTime(event.end_date)}`}</span></div>}
                      {event.location && <div className="flex items-center gap-2"><MapPin aria-hidden="true" className="h-4 w-4 text-brand-500" /><span className="truncate">{event.location}</span></div>}
                      <div className="flex items-center gap-2"><Users aria-hidden="true" className="h-4 w-4 text-brand-500" /><span>{t("events.list.attending", { count: event.attending_count || 0 })}</span></div>
                    </dl>

                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-border pt-4 sm:ml-20 lg:ml-0 lg:w-48 lg:flex-col lg:items-stretch lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                    <Link
                      to={`/events/${event.id}`}
                      className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
                    >
                      {t("eventDashboard.upcoming.view")} <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </Link>
                    {event.virtual_link && (
                      <a href={event.virtual_link} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-brand-600 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-400 dark:hover:bg-brand-950/40">
                        <Video aria-hidden="true" className="h-4 w-4" /> {t("events.list.joinOnline")}
                      </a>
                    )}
                    {event.status !== "cancelled" && event.status !== "completed" && (
                      <button
                        type="button"
                        onClick={() => rsvpMutation.mutate({ eventId: event.id, status: "declined" })}
                        disabled={rsvpMutation.isPending}
                        className="inline-flex min-h-10 flex-1 items-center justify-center rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 transition-colors duration-150 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:opacity-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/40"
                      >
                        {t("events.my.cancelRsvp")}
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
    </PageShell>
  );
}
