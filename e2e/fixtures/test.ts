import { test as base, expect } from "@playwright/test";

export * from "@playwright/test";

/**
 * Playwright's test, which also fails when a page asks for something the site's
 * Content-Security-Policy refuses: `vite preview` sends the rules production has
 * (infrastructure/lib/content-security-policy.ts).
 */
export const test = base.extend<{ contentPolicy: undefined }>({
	contentPolicy: [
		async ({ context }, use) => {
			const refused: string[] = [];
			context.on("console", (message) => {
				if (message.text().includes("Content Security Policy")) refused.push(message.text());
			});
			await use(undefined);
			expect(refused, "refused by the site's Content-Security-Policy").toEqual([]);
		},
		{ auto: true },
	],
});
