import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { MessageSquare, AlertTriangle, TrendingUp, Reply, CalendarDays, Download, Layers, Smile, Filter, ArrowRight, Shield, Users, Lightbulb, LayoutGrid } from "lucide-react";
import api from "@/api/client";
import "./feedback-dashboard.css";

type Breakdown = { count: number; category?: string; sentiment?: string | null; status?: string };
type Dashboard = { total: number; urgentCount: number; responseRate: number; byCategory: Breakdown[]; bySentiment: Breakdown[]; byStatus: Breakdown[]; recent: { id: number; category: string; subject: string; status: string; is_urgent: boolean; created_at: string }[] };
const categoryColors: Record<string, string> = { safety: "#f97316", workplace: "#2877ed", management: "#8b5cf6", process: "#06b6d4", culture: "#ec4899", harassment: "#ef4444", suggestion: "#22c55e", other: "#94a3b8", general: "#94a3b8" };
const categoryIcons: Record<string, typeof Layers> = { safety: Shield, management: Users, suggestion: Lightbulb, general: LayoutGrid, other: LayoutGrid };
const sentimentColors: Record<string, string> = { negative: "#ef4444", neutral: "#9aa5be", positive: "#22c55e", unset: "#c4b5fd" };

export default function FeedbackDashboardPage() {
  const { t, i18n } = useTranslation();
  const [percentage, setPercentage] = useState(false);
  const { data: stats, isLoading, isError, refetch, isFetching } = useQuery<Dashboard>({ queryKey: ["feedback-dashboard"], queryFn: () => api.get("/feedback/dashboard").then(r => r.data.data) });
  const number = (value: number) => new Intl.NumberFormat(i18n.language).format(value);
  const percent = (value: number) => new Intl.NumberFormat(i18n.language, { style: "percent", maximumFractionDigits: 0 }).format(value / 100);
  const label = (group: string, key: string) => t(`feedbackDashboard.${group}.${key}`, { defaultValue: key });
  const exportReport = () => {
    if (!stats) return;
    const rows: (string | number)[][] = [[t("feedbackDashboard.title"), t("feedbackDashboard.allTime")], [t("feedbackDashboard.stats.totalFeedback"), stats.total], [t("feedbackDashboard.stats.urgentItems"), stats.urgentCount], [t("feedbackDashboard.stats.responseRate"), percent(stats.responseRate)]];
    for (const [group, items] of [["category", stats.byCategory], ["sentiment", stats.bySentiment], ["status", stats.byStatus]] as const) {
      rows.push([], [t(`feedbackDashboard.sections.${group === "category" ? "byCategory" : group === "sentiment" ? "sentimentDistribution" : "byStatus"}`), t("feedbackDashboard.count")]);
      items.forEach(item => rows.push([label(group, item[group] || "unset"), item.count]));
    }
    const csv = rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "feedback-summary.csv"; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  let offset = 0;
  const sentiments = stats?.bySentiment.map(item => { const start = offset; offset += stats.total ? item.count / stats.total * 100 : 0; return { ...item, key: item.sentiment || "unset", start, end: offset }; }) || [];
  const gradient = sentiments.map(item => `${sentimentColors[item.key] || sentimentColors.unset} ${item.start}% ${item.end}%`).join(",");
  const cards = stats ? [
    { key: "totalFeedback", value: number(stats.total), icon: MessageSquare, tone: "blue" },
    { key: "urgentItems", value: number(stats.urgentCount), icon: AlertTriangle, tone: "rose" },
    { key: "responseRate", value: percent(stats.responseRate), icon: Reply, tone: "green" },
    { key: "newUnread", value: number(stats.byStatus.find(item => item.status === "new")?.count || 0), icon: TrendingUp, tone: "purple" },
  ] : [];
  return <div className="feedback-dash">
    <header className="fd-header"><div className="fd-title"><span className="fd-brand"><MessageSquare aria-hidden="true" /></span><div><h1>{t("feedbackDashboard.title")}</h1><p>{t("feedbackDashboard.subtitle")}</p></div></div><div className="fd-actions"><span className="fd-period"><CalendarDays size={16} aria-hidden="true" />{t("feedbackDashboard.allTime")}</span><button className="fd-export" onClick={exportReport} disabled={!stats || isError || isFetching}><Download size={16} aria-hidden="true" />{t("feedbackDashboard.exportReport")}</button></div></header>
    {isLoading ? <div className="fd-panel fd-empty" role="status">{t("feedbackDashboard.loading")}</div> : isError || !stats ? <div className="fd-panel fd-empty" role="alert"><AlertTriangle aria-hidden="true" /><p>{t("feedbackDashboard.loadError")}</p><button onClick={() => refetch()} disabled={isFetching}>{t("common.retry")}</button></div> : <>
      <div className="fd-stats">{cards.map(card => <Link to="/feedback" className={`fd-stat fd-${card.tone}`} key={card.key}><span className="fd-stat-icon"><card.icon aria-hidden="true" /></span><div><strong>{card.value}</strong><span>{t(`feedbackDashboard.stats.${card.key}`)}</span></div><svg viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden="true"><path d="M0 50 Q70 10 160 55 T310 40 T400 30 V80 H0Z" /></svg></Link>)}</div>
      <div className={`fd-charts ${stats.byCategory.length <= 3 ? "fd-charts-compact" : ""}`}><section className="fd-panel"><div className="fd-section-heading"><h2><Layers aria-hidden="true" />{t("feedbackDashboard.sections.byCategory")}</h2><div className="fd-toggle" role="group" aria-label={t("feedbackDashboard.categoryDisplay")}><button aria-pressed={!percentage} onClick={() => setPercentage(false)}>{t("feedbackDashboard.count")}</button><button aria-pressed={percentage} onClick={() => setPercentage(true)}>{t("feedbackDashboard.percentage")}</button></div></div>
        {stats.byCategory.length ? <div className="fd-categories">{stats.byCategory.map(item => { const key = item.category || "other"; const Icon = categoryIcons[key] || Layers; const share = stats.total ? item.count / stats.total * 100 : 0; return <div className="fd-category" key={key}><span className="fd-category-label"><Icon size={18} style={{ color: categoryColors[key] || "#8b5cf6" }} aria-hidden="true" />{label("category", key)}</span><span className="fd-track" aria-hidden="true"><span style={{ width: `${share}%`, background: categoryColors[key] || "#8b5cf6" }} /></span><strong>{percentage ? percent(share) : number(item.count)}</strong></div>; })}</div> : <p className="fd-empty">{t("feedbackDashboard.empty.noData")}</p>}
      </section><section className="fd-panel"><div className="fd-section-heading"><h2><Smile aria-hidden="true" />{t("feedbackDashboard.sections.sentimentDistribution")}</h2></div><div className="fd-sentiments"><div className="fd-donut" style={{ background: stats.total && gradient ? `conic-gradient(${gradient})` : "var(--fd-track)" }} aria-hidden="true"><div><strong>{number(stats.total)}</strong><span>{t("feedbackDashboard.total")}</span></div></div><ul className="fd-legend">{sentiments.length ? sentiments.map(item => <li key={item.key}><span><i style={{ background: sentimentColors[item.key] || sentimentColors.unset }} />{label("sentiment", item.key)}</span><strong>{number(item.count)}</strong><span>{percent(stats.total ? item.count / stats.total * 100 : 0)}</span></li>) : <li>{t("feedbackDashboard.empty.noData")}</li>}</ul></div></section></div>
      <section className="fd-panel fd-status"><h2><Filter aria-hidden="true" />{t("feedbackDashboard.sections.byStatus")}</h2>{stats.byStatus.length ? stats.byStatus.map(item => <span className={`fd-badge fd-status-${item.status}`} key={item.status}>{label("status", item.status || "new")}<strong>{number(item.count)}</strong></span>) : <p>{t("feedbackDashboard.empty.noData")}</p>}</section>
      <section className="fd-panel"><div className="fd-section-heading"><h2><MessageSquare aria-hidden="true" />{t("feedbackDashboard.sections.recentFeedback")}</h2><Link className="fd-view-all" to="/feedback">{t("common.viewAll")}<ArrowRight size={16} aria-hidden="true" /></Link></div><div className="fd-recent">{stats.recent.length ? stats.recent.map(item => <article className={`fd-feedback ${item.is_urgent ? "is-urgent" : ""}`} key={item.id}><span className="fd-row-icon"><MessageSquare size={19} aria-hidden="true" /></span><div className="fd-row-body"><div className="fd-badges"><span className="fd-badge fd-category-badge">{label("category", item.category)}</span><span className={`fd-badge fd-status-${item.status}`}>{label("status", item.status)}</span>{Boolean(item.is_urgent) && <span className="fd-urgent" aria-label={t("feedbackDashboard.stats.urgentItems")}><AlertTriangle size={15} aria-hidden="true" /></span>}</div><h3>{item.subject}</h3></div><time dateTime={item.created_at}><CalendarDays size={16} aria-hidden="true" />{new Date(item.created_at).toLocaleDateString(i18n.language, { month: "short", day: "numeric", year: "numeric" })}</time></article>) : <p className="fd-empty">{t("feedbackDashboard.empty.noFeedback")}</p>}</div></section>
    </>}
  </div>;
}
