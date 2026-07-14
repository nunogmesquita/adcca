export const cognitoConfig = {
	userPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID || "eu-west-1_PLACEHOLDER",
	clientId: import.meta.env.VITE_COGNITO_CLIENT_ID || "PLACEHOLDER",
	region: import.meta.env.VITE_COGNITO_REGION || "eu-west-1",
};
