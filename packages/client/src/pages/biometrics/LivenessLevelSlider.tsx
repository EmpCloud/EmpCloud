import { useTranslation } from "react-i18next";

export type LivenessLevel = "low" | "moderate" | "high";

const LEVELS = ["low", "moderate", "high"] as const;
const COPY = {
  low: { label: "kioskPin.levelLow", description: "kioskPin.levelLowDesc" },
  moderate: { label: "kioskPin.levelModerate", description: "kioskPin.levelModerateDesc" },
  high: { label: "kioskPin.levelHigh", description: "kioskPin.levelHighDesc" },
};

export function LivenessLevelSlider({ level, onChange, disabled = false }: {
  level: LivenessLevel;
  onChange: (level: LivenessLevel) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <div className="mt-5 rounded-xl border border-border bg-muted/30 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label htmlFor="liveness-level-slider" className="text-sm font-semibold text-foreground">
          {t("kioskPin.sensitivityLevel")}
        </label>
        <span className="text-sm font-medium text-brand-700 dark:text-brand-300">{t(COPY[level].label)}</span>
      </div>
      <p id="liveness-level-description" aria-live="polite" className="mt-1 text-xs leading-5 text-muted-foreground">
        {t(COPY[level].description)}
      </p>
      <input
        id="liveness-level-slider"
        name="liveness_level"
        type="range"
        min={0}
        max={2}
        step={1}
        value={LEVELS.indexOf(level)}
        aria-valuetext={t(COPY[level].label)}
        aria-describedby="liveness-level-description"
        disabled={disabled}
        onChange={(event) => {
          const next = LEVELS[Number(event.target.value)];
          if (next) onChange(next);
        }}
        className="mt-3 h-8 w-full cursor-pointer rounded-lg accent-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 disabled:cursor-not-allowed disabled:opacity-50"
      />
      <div className="grid grid-cols-3 gap-2">
        {LEVELS.map((value, index) => (
          <button
            key={value}
            type="button"
            disabled={disabled}
            aria-pressed={level === value}
            onClick={() => onChange(value)}
            className={`min-h-11 rounded-lg text-xs hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 disabled:cursor-not-allowed disabled:opacity-50 ${index === 0 ? "text-start" : index === 2 ? "text-end" : "text-center"} ${level === value ? "font-semibold text-brand-700 dark:text-brand-300" : "text-muted-foreground"}`}
          >
            {t(COPY[value].label)}
          </button>
        ))}
      </div>
    </div>
  );
}
