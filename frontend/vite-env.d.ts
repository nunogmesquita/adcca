/// <reference types="vite/client" />

interface ImportMetaEnv {
	readonly VITE_API_URL?: string;
	readonly VITE_COGNITO_USER_POOL_ID?: string;
	readonly VITE_COGNITO_CLIENT_ID?: string;
	readonly VITE_COGNITO_REGION?: string;
	/**
	 * Local-dev only: set to "true" to bypass all auth/role checks in ProtectedRoute.
	 * Defaults to off. Never enable in a deployed build.
	 */
	readonly VITE_SKIP_AUTH?: string;
	/** Set by Vitest during test runs. */
	readonly VITEST?: boolean;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}
