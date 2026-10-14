import { defineConfig, devices } from "@playwright/test";

const isCI = Boolean(process.env.CI);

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
		baseURL: "http://localhost:5173",
		locale: "pt-PT",
		timezoneId: "Europe/Lisbon",
		trace: "on-first-retry",
		screenshot: "only-on-failure",
	},
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
	webServer: {
		// Serves the production build, so the suite also catches bundling regressions the dev server hides.
		command: "npm run build && npx vite preview --port 5173 --strictPort",
		cwd: "../frontend",
		// The build reads .env.production (placeholder API host); process env takes precedence over it.
		env: { VITE_API_URL: "http://localhost:8080" },
		url: "http://localhost:5173",
		reuseExistingServer: !isCI,
		timeout: 180_000,
	},
});
