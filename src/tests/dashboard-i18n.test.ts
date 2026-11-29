import { describe, expect, test } from "bun:test";
import { createTranslator, type AbstractIntlMessages } from "next-intl";
import type { ReactNode } from "react";
import {
  parse,
  isStructurallySame,
  TYPE,
  type MessageFormatElement,
} from "@formatjs/icu-messageformat-parser";
import {
  dashboardLocales,
  isDashboardLocale,
  resolveDashboardLocale,
} from "@/i18n/config";

function leaves(
  object: Record<string, unknown>,
  prefix = "",
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(object).flatMap(([key, value]) => {
      const path = prefix ? `${prefix}.${key}` : key;
      if (typeof value === "string") return [[path, value]];
      if (!value || typeof value !== "object" || Array.isArray(value))
        throw new Error(`Invalid message: ${path}`);
      return Object.entries(leaves(value as Record<string, unknown>, path));
    }),
  );
}

describe("dashboard language preference", () => {
  test("accepts only supported locales and defaults invalid browser preferences to English", () => {
    expect(resolveDashboardLocale("fr")).toBe("fr");
    expect(resolveDashboardLocale("en")).toBe("en");
    for (const value of [
      undefined,
      null,
      "",
      "FR",
      "fr-FR",
      "../fr",
      "__proto__",
      "x-unsupported",
      1,
    ]) {
      expect(isDashboardLocale(value)).toBe(false);
      expect(resolveDashboardLocale(value)).toBe("en");
    }
  });

  test("every dashboard message exists and renders with matching placeholders in all supported languages", async () => {
    const catalogs = await Promise.all(
      dashboardLocales.map(async (locale) => ({
        locale,
        messages: (await Bun.file(
          new URL(`../i18n/messages/${locale}.json`, import.meta.url),
        ).json()) as AbstractIntlMessages,
      })),
    );
    const en = leaves(catalogs.find(({ locale }) => locale === "en")!.messages);

    for (const { messages } of catalogs) {
      const fr = leaves(messages);
      expect(Object.keys(fr).sort()).toEqual(Object.keys(en).sort());
      for (const key of Object.keys(en)) {
        expect(fr[key].trim().length).toBeGreaterThan(0);
        const comparison = isStructurallySame(parse(en[key]), parse(fr[key]));
        expect(
          comparison.success,
          `${key}: ${comparison.error?.message ?? ""}`,
        ).toBe(true);
      }
    }
    for (const { locale, messages } of catalogs) {
      const flat = leaves(messages);
      for (const message of Object.values(flat)) {
        const translate = createTranslator({
          locale,
          messages: { message },
          onError: (error) => {
            throw error;
          },
        });
        const values: Record<
          string,
          string | number | Date | ((chunks: ReactNode) => ReactNode)
        > = {};
        const visit = (nodes: MessageFormatElement[]) => {
          for (const node of nodes) {
            if (node.type === TYPE.literal || node.type === TYPE.pound)
              continue;
            if (node.type === TYPE.tag) {
              values[node.value] = (chunks: ReactNode) => chunks;
              visit(node.children);
            } else if (node.type === TYPE.plural || node.type === TYPE.select) {
              values[node.value] = node.type === TYPE.plural ? 2 : "other";
              for (const option of Object.values(node.options))
                visit(option.value);
            } else
              values[node.value] =
                node.type === TYPE.number
                  ? 2
                  : node.type === TYPE.date || node.type === TYPE.time
                    ? new Date(0)
                    : "Example";
          }
        };
        visit(parse(message));
        expect(
          String(translate.rich("message", values)).trim().length,
        ).toBeGreaterThan(0);
      }
    }
  });

  test("rejects an invalid locale before writing any cookie", () => {
    const script = `
      import {mock} from 'bun:test';
      let cookieReads=0;
      mock.module('next/headers', () => ({cookies: async () => {cookieReads++; throw new Error('Cookie write must not be reached');}}));
      const {setDashboardLocale}=await import('./src/i18n/actions.ts');
      const result=await setDashboardLocale('../fr');
      if(result.ok || cookieReads!==0) process.exit(1);
    `;
    const result = Bun.spawnSync(
      [process.execPath, "--no-env-file", "-e", script],
      { cwd: process.cwd(), env: { PATH: process.env.PATH } },
    );
    expect(result.exitCode).toBe(0);
  });
});
