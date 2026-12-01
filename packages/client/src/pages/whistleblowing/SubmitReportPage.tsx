import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation } from "@tanstack/react-query";
import api from "@/api/client";
import { ShieldAlert, Eye, EyeOff, CheckCircle, LockKeyhole, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell, SurfacePanel } from "@/components/ui/PagePattern";

const CATEGORIES = [
  { value: "fraud", label: "Fraud" },
  { value: "corruption", label: "Corruption" },
  { value: "harassment", label: "Harassment" },
  { value: "discrimination", label: "Discrimination" },
  { value: "safety_violation", label: "Safety Violation" },
  { value: "data_breach", label: "Data Breach" },
  { value: "financial_misconduct", label: "Financial Misconduct" },
  { value: "environmental", label: "Environmental" },
  { value: "retaliation", label: "Retaliation" },
  { value: "other", label: "Other" },
];

const SEVERITIES = [
  { value: "low", label: "Low", color: "bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300" },
  { value: "medium", label: "Medium", color: "bg-yellow-100 dark:bg-yellow-950/40 text-yellow-700 dark:text-yellow-300" },
  { value: "high", label: "High", color: "bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300" },
  { value: "critical", label: "Critical", color: "bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300" },
];

export default function SubmitReportPage() {
  const { t } = useTranslation();
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [category, setCategory] = useState("");
  const [severity, setSeverity] = useState("medium");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [submittedCase, setSubmittedCase] = useState<string | null>(null);

  const submitMutation = useMutation({
    mutationFn: (data: {
      category: string;
      severity: string;
      subject: string;
      description: string;
      is_anonymous: boolean;
    }) => api.post("/whistleblowing/reports", data).then((r) => r.data),
    onSuccess: (data) => {
      setSubmittedCase(data.data.case_number);
    },
  });

  if (submittedCase) {
    return (
      <PageShell className="mx-auto max-w-4xl pt-4">
        <SurfacePanel className="px-6 py-10 text-center sm:px-10">
          <span className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CheckCircle aria-hidden="true" className="h-9 w-9" />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{t("submitReport.success.title")}</h1>
          <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
            {t("submitReport.success.description")}
          </p>
          <div className="mx-auto my-7 max-w-lg rounded-xl border border-dashed border-brand-300 bg-brand-50/60 p-6 dark:border-brand-800 dark:bg-brand-950/30">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t("submitReport.success.caseNumberLabel")}</p>
            <p className="mt-2 break-all font-mono text-3xl font-semibold tabular-nums text-brand-700 dark:text-brand-300" translate="no">{submittedCase}</p>
          </div>
          <div className="mx-auto max-w-lg rounded-xl border border-amber-200 bg-amber-50 p-4 text-left dark:border-amber-900 dark:bg-amber-950/40">
            <p className="text-[13px] text-amber-800 dark:text-amber-200 font-medium">{t("submitReport.success.importantLabel")}</p>
            <ul className="text-[13px] text-amber-700 dark:text-amber-300 mt-1 list-disc list-inside space-y-1">
              <li>{t("submitReport.success.saveCaseNumber")}</li>
              <li>{isAnonymous ? t("submitReport.success.identityAnonymous") : t("submitReport.success.identityAttached")}</li>
              <li>{t("submitReport.success.trackReportHint")}</li>
            </ul>
          </div>
          <button
            type="button"
            onClick={() => {
              setSubmittedCase(null);
              setCategory("");
              setSeverity("medium");
              setSubject("");
              setDescription("");
            }}
            className="mt-7 inline-flex min-h-10 items-center justify-center rounded-lg bg-brand-600 px-6 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            {t("submitReport.success.submitAnother")}
          </button>
        </SurfacePanel>
      </PageShell>
    );
  }

  return (
    <PageShell className="mx-auto max-w-6xl">
      <PageHeader
        title={t("submitReport.header.title")}
        description={t("submitReport.header.subtitle")}
        icon={ShieldAlert}
        size="prominent"
      />

      <SurfacePanel className="mx-auto w-full max-w-4xl p-5 sm:p-7">
        <div className="mb-7 flex items-start gap-3 rounded-xl border border-emerald-100 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-card text-emerald-600 shadow-sm dark:text-emerald-300">
            <LockKeyhole aria-hidden="true" className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-foreground">{t("submitReport.anonymous.anonymousTitle")}</p>
            <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{t("submitReport.anonymous.anonymousDescription")}</p>
          </div>
        </div>

        <form
          className="space-y-6"
          onSubmit={(event) => {
            event.preventDefault();
            submitMutation.mutate({ category, severity, subject, description, is_anonymous: isAnonymous });
          }}
        >
        {/* Anonymous Toggle */}
        <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted/40 p-4">
          <div className="flex items-center gap-3">
            {isAnonymous ? (
              <EyeOff className="h-5 w-5 text-green-600 dark:text-green-400" />
            ) : (
              <Eye className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            )}
            <div>
              <p className="font-medium text-foreground">
                {isAnonymous ? t("submitReport.anonymous.anonymousTitle") : t("submitReport.anonymous.identifiedTitle")}
              </p>
              <p className="text-[13px] text-muted-foreground">
                {isAnonymous
                  ? t("submitReport.anonymous.anonymousDescription")
                  : t("submitReport.anonymous.identifiedDescription")}
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isAnonymous}
            aria-label={isAnonymous ? t("submitReport.anonymous.anonymousTitle") : t("submitReport.anonymous.identifiedTitle")}
            onClick={() => setIsAnonymous(!isAnonymous)}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ${
              isAnonymous ? "border-emerald-500 bg-emerald-500" : "border-border bg-muted"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-card transition-transform ${
                isAnonymous ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        {/* Category */}
        <div className="grid gap-6 md:grid-cols-2">
        <div>
          <label htmlFor="report-category" className="mb-1.5 block text-[13px] font-semibold text-foreground">
            {t("submitReport.form.categoryLabel")} <span className="text-red-500">{t("submitReport.form.required")}</span>
          </label>
          <select
            id="report-category"
            name="category"
            required
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            <option value="">{t("submitReport.form.categoryPlaceholder")}</option>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {t(`submitReport.category.${c.value}`, { defaultValue: c.label })}
              </option>
            ))}
          </select>
        </div>

        {/* Severity */}
        <fieldset>
          <legend className="mb-2 block text-[13px] font-semibold text-foreground">
            {t("submitReport.form.severityLabel")} <span className="text-red-500">{t("submitReport.form.required")}</span>
          </legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-2">
            {SEVERITIES.map((s) => (
              <label key={s.value} className={`flex min-h-11 cursor-pointer items-center justify-center rounded-lg border px-3 py-2 text-[13px] font-semibold transition-colors duration-150 focus-within:ring-2 focus-within:ring-brand-500 ${severity === s.value ? `${s.color} border-current` : "border-border bg-card text-muted-foreground hover:bg-muted"}`}>
                <input className="sr-only" type="radio" name="severity" value={s.value} checked={severity === s.value} onChange={() => setSeverity(s.value)} />
                {t(`submitReport.severity.${s.value}`, { defaultValue: s.label })}
              </label>
            ))}
          </div>
        </fieldset>
        </div>

        {/* Subject */}
        <div>
          <label htmlFor="report-subject" className="mb-1.5 block text-[13px] font-semibold text-foreground">
            {t("submitReport.form.subjectLabel")} <span className="text-red-500">{t("submitReport.form.required")}</span>
          </label>
          <input
            type="text"
            id="report-subject"
            name="subject"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={t("submitReport.form.subjectPlaceholder")}
            maxLength={255}
            className="min-h-11 w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground placeholder:text-muted-foreground focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>

        {/* Description */}
        <div>
          <label htmlFor="report-description" className="mb-1.5 block text-[13px] font-semibold text-foreground">
            {t("submitReport.form.descriptionLabel")} <span className="text-red-500">{t("submitReport.form.required")}</span>
          </label>
          <textarea
            id="report-description"
            name="description"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={6}
            placeholder={t("submitReport.form.descriptionPlaceholder")}
            className="w-full resize-y rounded-lg border border-border bg-card px-3 py-2 text-foreground placeholder:text-muted-foreground focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>

        {/* Submit */}
        {submitMutation.isError && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-[13px] text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            {t("submitReport.error.submitFailed")}
          </div>
        )}

        <div className="flex justify-end border-t border-border pt-5">
          <button
            type="submit"
            disabled={!category || !subject || !description || submitMutation.isPending}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitMutation.isPending && <Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />}
            {submitMutation.isPending ? t("submitReport.actions.submitting") : t("submitReport.actions.submit")}
          </button>
        </div>
        </form>
      </SurfacePanel>
    </PageShell>
  );
}
