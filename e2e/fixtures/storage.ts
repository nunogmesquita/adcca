import type { Page } from "@playwright/test";

/** floci's published address; overridable to run against a second stack beside a dev one. */
const S3_URL = process.env.E2E_S3_URL ?? "http://localhost:4566";

/**
 * Presigned S3 URLs name the bucket's Docker-internal host (`<bucket>.floci:4566`), which the
 * browser cannot resolve. Rewrites them to the published port in path style; floci does not check
 * the signature's host.
 */
export async function routeS3ToLocalhost(page: Page): Promise<void> {
	await page.route(/^http:\/\/[^/]+\.floci:4566\//, async (route) => {
		const original = new URL(route.request().url());
		const bucket = original.hostname.split(".")[0];
		const response = await route.fetch({
			url: `${S3_URL}/${bucket}${original.pathname}${original.search}`,
		});
		await route.fulfill({
			response,
			headers: { ...response.headers(), "access-control-allow-origin": "*" },
		});
	});
}
