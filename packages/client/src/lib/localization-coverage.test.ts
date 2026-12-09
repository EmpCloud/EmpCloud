import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import en from "@/locales/en.json";
import { resolveLanguage } from "./supported-languages";

const sourceRoot = fileURLToPath(new URL("..", import.meta.url));
function exists(key: string): boolean {
  return key.split(".").reduce<unknown>((value, part) => value && typeof value === "object" ? (value as Record<string, unknown>)[part] : undefined, en) !== undefined;
}
function files(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(join(directory, entry.name)) : /\.tsx?$/.test(entry.name) && !entry.name.includes(".test.") ? [join(directory, entry.name)] : []);
}

describe("application localization coverage", () => {
  it("every statically referenced translation key exists, including shared labels", () => {
    const missing = new Set<string>();
    for (const file of files(sourceRoot)) {
      const tree = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, file.endsWith("tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
      const check = (key: string) => { if (!exists(key) && !exists(`${key}_other`)) missing.add(`${file.replace(sourceRoot, "")} → ${key}`); };
      const visit = (node: ts.Node) => {
        if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && ["t", "translateLabel"].includes(node.expression.text) && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) check(node.arguments[0].text);
        if (ts.isPropertyAssignment(node) && node.name.getText(tree) === "i18nKey" && ts.isStringLiteral(node.initializer)) check(node.initializer.text);
        if (ts.isJsxAttribute(node) && node.name.getText(tree) === "translationKey" && node.initializer && ts.isStringLiteral(node.initializer)) check(node.initializer.text);
        ts.forEachChild(node, visit);
      };
      visit(tree);
    }
    expect([...missing]).toEqual([]);
  });
  it("keeps visible JSX copy translated, allowing only technical and product names", () => {
    const technicalText = new Set(["Authorization: Bearer", "Ctrl K", "EMP AI", "EMP Cloud", "PNG", "PDF", "PayPal", "HPL", "₹ INR", "Stripe (Card)", "Razorpay (UPI/Card)", "PNG, JPG, WebP, SVG up to 2MB", "YYYY –"]);
    const hardcoded = new Set<string>();
    for (const file of files(sourceRoot).filter(file => file.endsWith(".tsx"))) {
      const tree = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      const visit = (node: ts.Node) => {
        if (ts.isJsxText(node)) {
          const text = node.text.replace(/\s+/g, " ").trim();
          if (/[A-Za-z]{3}/.test(text) && !technicalText.has(text) && !/^(?:&[a-z]+;\s*)+$/.test(text)) hardcoded.add(`${file.replace(sourceRoot, "")} → ${text}`);
        }
        ts.forEachChild(node, visit);
      };
      visit(tree);
    }
    expect([...hardcoded]).toEqual([]);
  });
  it("normalizes regional language tags and rejects unsupported persisted preferences", () => {
    expect(resolveLanguage("de-DE")).toBe("de");
    expect(resolveLanguage("ar_SA")).toBe("ar");
    expect(resolveLanguage(" zh-CN ")).toBe("zh");
    expect(resolveLanguage("unsupported")).toBe("en");
    expect(resolveLanguage(null)).toBe("en");
  });
});
