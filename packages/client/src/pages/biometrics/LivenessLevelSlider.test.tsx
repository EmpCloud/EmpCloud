import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { LivenessLevelSlider, type LivenessLevel } from "./LivenessLevelSlider";
import en from "@/locales/en.json";
import es from "@/locales/es.json";
import de from "@/locales/de.json";
import fr from "@/locales/fr.json";
import pt from "@/locales/pt.json";
import hi from "@/locales/hi.json";
import ja from "@/locales/ja.json";
import zh from "@/locales/zh.json";
import ar from "@/locales/ar.json";

const translation = vi.hoisted(() => ({ copy: {} as Record<string, string> }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => translation.copy[key.split(".").at(-1)!] ?? key }),
}));

it.each<[LivenessLevel, number, string]>([
  ["low", 0, "Low"], ["moderate", 1, "Moderate"], ["high", 2, "High"],
])("exposes the persisted %s level through an accessible three-stop native slider", (level, position, label) => {
  translation.copy = en.kioskPin;
  const html = renderToStaticMarkup(<LivenessLevelSlider level={level} onChange={vi.fn()} />);
  expect(html).toContain('type="range"');
  expect(html).toContain('min="0" max="2" step="1"');
  expect(html).toContain(`value="${position}"`);
  expect(html).toContain(`aria-valuetext="${label}"`);
  expect(html).toContain('aria-describedby="liveness-level-description"');
  expect(html).toContain('for="liveness-level-slider"');
  expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
});

it("locks the slider and all sensitivity shortcuts while loading or saving", () => {
  translation.copy = en.kioskPin;
  const html = renderToStaticMarkup(<LivenessLevelSlider level="moderate" onChange={vi.fn()} disabled />);
  expect(html.match(/disabled=""/g)).toHaveLength(4);
});

it.each(Object.entries({ en, es, de, fr, pt, hi, ja, zh, ar }))("uses existing %s translations for every level and explanation", (_language, resource) => {
  translation.copy = resource.kioskPin;
  for (const level of ["low", "moderate", "high"] as const) {
    const html = renderToStaticMarkup(<LivenessLevelSlider level={level} onChange={vi.fn()} />);
    expect(html).not.toContain("kioskPin.");
  }
});
