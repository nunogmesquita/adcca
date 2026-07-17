import { useEffect } from "react";
import { setTokenProvider } from "../api/admin";
import { setTeamsTokenProvider } from "../api/teams";
import { useAuth } from "./AuthContext";

/**
 * Connects the AuthContext's getToken to the admin API client.
 * Rendered once at app root — no UI output.
 */
export function TokenProviderInit() {
	const { getToken } = useAuth();

	useEffect(() => {
		setTokenProvider(getToken);
		setTeamsTokenProvider(getToken);
	}, [getToken]);

	return null;
}
