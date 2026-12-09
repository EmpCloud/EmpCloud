import i18n from "i18next";

/** The selected application language, independent of the browser language. */
export function getFormattingLocale(): string {
  return i18n.resolvedLanguage || i18n.language || "en";
}
