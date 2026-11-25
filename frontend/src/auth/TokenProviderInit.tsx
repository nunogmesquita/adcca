import { useEffect } from "react";
import { setLiveTokenReader, setTokenProvider, setUnauthorizedHandler } from "../api/authFetch";
import { useAuth } from "./AuthContext";

/**
 * Connects the AuthContext to the authenticated API client: the token for each request, and a
 * local sign-out when the API answers 401. Rendered once at app root — no UI output.
 */
export function TokenProviderInit() {
	const { getToken, logout, readLiveToken } = useAuth();

	useEffect(() => {
		setTokenProvider(getToken);
		setUnauthorizedHandler(logout);
		setLiveTokenReader(readLiveToken);
	}, [getToken, logout, readLiveToken]);

	return null;
}
