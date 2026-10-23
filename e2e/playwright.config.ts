import { defineConfig, devices } from "@playwright/test";

const isCI = Boolean(process.env.CI);
// Overridable to run against a second stack beside a running dev one (its backend must allow
// this origin through CORS).
const frontendPort = process.env.E2E_FRONTEND_PORT ?? "5173";
const apiUrl = process.env.E2E_API_URL ?? "http://localhost:8080";

/**
 * Full-stack smoke suite. Expects the backend stack to be running already
 * (`docker compose -f backend/docker-compose.yml --profile full up -d --wait`, or `make e2e-up`);
 * Playwright only starts the frontend.
 *
 * The frontend is served on :5173 because the backend's `local` profile only allows that origin
 * through CORS.
 */
export default defineConfig({
	testDir: "./tests",
	fullyParallel: true,
	forbidOnly: isCI,
	retries: isCI ? 1 : 0,
	reporter: isCI
		? [["github"], ["html", { open: "never" }]]
		: [["list"], ["html", { open: "never" }]],
	use: {
		baseURL: `http://localhost:${frontendPort}`,
		locale: "pt-PT",
		timezoneId: "Europe/Lisbon",
		trace: "on-first-retry",
		screenshot: "only-on-failure",
	},
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
	webServer: {
		// Serves the production build, so the suite also catches bundling regressions the dev server hides.
		command: `npm run build && npx vite preview --port ${frontendPort} --strictPort`,
		cwd: "../frontend",
		// The build reads .env.production (placeholder API host); process env takes precedence over it.
		env: { VITE_API_URL: apiUrl },
		url: `http://localhost:${frontendPort}`,
		reuseExistingServer: !isCI,
		timeout: 180_000,
	},
});
