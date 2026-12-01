import type { ReactNode } from "react";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import api from "@/api/client";
import { leaveTypeLabel } from "@/lib/leave-type-label";
import {
  Users,
  UserCheck,
  UserX,
  Clock,
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ClipboardList,
  Sun,
  Loader2,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell } from "@/components/ui/PagePattern";
import { EmptyState } from "@/components/ui/EmptyState";

// Compact panel primitive — the enterprise card: 8px radius, hairline border,
// an uppercase section-label header. Shared with the self-service dashboard;
// body has no padding by default so lists/tables sit flush against the header.
function Panel({
  title,
  action,
  icon: Icon,
  bodyClassName = "",
  id,
  children,
}: {
  title: string;
  action?: ReactNode;
  icon?: any;
  bodyClassName?: string;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-4 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <header className="flex min-h-14 items-center justify-between gap-3 border-b border-border px-5 py-3">
        <div className="flex min-w-0 items-center gap-2">
          {Icon && (
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300">
              <Icon className="h-4 w-4" />
            </span>
          )}
          <h2 className="truncate text-sm font-semibold text-foreground">{title}</h2>
        </div>
        {action}
      </header>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

interface TeamMember {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  emp_code: string | null;
  role: string;
  designation: string | null;
  photo_path: string | null;
}

interface PendingLeave {
  id: number;
  user_id: number;
  start_date: string;
  end_date: string;
  days_count: number;
  is_half_day: boolean;
  reason: string;
  status: string;
  first_name: string;
  last_name: string;
  emp_code: string | null;
  leave_type_name: string | null;
  leave_type_code?: string | null;
  created_at: string;
}

interface CalendarLeave {
  id: number;
  user_id: number;
  start_date: string;
  end_date: string;
  days_count: number;
  is_half_day: boolean;
  half_day_type: string | null;
  first_name: string;
  last_name: string;
  leave_type_name: string | null;
  leave_type_code?: string | null;
  leave_type_color: string | null;
}

export default function ManagerDashboardPage() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const [remarks, setRemarks] = useState("");
  const [actionId, setActionId] = useState<number | null>(null);

  // Dashboard stats
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["manager-dashboard"],
    queryFn: () => api.get("/manager/dashboard").then((r) => r.data.data),
  });

  // Team list
  const { data: team = [], isLoading: teamLoading } = useQuery<TeamMember[]>({
    queryKey: ["manager-team"],
    queryFn: () => api.get("/manager/team").then((r) => r.data.data),
  });

  // Team attendance today
  const { data: attendance } = useQuery({
    queryKey: ["manager-attendance"],
    queryFn: () => api.get("/manager/attendance").then((r) => r.data.data),
  });

  // Pending leaves
  const { data: pendingLeaves = [] } = useQuery<PendingLeave[]>({
    queryKey: ["manager-leaves-pending"],
    queryFn: () => api.get("/manager/leaves/pending").then((r) => r.data.data),
  });

  // Team leave calendar (this week)
  const { data: calendar = [] } = useQuery<CalendarLeave[]>({
    queryKey: ["manager-leaves-calendar"],
    queryFn: () => api.get("/manager/leaves/calendar").then((r) => r.data.data),
  });

  // Approve / reject leave mutations
  const approveMut = useMutation({
    mutationFn: (id: number) =>
      api.put(`/leave/applications/${id}/approve`, { remarks }).then((r) => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["manager-leaves-pending"] });
      qc.invalidateQueries({ queryKey: ["manager-dashboard"] });
      qc.invalidateQueries({ queryKey: ["manager-leaves-calendar"] });
      setActionId(null);
      setRemarks("");
    },
  });

  const rejectMut = useMutation({
    mutationFn: (id: number) =>
      api.put(`/leave/applications/${id}/reject`, { remarks }).then((r) => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["manager-leaves-pending"] });
      qc.invalidateQueries({ queryKey: ["manager-dashboard"] });
      setActionId(null);
      setRemarks("");
    },
  });

  // #1557 — Each card scrolls to the matching section on this same page.
  // The data is all already present below; the cards just needed a way to
  // act on a click. Team Size → Direct Reports; attendance stats → Team
  // Attendance Today; Pending Leaves → Pending Leave Requests.
  const teamSize = Number(stats?.team_size ?? team.length ?? 0);
  const percentage = (value: unknown) => teamSize > 0 ? Math.round((Number(value ?? 0) / teamSize) * 100) : 0;
  const statCards = [
    { key: "teamSize", label: t('manager.stats.teamSize'), value: stats?.team_size ?? team.length, icon: Users, color: "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300", accent: "bg-blue-100/70 dark:bg-blue-900/20", section: "direct-reports", percent: null, percentColor: "" },
    { key: "presentToday", label: t('manager.stats.presentToday'), value: stats?.present_today ?? 0, icon: UserCheck, color: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300", accent: "bg-emerald-100/70 dark:bg-emerald-900/20", section: "team-attendance", percent: percentage(stats?.present_today), percentColor: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300" },
    { key: "absentToday", label: t('manager.stats.absentToday'), value: stats?.absent_today ?? 0, icon: UserX, color: "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300", accent: "bg-rose-100/70 dark:bg-rose-900/20", section: "team-attendance", percent: percentage(stats?.absent_today), percentColor: "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300" },
    { key: "onLeave", label: t('manager.stats.onLeave'), value: stats?.on_leave_today ?? 0, icon: CalendarDays, color: "bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300", accent: "bg-violet-100/70 dark:bg-violet-900/20", section: "team-attendance", percent: percentage(stats?.on_leave_today), percentColor: "bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300" },
    { key: "lateToday", label: t('manager.stats.lateToday'), value: stats?.late_today ?? 0, icon: AlertTriangle, color: "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300", accent: "bg-amber-100/70 dark:bg-amber-900/20", section: "team-attendance", percent: percentage(stats?.late_today), percentColor: "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300" },
    { key: "pendingLeaves", label: t('manager.stats.pendingLeaves'), value: stats?.pending_leave_requests ?? pendingLeaves.length, icon: Clock, color: "bg-orange-50 text-orange-600 dark:bg-orange-950/40 dark:text-orange-300", accent: "bg-orange-100/70 dark:bg-orange-900/20", section: "pending-leaves", percent: percentage(stats?.pending_leave_requests ?? pendingLeaves.length), percentColor: "bg-orange-50 text-orange-600 dark:bg-orange-950/40 dark:text-orange-300" },
  ];

  const locale = i18n.language === "de" ? "de-DE" : i18n.language === "es" ? "es-ES" : "en-IN";
  const today = new Date();
  const weekStart = new Date(today);
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const weekDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);
    const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    return {
      date,
      dateKey,
      count: calendar.filter((leave) => leave.start_date <= dateKey && leave.end_date >= dateKey).length,
      isToday: date.toDateString() === today.toDateString(),
    };
  });
  const attendanceRows = [
    ...(attendance?.present ?? []).map((member: any) => ({ ...member, attendanceType: "present" as const })),
    ...(attendance?.absent ?? []).map((member: any) => ({ ...member, attendanceType: "absent" as const })),
    ...(attendance?.on_leave ?? []).map((member: any) => ({ ...member, attendanceType: "leave" as const })),
  ];
  const attendancePreview = attendanceRows.slice(0, 4);
  const formattedToday = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(today);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <PageShell className="mx-auto w-full max-w-[1600px]">
      <PageHeader
        title={t('manager.title')}
        description={t('manager.subtitle')}
        icon={Users}
        size="prominent"
        meta={(
          <span className="font-semibold uppercase tracking-[0.14em]">
            {t("manager.teamManagement", { defaultValue: "Team Management" })}
          </span>
        )}
        actions={(
          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-muted-foreground shadow-sm">
              {formattedToday}
            </div>
            <div className="flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
              {t("manager.engagementPrompt", { defaultValue: "Keep your team engaged!" })}
              <Sun aria-hidden="true" className="h-3.5 w-3.5 text-amber-500" />
            </div>
          </div>
        )}
      />

      {/* Stat tiles — compact KPI treatment: icon chip, big tabular number,
          uppercase micro-label. Each is a jump-link to its section below. */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {statCards.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => scrollToSection(s.section)}
            aria-label={s.label}
            className="group relative min-h-[126px] overflow-hidden rounded-xl border border-border bg-card p-4 text-left shadow-sm transition-[transform,box-shadow,border-color] duration-150 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            <span aria-hidden="true" className={`absolute -bottom-12 -right-6 h-24 w-36 -rotate-12 rounded-[50%] ${s.accent}`} />
            <div className="relative z-10 flex items-start justify-between gap-3">
              <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${s.color}`}>
                <s.icon aria-hidden="true" className="h-5 w-5" />
              </span>
              <ArrowRight aria-hidden="true" className="h-4 w-4 text-muted-foreground/40 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-brand-600" />
            </div>
            <p className="relative z-10 mt-3 text-2xl font-bold tabular-nums leading-none text-foreground">
              {statsLoading ? "—" : s.value}
            </p>
            <div className="relative z-10 mt-1.5 flex items-center justify-between gap-2">
              <p className="truncate text-[12px] font-semibold text-muted-foreground">{s.label}</p>
              {s.percent !== null && (
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${s.percentColor}`}>{s.percent}%</span>
              )}
            </div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Team Attendance Today */}
        <Panel
          id="team-attendance"
          icon={Users}
          title={t('manager.teamAttendanceToday')}
          bodyClassName="divide-y divide-border"
          action={<Link to="/attendance" className="inline-flex min-h-9 items-center rounded-lg px-2.5 text-[12px] font-semibold text-brand-600 transition-colors duration-150 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-brand-950/40">{t("common.viewAll")}</Link>}
        >
            {attendanceRows.length === 0 ? (
              <EmptyState icon={UserCheck} title={t('manager.noTeamMembers')} className="py-10" />
            ) : (
              attendancePreview.map((member: any) => {
                const isPresent = member.attendanceType === "present";
                const isAbsent = member.attendanceType === "absent";
                const statusLabel = isPresent
                  ? member.status === "half_day" ? t('manager.statusHalfDay') : t('manager.statusPresent')
                  : isAbsent ? t('manager.statusAbsent') : t('manager.statusOnLeave');
                const statusClasses = isPresent
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : isAbsent
                    ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                    : "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300";
                const avatarClasses = isPresent
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : isAbsent
                    ? "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                    : "bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300";

                return (
                  <div key={`${member.attendanceType}-${member.id}`} className="flex min-h-[70px] items-center justify-between px-4 py-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${avatarClasses}`}>
                        {member.first_name?.[0]}{member.last_name?.[0]}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-foreground">{member.first_name} {member.last_name}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {isPresent
                            ? `${t('manager.inPrefix')}: ${member.check_in ? new Date(member.check_in).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) : "-"}`
                            : member.emp_code || member.email}
                        </p>
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${statusClasses}`}>{statusLabel}</span>
                  </div>
                );
              })
            )}
        </Panel>

        {/* Team Leave Calendar (this week) */}
        <Panel
          icon={CalendarDays}
          title={t('manager.teamLeaveCalendar')}
          action={<Link to="/leave" className="inline-flex min-h-9 items-center rounded-lg px-2.5 text-[12px] font-semibold text-brand-600 transition-colors duration-150 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-brand-950/40">{t("manager.viewCalendar", { defaultValue: "View calendar" })}</Link>}
        >
          <div className="grid grid-cols-7 gap-1 p-3">
            {weekDays.map((day) => (
              <div
                key={day.dateKey}
                className={`rounded-lg px-1 py-2 text-center ${day.isToday ? "bg-blue-50 text-blue-700 ring-1 ring-blue-100 dark:bg-blue-950/40 dark:text-blue-300" : "text-muted-foreground"}`}
              >
                <p className="text-[10px] font-semibold uppercase">{new Intl.DateTimeFormat(locale, { weekday: "short" }).format(day.date)}</p>
                <p className="mt-0.5 text-[10px]">{new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(day.date)}</p>
                <p className="mt-1 text-sm font-bold tabular-nums text-foreground">{day.count}</p>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {/* Pending Leave Requests */}
      <Panel
        id="pending-leaves"
        icon={ClipboardList}
        title={t('manager.pendingLeaveRequests')}
        bodyClassName="overflow-x-auto"
        action={
          <div className="flex items-center gap-2">
            <Link to="/leave" className="inline-flex min-h-9 items-center rounded-lg px-2 text-[12px] font-semibold text-brand-600 transition-colors duration-150 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-brand-950/40">{t("common.viewAll")}</Link>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
              {t('manager.pendingBadge', { count: pendingLeaves.length })}
            </span>
          </div>
        }
      >
        <table className="min-w-full text-[13px]">
          <thead className="bg-muted/60 border-b border-border">
            <tr>
              <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wide px-4 py-2.5">{t('manager.table.employee')}</th>
              <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wide px-4 py-2.5">{t('manager.table.type')}</th>
              <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wide px-4 py-2.5">{t('manager.table.dates')}</th>
              <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wide px-4 py-2.5">{t('manager.table.days')}</th>
              <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wide px-4 py-2.5">{t('manager.table.reason')}</th>
              <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wide px-4 py-2.5">{t('manager.table.actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {pendingLeaves.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    icon={ClipboardList}
                    title={t('manager.noPendingRequests')}
                    description={t("manager.pendingUpToDate", { defaultValue: "All leave requests are up to date." })}
                    className="py-10"
                  />
                </td>
              </tr>
            ) : (
              pendingLeaves.map((leave) => (
                <tr key={leave.id} className="hover:bg-muted/50 transition-colors">
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <div className="h-8 w-8 shrink-0 rounded-full bg-brand-100 dark:bg-brand-950/40 flex items-center justify-center text-xs font-semibold text-brand-700 dark:text-brand-300">
                        {leave.first_name?.[0]}{leave.last_name?.[0]}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-foreground truncate">
                          {leave.first_name} {leave.last_name}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate">{leave.emp_code || ""}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {leave.leave_type_name ? leaveTypeLabel(t, { code: leave.leave_type_code, name: leave.leave_type_name }) : "-"}
                    {/* #1609 — guard with Boolean(): MySQL tinyint 0 renders as literal "0". */}
                    {Boolean(leave.is_half_day) && <span className="ml-1 text-[11px] text-muted-foreground">{t('manager.halfSuffix')}</span>}
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">
                    {leave.start_date} &mdash; {leave.end_date}
                  </td>
                  <td className="px-4 py-2.5 text-foreground font-medium tabular-nums">
                    {Number(leave.days_count)}
                  </td>
                  <td
                    className="px-4 py-2.5 text-muted-foreground max-w-xs truncate cursor-help"
                    title={leave.reason || ""}
                  >
                    {leave.reason}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActionId(actionId === leave.id ? null : leave.id)}
                          aria-expanded={actionId === leave.id}
                          className="inline-flex min-h-9 items-center rounded-lg bg-brand-50 px-3 text-[12px] font-semibold text-brand-700 transition-colors duration-150 hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:bg-brand-950/40 dark:text-brand-300 dark:hover:bg-brand-900/50"
                        >
                          {t('manager.review')}
                        </button>
                      </div>
                      {actionId === leave.id && (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            aria-label={t('manager.remarksPlaceholder')}
                            value={remarks}
                            onChange={(e) => setRemarks(e.target.value)}
                            placeholder={t('manager.remarksPlaceholder')}
                            className="bg-card text-foreground px-2 py-1 border border-border rounded-md text-xs flex-1 min-w-0 focus:outline-none focus:ring-2 focus:ring-brand-500"
                          />
                          <button
                            type="button"
                            onClick={() => approveMut.mutate(leave.id)}
                            disabled={approveMut.isPending}
                            className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-green-600 px-3 text-xs font-semibold text-white transition-colors duration-150 hover:bg-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                          >
                            <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />{t('manager.approve')}
                          </button>
                          <button
                            type="button"
                            onClick={() => rejectMut.mutate(leave.id)}
                            disabled={rejectMut.isPending}
                            className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white transition-colors duration-150 hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                          >
                            <XCircle aria-hidden="true" className="h-3.5 w-3.5" />{t('manager.reject')}
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Panel>

      {/* Direct reports use profile cards so names, roles, and employee codes
          remain easy to scan while each profile stays one clear link target. */}
      <section id="direct-reports" className="scroll-mt-4 pt-1" aria-labelledby="direct-reports-title">
        <header className="mb-3 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-600 dark:border-brand-900/60 dark:bg-brand-950/40 dark:text-brand-300">
            <Users aria-hidden="true" className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 id="direct-reports-title" className="text-lg font-semibold leading-6 text-foreground">
              {t('manager.directReports')}
            </h2>
            <p className="text-[13px] leading-5 text-muted-foreground">
              {t('manager.teamMembersReporting', { count: team.length })}
            </p>
          </div>
        </header>

        {teamLoading ? (
          <div role="status" aria-live="polite" className="flex min-h-40 items-center justify-center gap-2 text-[13px] text-muted-foreground">
            <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin motion-reduce:animate-none" />
            {t('manager.loadingTeam')}
          </div>
        ) : team.length === 0 ? (
          <EmptyState icon={Users} title={t('manager.noDirectReports')} className="py-12" />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {team.map((member) => (
              <Link
                key={member.id}
                to={`/employees/${member.id}`}
                aria-label={`${t('manager.viewProfile')}: ${member.first_name} ${member.last_name}`}
                className="group flex min-h-[140px] min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
              >
                <div className="flex flex-1 items-center gap-3.5 p-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-base font-bold text-brand-600 ring-4 ring-brand-50/60 dark:bg-brand-950/40 dark:text-brand-300 dark:ring-brand-950/30">
                    {member.first_name?.[0]}{member.last_name?.[0]}
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold leading-5 text-foreground">
                      {member.first_name} {member.last_name}
                    </h3>
                    <p className="mt-0.5 truncate text-[13px] leading-5 text-muted-foreground">
                      {member.designation || member.role}
                    </p>
                    <p className="truncate text-[12px] leading-5 text-muted-foreground">
                      {member.emp_code || member.email}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-border px-4 py-2.5">
                  <span className="text-[13px] font-semibold leading-5 text-brand-600 dark:text-brand-300">
                    {t('manager.viewProfile')}
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-50 text-brand-600 transition-colors duration-150 group-hover:bg-brand-100 dark:bg-brand-950/40 dark:text-brand-300 dark:group-hover:bg-brand-900/60">
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </PageShell>
  );
}
