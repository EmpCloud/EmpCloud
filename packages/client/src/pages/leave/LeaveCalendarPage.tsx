import { LocalizedText } from "@/components/ui/LocalizedText";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import api from "@/api/client";
import { leaveTypeLabel } from "@/lib/leave-type-label";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface CalendarLeave {
  id: number;
  user_id: number;
  start_date: string;
  end_date: string;
  days_count: number;
  first_name: string;
  last_name: string;
  emp_code: string | null;
  leave_type_name: string;
  leave_type_code?: string | null;
  leave_type_color: string | null;
}

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month - 1, 1).getDay();
}

export default function LeaveCalendarPage() {
  const { t, i18n } = useTranslation();
  const weekdayNames = Array.from({ length: 7 }, (_, day) => new Intl.DateTimeFormat(i18n.language, { weekday: "short" }).format(new Date(2026, 0, 4 + day)));
  const today = new Date();
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [year, setYear] = useState(today.getFullYear());

  const { data: leaves = [], isLoading } = useQuery<CalendarLeave[]>({
    queryKey: ["leave-calendar", month, year],
    queryFn: () =>
      api.get("/leave/calendar", { params: { month, year } }).then((r) => r.data.data),
  });

  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);

  const prevMonth = () => {
    if (month === 1) { setMonth(12); setYear(year - 1); }
    else setMonth(month - 1);
  };

  const nextMonth = () => {
    if (month === 12) { setMonth(1); setYear(year + 1); }
    else setMonth(month + 1);
  };

  const getLeavesForDay = (day: number): CalendarLeave[] => {
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return leaves.filter((l) => l.start_date <= dateStr && l.end_date >= dateStr);
  };

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  // Pad remaining cells
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground"><LocalizedText translationKey="interfaceText.leaveCalendar" /></h1>
          <p className="text-[13px] text-muted-foreground mt-0.5"><LocalizedText translationKey="interfaceText.viewApprovedLeavesAcrossYourOrganization" /></p>
        </div>
      </div>

      {/* Month Navigation */}
      <div className="flex items-center justify-between mb-4">
        <button aria-label={t("common.previous")} onClick={prevMonth} className="p-2 hover:bg-muted rounded-md transition-colors">
          <ChevronLeft className="h-5 w-5 text-muted-foreground" />
        </button>
        <h2 className="text-base font-semibold tabular-nums text-foreground">
          {new Intl.DateTimeFormat(i18n.language, { month: "long", year: "numeric" }).format(new Date(year, month - 1, 1))}
        </h2>
        <button aria-label={t("common.next")} onClick={nextMonth} className="p-2 hover:bg-muted rounded-md transition-colors">
          <ChevronRight className="h-5 w-5 text-muted-foreground" />
        </button>
      </div>

      {/* Calendar Grid */}
      <div className="bg-card rounded-lg border border-border overflow-hidden">
        {/* Day headers */}
        <div className="grid grid-cols-7 border-b border-border bg-muted/50">
          {weekdayNames.map((d) => (
            <div key={d} className="text-center text-[11px] font-semibold text-muted-foreground uppercase tracking-wider py-2.5">
              {d}
            </div>
          ))}
        </div>

        {/* Day cells */}
        {isLoading ? (
          <div className="py-20 text-center text-muted-foreground"><LocalizedText translationKey="interfaceText.loadingCalendar" /></div>
        ) : (
          <div className="grid grid-cols-7">
            {cells.map((day, idx) => {
              const dayLeaves = day ? getLeavesForDay(day) : [];
              const isToday =
                day === today.getDate() &&
                month === today.getMonth() + 1 &&
                year === today.getFullYear();

              return (
                <div
                  key={idx}
                  className={`min-h-[100px] border-b border-r border-border p-2 ${
                    day ? "bg-card" : "bg-muted/40"
                  }`}
                >
                  {day && (
                    <>
                      <span
                        className={`text-[13px] font-medium tabular-nums ${
                          isToday
                            ? "bg-brand-600 text-white rounded-full w-7 h-7 flex items-center justify-center"
                            : "text-foreground"
                        }`}
                      >
                        {day}
                      </span>
                      <div className="mt-1 space-y-1">
                        {dayLeaves.slice(0, 3).map((leave) => (
                          <div
                            key={leave.id}
                            className="text-[10px] leading-tight px-1.5 py-0.5 rounded truncate"
                            style={{
                              backgroundColor: (leave.leave_type_color ?? "#6366f1") + "20",
                              color: leave.leave_type_color ?? "#6366f1",
                            }}
                            title={`${leave.first_name} ${leave.last_name} - ${leaveTypeLabel(t, { code: leave.leave_type_code, name: leave.leave_type_name })}`}
                          >
                            {leave.first_name} {leave.last_name[0]}.
                          </div>
                        ))}
                        {dayLeaves.length > 3 && (
                          <div className="text-[10px] tabular-nums text-muted-foreground px-1.5">
                            +{dayLeaves.length - 3}{" "}<LocalizedText translationKey="interfaceText.more" /></div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
