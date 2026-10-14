import { cognitoConfig } from "./config";

/**
 * Revokes a refresh token in Cognito (RevokeToken), so a copy of it stops working after sign-out.
 *
 * Called directly rather than through CognitoUser.signOut(callback): that one re-reads the session
 * first (a network refresh when the ID token is stale) and skips clearing local storage when that
 * fails, so a sign-out offline or after the refresh token expired would leave the user signed in.
 * Best effort: failures are swallowed, the local session is already gone.
 */
export async function revokeRefreshToken(refreshToken: string): Promise<void> {
	try {
		await fetch(`https://cognito-idp.${cognitoConfig.region}.amazonaws.com/`, {
			method: "POST",
			headers: {
				"Content-Type": "application/x-amz-json-1.1",
				"X-Amz-Target": "AWSCognitoIdentityProviderService.RevokeToken",
			},
			body: JSON.stringify({ Token: refreshToken, ClientId: cognitoConfig.clientId }),
		});
	} catch {
		// Offline or Cognito unreachable: the token still dies at its 12h expiry.
	}
}
