import { useTranslation } from "react-i18next";

/** Text-only boundary for small shared labels, including components without their own translation hook. */
export function LocalizedText({ translationKey }: { translationKey: string }) {
  const { t } = useTranslation();
  return <>{t(translationKey)}</>;
}

/** Subscribe the owning component so attribute labels update immediately on language changes. */
export function useLocalizedLabels() {
  return useTranslation().t;
}
