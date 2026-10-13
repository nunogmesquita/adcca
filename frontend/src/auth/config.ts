export const cognitoConfig = {
	userPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID || "eu-west-1_PLACEHOLDER",
	clientId: import.meta.env.VITE_COGNITO_CLIENT_ID || "PLACEHOLDER",
	region: import.meta.env.VITE_COGNITO_REGION || "eu-west-1",
};

/** Mirrors the user pool's password policy (infrastructure/lib/auth-stack.ts). */
export const PASSWORD_MIN_LENGTH = 12;
