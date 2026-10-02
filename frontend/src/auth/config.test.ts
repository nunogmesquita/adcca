import { afterEach, describe, expect, it, vi } from "vitest";

// cognitoConfig reads import.meta.env at module load, so each case resets the
// module registry and re-imports after stubbing the environment.
describe("cognitoConfig", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
		vi.resetModules();
	});

	it("reads values from the environment when provided", async () => {
		vi.stubEnv("VITE_COGNITO_USER_POOL_ID", "eu-west-1_ABC123");
		vi.stubEnv("VITE_COGNITO_CLIENT_ID", "client-abc");
		vi.stubEnv("VITE_COGNITO_REGION", "eu-central-1");
		vi.resetModules();

		const { cognitoConfig } = await import("./config");

		expect(cognitoConfig.userPoolId).toBe("eu-west-1_ABC123");
		expect(cognitoConfig.clientId).toBe("client-abc");
		expect(cognitoConfig.region).toBe("eu-central-1");
	});

	it("falls back to placeholder defaults when env is unset", async () => {
		vi.stubEnv("VITE_COGNITO_USER_POOL_ID", "");
		vi.stubEnv("VITE_COGNITO_CLIENT_ID", "");
		vi.stubEnv("VITE_COGNITO_REGION", "");
		vi.resetModules();

		const { cognitoConfig } = await import("./config");

		expect(cognitoConfig.userPoolId).toBe("eu-west-1_PLACEHOLDER");
		expect(cognitoConfig.clientId).toBe("PLACEHOLDER");
		expect(cognitoConfig.region).toBe("eu-west-1");
	});
});
