import "./daily-check-in.css";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/api/client";
import { useNavigate } from "react-router-dom";
import {
  Heart,
  Zap,
  Moon,
  Dumbbell,
  CheckCircle,
  ArrowLeft,
  CalendarDays,
  Flower2,
  BedDouble,
  Footprints,
  FileText,
  Loader2,
} from "lucide-react";

const todayISO = () => new Date().toISOString().split("T")[0];

// Mood options — label text comes from i18n (wellness.checkIn.mood.*).
const MOODS = [
  { value: "great", emoji: "🤩" },
  { value: "good", emoji: "😀" },
  { value: "okay", emoji: "😐" },
  { value: "low", emoji: "😔" },
  { value: "stressed", emoji: "😰" },
];

export default function DailyCheckInPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [submitted, setSubmitted] = useState(false);

  const [form, setForm] = useState({
    mood: "",
    energy_level: 3,
    sleep_hours: "",
    exercise_minutes: "",
    notes: "",
  });

  // #1456 — Detect if the user already checked in today so we can disable the form.
  const today = todayISO();
  const { data: todayCheckInsData, isLoading: loadingToday, isError: checkInLoadError, refetch: retryToday } = useQuery({
    queryKey: ["wellness-checkins-today", today],
    queryFn: () =>
      api
        .get("/wellness/check-ins", {
          params: { start_date: today, end_date: today, per_page: 1 },
        })
        .then((r) => r.data),
  });
  const todaysCheckIn = (todayCheckInsData?.data || [])[0] || null;
  const alreadyCheckedIn = !!todaysCheckIn;

  const mutation = useMutation({
    mutationFn: (data: any) => api.post("/wellness/check-in", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wellness-summary"] });
      queryClient.invalidateQueries({ queryKey: ["wellness-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["wellness-checkins"] });
      queryClient.invalidateQueries({ queryKey: ["wellness-checkins-today"] });
      setSubmitted(true);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.mood) return;

    mutation.mutate({
      mood: form.mood,
      energy_level: form.energy_level,
      sleep_hours: form.sleep_hours ? parseFloat(form.sleep_hours) : null,
      exercise_minutes: form.exercise_minutes ? parseInt(form.exercise_minutes) : 0,
      notes: form.notes || null,
    });
  };

  if (submitted || alreadyCheckedIn) {
    return (
      <div className="daily-check-in checkin-result">
        <div className="checkin-result-card" role="status">
          <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold tracking-tight text-foreground mb-2">
            {submitted ? t("wellness.checkIn.completeTitle") : t("wellness.checkIn.alreadyTitle")}
          </h2>
          <p className="text-muted-foreground mb-6">
            {submitted ? t("wellness.checkIn.completeText") : t("wellness.checkIn.alreadyText")}
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={() => navigate("/wellness/my")}
              className="checkin-primary-button"
            >
              {t("wellness.checkIn.viewMyWellness")}
            </button>
            <button
              onClick={() => navigate("/wellness")}
              className="checkin-secondary-button"
            >
              {t("wellness.checkIn.explorePrograms")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loadingToday) {
    return <div className="daily-check-in checkin-result" role="status"><Loader2 className="checkin-spinner" aria-hidden="true" />{t("wellness.checkIn.loading")}</div>;
  }
  if (checkInLoadError) {
    return <div className="daily-check-in checkin-result"><div className="checkin-result-card" role="alert"><p>{t("wellness.checkIn.loadError")}</p><button type="button" className="checkin-primary-button" onClick={() => void retryToday()}>{t("common.retry")}</button></div></div>;
  }

  return (
    <div className="daily-check-in">
      <header className="checkin-heading">
        <button type="button" onClick={() => navigate(-1)} className="checkin-back" aria-label={t("common.back")}><ArrowLeft aria-hidden="true" /></button>
        <div><h1>{t("wellness.checkIn.title")}</h1><p><CalendarDays aria-hidden="true" /><time dateTime={today}>{new Intl.DateTimeFormat(i18n.resolvedLanguage || i18n.language, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date())}</time></p></div>
      </header>

      <section className="checkin-hero" aria-labelledby="checkin-intro">
        <span className="checkin-lotus"><Flower2 aria-hidden="true" /></span>
        <div className="checkin-hero-copy"><h2 id="checkin-intro">{t("wellness.checkIn.introTitle")}</h2><p>{t("wellness.checkIn.introDescription")}</p></div>
        <svg className="checkin-hero-art" viewBox="0 0 340 180" aria-hidden="true">
          <ellipse cx="180" cy="162" rx="133" ry="12" fill="#ddd1f8" />
          <g fill="#c4a9f3"><path d="M100 155C54 121 39 58 66 63c25 5 39 55 34 92Z"/><path d="M104 156C83 113 91 28 111 49c22 23 9 72-7 107Z"/><path d="M240 157c3-53 49-103 56-80 8 27-26 67-56 80Z"/><path d="M246 155c31-45 83-62 72-37-10 22-45 37-72 37Z"/></g>
          <g fill="#e0d2fa"><path d="M103 157c-35-9-79-43-57-48 23-6 49 18 57 48Z"/><path d="M244 159c-10-37 4-84 18-71 13 12 1 50-18 71Z"/></g>
          <path d="M147 111c-4 18-18 24-33 25l-17-1c-8 0-10 7-1 10 25 7 58-6 65-28m39-6c4 18 18 24 33 25l17-1c8 0 10 7 1 10-25 7-58-6-65-28" fill="#efb091"/>
          <path d="M153 84q24-16 43 0l14 32-17 9-3-15-2 27h-42l7-28-8 16-15-9Z" fill="#9570e6"/>
          <path d="M166 71h16v16q-8 8-16 0Z" fill="#e9a081"/>
          <path d="M153 133c-22 0-40 7-42 18-2 13 26 19 61 12 25-5 44-17 36-25-7-8-25-5-37 1" fill="#30334e"/>
          <path d="M191 133c22 0 40 7 42 18 2 13-26 19-61 12-25-5-44-17-36-25 7-8 25-5 37 1" fill="#3a3b59"/>
          <path d="M156 158q17-6 25 2c2 6-19 9-29 5Z" fill="#efb091"/>
          <ellipse cx="174" cy="55" rx="23" ry="28" fill="#f3b79a"/>
          <path d="M151 53c-6-25 9-39 26-35 18 0 26 16 21 36-9-4-15-15-18-20-6 11-15 17-29 19Z" fill="#252944"/>
          <circle cx="188" cy="15" r="13" fill="#252944"/>
          <path d="M159 58q4 4 8 0m14 0q4 4 8 0m-21 11q6 5 12 0" fill="none" stroke="#9f665a" strokeWidth="2" strokeLinecap="round"/>
        </svg>
      </section>

      <form onSubmit={handleSubmit} className="checkin-form">
        <fieldset className="checkin-mood-section">
          <legend className="sr-only">{t("wellness.checkIn.moodQuestion")}</legend>
          <div className="checkin-section-heading"><span className="checkin-icon checkin-pink"><Heart aria-hidden="true" /></span><div><h2>{t("wellness.checkIn.moodQuestion")}</h2><p>{t("wellness.checkIn.moodHint")}</p></div></div>
          <div className="checkin-moods">{MOODS.map(m => <label key={m.value} className="checkin-mood-option"><input type="radio" name="mood" value={m.value} checked={form.mood === m.value} onChange={() => setForm({ ...form, mood: m.value })} required className="checkin-choice-input" /><span className="checkin-emoji" aria-hidden="true">{m.emoji}</span><span>{t(`wellness.checkIn.mood.${m.value}`)}</span></label>)}</div>
        </fieldset>

        <div className="checkin-energy-section">
          <div className="checkin-section-heading"><span className="checkin-icon checkin-gold"><Zap aria-hidden="true" /></span><div><h2>{t("wellness.checkIn.energyLevel")}</h2><p>{t("wellness.checkIn.energyHint")}</p></div></div>
          <fieldset className="checkin-energy"><legend className="sr-only">{t("wellness.checkIn.energyLevel")}</legend><span className="checkin-energy-end">{t("wellness.checkIn.low")}</span><div className="checkin-energy-options">{[1,2,3,4,5].map(level => <label key={level} className={`checkin-energy-option ${form.energy_level >= level ? "is-filled" : ""}`}><input className="checkin-choice-input" type="radio" name="energy_level" value={level} checked={form.energy_level === level} onChange={() => setForm({ ...form, energy_level: level })} /><span>{new Intl.NumberFormat(i18n.language).format(level)}</span></label>)}</div><span className="checkin-energy-end">{t("wellness.checkIn.high")}</span></fieldset>
        </div>

        <div className="checkin-measurements">
          <div className="checkin-measurement"><span className="checkin-icon checkin-blue"><Moon aria-hidden="true" /></span><div><label htmlFor="checkin-sleep">{t("wellness.checkIn.sleepHours")}</label><div className="checkin-input-wrap"><BedDouble aria-hidden="true" /><input id="checkin-sleep" name="sleep_hours" type="number" inputMode="decimal" autoComplete="off" value={form.sleep_hours} onChange={e => setForm({ ...form, sleep_hours: e.target.value })} placeholder={t("wellness.checkIn.sleepPlaceholder")} step="0.5" min="0" max="24" /></div></div></div>
          <div className="checkin-measurement"><span className="checkin-icon checkin-purple"><Dumbbell aria-hidden="true" /></span><div><label htmlFor="checkin-exercise">{t("wellness.checkIn.exerciseMinutes")}</label><div className="checkin-input-wrap"><Footprints aria-hidden="true" /><input id="checkin-exercise" name="exercise_minutes" type="number" inputMode="numeric" autoComplete="off" value={form.exercise_minutes} onChange={e => setForm({ ...form, exercise_minutes: e.target.value })} placeholder={t("wellness.checkIn.exercisePlaceholder")} step="1" min="0" /></div></div></div>
        </div>

        <div className="checkin-notes"><div className="checkin-section-heading"><span className="checkin-icon checkin-mint"><FileText aria-hidden="true" /></span><div><label htmlFor="checkin-notes">{t("wellness.checkIn.notesLabel")}</label><p id="checkin-notes-hint">{t("wellness.checkIn.notesPlaceholder")}</p></div></div><textarea id="checkin-notes" name="notes" autoComplete="off" aria-describedby="checkin-notes-hint" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={3} placeholder={t("wellness.checkIn.writeNotes")} /></div>
        {mutation.isError && <p className="checkin-error" role="alert">{t("wellness.checkIn.error")}</p>}
        <div className="checkin-submit-row"><button type="submit" disabled={!form.mood || mutation.isPending} className="checkin-submit">{mutation.isPending ? <Loader2 className="checkin-spinner" aria-hidden="true" /> : <CheckCircle aria-hidden="true" />}{mutation.isPending ? t("wellness.checkIn.submitting") : t("wellness.checkIn.submit")}</button></div>
      </form>
    </div>
  );
}
