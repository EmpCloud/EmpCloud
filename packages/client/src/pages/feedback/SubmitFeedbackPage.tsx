import "./submit-feedback.css";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useMutation } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Heart,
  Layers3,
  LoaderCircle,
  MessageCircle,
  MessageSquarePlus,
  RotateCcw,
  Send,
  ShieldCheck,
  Zap,
} from "lucide-react";
import api from "@/api/client";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { PageShell, SurfacePanel } from "@/components/ui/PagePattern";

const CATEGORIES = [
  { value: "workplace", label: "Workplace" },
  { value: "management", label: "Management" },
  { value: "process", label: "Process" },
  { value: "culture", label: "Culture" },
  { value: "harassment", label: "Harassment" },
  { value: "safety", label: "Safety" },
  { value: "suggestion", label: "Suggestion" },
  { value: "other", label: "Other" },
] as const;

const controlClassName =
  "w-full rounded-lg border border-border bg-background px-11 py-3 text-[13px] text-foreground shadow-sm outline-none transition-colors duration-150 placeholder:text-muted-foreground focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:focus:ring-brand-900/40";

const FEEDBACK_MESSAGE_MAX_LENGTH = 1000;

interface SubmitFeedbackPayload {
  category: string;
  subject: string;
  message: string;
  is_urgent: boolean;
  is_anonymous: true;
}

interface FieldErrors {
  subject?: string;
  message?: string;
}

function PageHeader({ title, description, icon: Icon, backLink }: { title: string; description: string; icon: typeof MessageSquarePlus; size: string; backLink: { to: string; label: string; variant: string } }) {
  return <header><div><div className="flex items-start gap-4"><Link to={backLink.to} aria-label={backLink.label} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground shadow-sm"><ArrowLeft size={16} aria-hidden="true" /></Link><span aria-hidden="true" className="flex shrink-0 items-center justify-center"><Icon className="h-7 w-7" /></span><div className="min-w-0"><h1 className="text-2xl font-semibold tracking-tight">{title}</h1><p className="mt-1 text-sm text-muted-foreground">{description}</p></div></div></div></header>;
}

export default function SubmitFeedbackPage() {
  const { t } = useTranslation();
  const [category, setCategory] = useState("workplace");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [isUrgent, setIsUrgent] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const subjectRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const successHeadingRef = useRef<HTMLHeadingElement>(null);

  const resetForm = () => {
    setCategory("workplace");
    setSubject("");
    setMessage("");
    setIsUrgent(false);
    setFieldErrors({});
  };

  const submitMutation = useMutation<unknown, unknown, SubmitFeedbackPayload>({
    mutationFn: (data) => api.post("/feedback", data).then((response) => response.data.data),
    onSuccess: () => {
      setSubmitted(true);
      resetForm();
    },
  });

  useEffect(() => {
    if (!submitted) return;

    const animationFrame = window.requestAnimationFrame(() => successHeadingRef.current?.focus());
    return () => window.cancelAnimationFrame(animationFrame);
  }, [submitted]);

  const handleClear = () => {
    resetForm();
    submitMutation.reset();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitMutation.reset();

    const trimmedSubject = subject.trim();
    const trimmedMessage = message.trim();
    const nextErrors: FieldErrors = {};

    if (!trimmedSubject) {
      nextErrors.subject = t("submitFeedback.error.titleRequired", {
        defaultValue: "Enter a subject.",
      });
    }

    if (!trimmedMessage) {
      nextErrors.message = t("submitFeedback.error.messageRequired", {
        defaultValue: "Enter your feedback message.",
      });
    }

    setSubject(trimmedSubject);
    setMessage(trimmedMessage);
    setFieldErrors(nextErrors);

    if (nextErrors.subject) {
      subjectRef.current?.focus();
      return;
    }

    if (nextErrors.message) {
      messageRef.current?.focus();
      return;
    }

    submitMutation.mutate({
      category,
      subject: trimmedSubject,
      message: trimmedMessage,
      is_urgent: isUrgent,
      is_anonymous: true,
    });
  };

  if (submitted) {
    return (
      <PageShell className="submit-feedback-ui">
        <PageHeader
          title={t("submitFeedback.page.title")}
          description={t("submitFeedback.page.subtitle", {
            defaultValue: "Share your thoughts, report an issue, or suggest an improvement.",
          })}
          icon={MessageSquarePlus}
          size="prominent"
          backLink={{
            to: "/feedback/my",
            label: t("submitFeedback.action.back", { defaultValue: "Back to my feedback" }),
            variant: "icon",
          }}
        />
        <SurfacePanel className="mx-auto max-w-2xl p-8 text-center sm:p-12" role="status" aria-live="polite">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CheckCircle2 aria-hidden="true" className="h-8 w-8" />
          </span>
          <h2
            ref={successHeadingRef}
            tabIndex={-1}
            className="mt-5 text-xl font-semibold text-foreground outline-none"
          >
            {t("submitFeedback.success.title")}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            {t("submitFeedback.success.description")}
          </p>
          <button
            type="button"
            onClick={() => {
              submitMutation.reset();
              setSubmitted(false);
            }}
            className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            <MessageSquarePlus aria-hidden="true" className="h-4 w-4" />
            {t("submitFeedback.success.submitAnother")}
          </button>
        </SurfacePanel>
      </PageShell>
    );
  }

  const benefits = [
    {
      icon: ShieldCheck,
      iconClassName: "bg-sky-50 text-sky-600 dark:bg-sky-950/40 dark:text-sky-300",
      title: t("submitFeedback.benefits.anonymous.title", { defaultValue: "Identity Protected" }),
      description: t("submitFeedback.benefits.anonymous.description", {
        defaultValue: "Your name and email are not shown to HR reviewers.",
      }),
    },
    {
      icon: Zap,
      iconClassName: "bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300",
      title: t("submitFeedback.benefits.improve.title", { defaultValue: "Helps Us Improve" }),
      description: t("submitFeedback.benefits.improve.description", {
        defaultValue: "Your feedback drives meaningful enhancements.",
      }),
    },
    {
      icon: Heart,
      iconClassName: "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300",
      title: t("submitFeedback.benefits.quick.title", { defaultValue: "Quick & Easy" }),
      description: t("submitFeedback.benefits.quick.description", {
        defaultValue: "Share your thoughts in just a few steps.",
      }),
    },
  ];

  return (
    <PageShell className="submit-feedback-ui">
      <PageHeader
        title={t("submitFeedback.page.title")}
        description={t("submitFeedback.page.subtitle", {
          defaultValue: "Share your thoughts, report an issue, or suggest an improvement.",
        })}
        icon={MessageSquarePlus}
        size="prominent"
        backLink={{
          to: "/feedback/my",
          label: t("submitFeedback.action.back", { defaultValue: "Back to my feedback" }),
          variant: "icon",
        }}
      />

      <div className="sf-columns">
        <SurfacePanel className="sf-form-panel">
          <div className="sf-privacy rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/70 dark:bg-amber-950/30">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300">
                <ShieldCheck aria-hidden="true" className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-amber-950 dark:text-amber-100">
                  {t("submitFeedback.anonymousBanner.title")}
                </p>
                <p className="mt-1 text-[12px] leading-5 text-amber-800 dark:text-amber-300">
                  {t("submitFeedback.anonymousBanner.description")}
                </p>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="sf-form"
            aria-busy={submitMutation.isPending}
            noValidate
          >
            <div>
              <label htmlFor="feedback-category" className="mb-1.5 block text-[13px] font-semibold text-foreground">
                {t("submitFeedback.field.category")} <span aria-hidden="true" className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Layers3 aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <select
                  id="feedback-category"
                  name="category"
                  disabled={submitMutation.isPending}
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  className={controlClassName}
                  required
                >
                  {CATEGORIES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {t(`submitFeedback.category.${option.value}`, { defaultValue: option.label })}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="feedback-subject" className="mb-1.5 block text-[13px] font-semibold text-foreground">
                {t("submitFeedback.field.subject")} <span aria-hidden="true" className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <FileText aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  ref={subjectRef}
                  id="feedback-subject"
                  name="subject"
                  disabled={submitMutation.isPending}
                  type="text"
                  value={subject}
                  onChange={(event) => {
                    setSubject(event.target.value);
                    if (fieldErrors.subject) {
                      setFieldErrors((current) => ({ ...current, subject: undefined }));
                    }
                  }}
                  className={controlClassName}
                  placeholder={t("submitFeedback.field.subjectPlaceholder")}
                  aria-invalid={Boolean(fieldErrors.subject)}
                  aria-describedby={fieldErrors.subject ? "feedback-subject-error" : undefined}
                  maxLength={255}
                  required
                />
              </div>
              {fieldErrors.subject && (
                <p id="feedback-subject-error" role="alert" className="mt-1.5 text-[12px] text-rose-600 dark:text-rose-300">
                  {fieldErrors.subject}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="feedback-message" className="mb-1.5 block text-[13px] font-semibold text-foreground">
                {t("submitFeedback.field.message")} <span aria-hidden="true" className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <MessageCircle aria-hidden="true" className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                <textarea
                  ref={messageRef}
                  id="feedback-message"
                  name="message"
                  disabled={submitMutation.isPending}
                  value={message}
                  onChange={(event) => {
                    setMessage(event.target.value);
                    if (fieldErrors.message) {
                      setFieldErrors((current) => ({ ...current, message: undefined }));
                    }
                  }}
                  className={`${controlClassName} sf-message resize-y pr-4`}
                  placeholder={t("submitFeedback.field.messagePlaceholder")}
                  aria-invalid={Boolean(fieldErrors.message)}
                  aria-describedby={
                    fieldErrors.message
                      ? "feedback-message-error feedback-message-count"
                      : "feedback-message-count"
                  }
                  maxLength={FEEDBACK_MESSAGE_MAX_LENGTH}
                  required
                />
              </div>
              {fieldErrors.message && (
                <p id="feedback-message-error" role="alert" className="mt-1.5 text-[12px] text-rose-600 dark:text-rose-300">
                  {fieldErrors.message}
                </p>
              )}
              <p id="feedback-message-count" className="mt-1.5 text-right text-[11px] tabular-nums text-muted-foreground">
                {t("submitFeedback.field.characterCount", {
                  count: message.length,
                  max: FEEDBACK_MESSAGE_MAX_LENGTH,
                  defaultValue: "{{count}} / {{max}}",
                })}
              </p>
            </div>

            <div className="flex items-start gap-3">
              <input
                id="feedback-urgent"
                name="isUrgent"
                disabled={submitMutation.isPending}
                type="checkbox"
                checked={isUrgent}
                onChange={(event) => setIsUrgent(event.target.checked)}
                aria-describedby="feedback-urgent-description"
                className="mt-0.5 h-4 w-4 rounded border-border text-rose-600 focus-visible:ring-2 focus-visible:ring-rose-500"
              />
              <div>
                <label htmlFor="feedback-urgent" className="flex cursor-pointer items-center gap-1.5 text-[13px] font-semibold text-foreground">
                  <AlertTriangle aria-hidden="true" className="h-4 w-4 text-rose-500" />
                  {t("submitFeedback.field.markUrgent")}
                </label>
                <p id="feedback-urgent-description" className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
                  {t("submitFeedback.field.urgentDescription", {
                    defaultValue: "Use this for critical issues that need immediate attention.",
                  })}
                </p>
              </div>
            </div>

            {submitMutation.isError && (
              <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
                {t("submitFeedback.error.submitFailed")}
              </p>
            )}

            <div className="sf-form-actions">
              <button
                type="button"
                onClick={handleClear}
                disabled={submitMutation.isPending}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-5 text-sm font-semibold text-foreground shadow-sm transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RotateCcw aria-hidden="true" className="h-4 w-4" />
                {t("submitFeedback.action.clear", { defaultValue: "Clear" })}
              </button>
              <button
                type="submit"
                disabled={submitMutation.isPending}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitMutation.isPending ? (
                  <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
                ) : (
                  <Send aria-hidden="true" className="h-4 w-4" />
                )}
                {submitMutation.isPending ? t("submitFeedback.action.submitting") : t("submitFeedback.action.submit")}
              </button>
            </div>
          </form>
        </SurfacePanel>

        <aside
          aria-labelledby="feedback-benefits-title"
          className="sf-benefits"
        >
          <svg className="sf-illustration" viewBox="0 0 400 245" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="sf-envelope" x1="110" y1="120" x2="300" y2="235" gradientUnits="userSpaceOnUse"><stop stopColor="#a6c7ff" /><stop offset="1" stopColor="#6269ee" /></linearGradient>
              <linearGradient id="sf-lock" x1="255" y1="155" x2="305" y2="220" gradientUnits="userSpaceOnUse"><stop stopColor="#b7a4ff" /><stop offset="1" stopColor="#7040e8" /></linearGradient>
              <filter id="sf-shadow" x="50" y="0" width="320" height="245" filterUnits="userSpaceOnUse"><feDropShadow dx="0" dy="5" stdDeviation="6" floodColor="#7c72d8" floodOpacity=".17" /></filter>
            </defs>
            <path d="M48 160C26 121 79 76 117 88C118 18 228 10 260 70C320 40 365 93 350 135C399 193 322 231 241 224H101C56 228 24 197 48 160Z" fill="#e8e7ff" />
            <circle cx="203" cy="111" r="83" fill="#dce7ff" opacity=".6" />
            <g filter="url(#sf-shadow)"><path d="M111 117L200 54L290 117V211H111V117Z" fill="#7489f9" /><rect x="128" y="65" width="143" height="134" rx="12" fill="#fff" stroke="#dddfff" strokeWidth="3" /><path d="M151 90H247M151 109H247M151 128H227" stroke="#dcdcfb" strokeWidth="6" strokeLinecap="round" /><path d="M111 117L201 177L290 117V210C290 217 285 222 278 222H123C116 222 111 217 111 210V117Z" fill="url(#sf-envelope)" /><path d="M114 216L183 166C193 158 204 158 215 166L287 216" stroke="#a8b8ff" strokeWidth="2" /></g>
            <circle cx="286" cy="190" r="44" fill="#d9d0ff" /><circle cx="286" cy="190" r="34" fill="url(#sf-lock)" stroke="#c8baff" strokeWidth="3" /><rect x="272" y="187" width="28" height="24" rx="6" fill="#fff" /><path d="M278 187V181C278 170 294 170 294 181V187" stroke="#fff" strokeWidth="5" /><path d="M286 195V201" stroke="#8b5cf6" strokeWidth="4" strokeLinecap="round" />
            <path d="M281 40L287 24M299 48L311 39M305 64L322 62" stroke="#facc15" strokeWidth="6" strokeLinecap="round" />
          </svg>

          <div className="relative">
            <h2 id="feedback-benefits-title" className="text-2xl font-semibold tracking-tight text-foreground">
              {t("submitFeedback.benefits.title", { defaultValue: "We value your feedback" })}
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              {t("submitFeedback.benefits.subtitle", {
                defaultValue: "Help us make the platform better for everyone.",
              })}
            </p>

            <ul className="mt-7 space-y-5">
              {benefits.map(({ icon: BenefitIcon, iconClassName, title, description }) => (
                <li key={title} className="flex items-start gap-4">
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconClassName}`}>
                    <BenefitIcon aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">{title}</h3>
                    <p className="mt-0.5 text-[12px] leading-5 text-muted-foreground">{description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </PageShell>
  );
}
