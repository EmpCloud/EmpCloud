export const SUPPORTED_LANGUAGES = ["en", "hi", "es", "fr", "de", "ar", "pt", "ja", "zh"] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export function resolveLanguage(language: string | null | undefined): SupportedLanguage {
  const base = language?.trim().toLowerCase().replace("_", "-").split("-")[0];
  return SUPPORTED_LANGUAGES.includes(base as SupportedLanguage) ? base as SupportedLanguage : "en";
}
