import { useEffect } from "react";
import { setTokenProvider } from "../api/admin";
import { useAuth } from "./AuthContext";

/**
 * Connects the AuthContext's getToken to the admin API client.
 * Rendered once at app root — no UI output.
 */
export function TokenProviderInit() {
	const { getToken } = useAuth();

	useEffect(() => {
		setTokenProvider(getToken);
	}, [getToken]);

	return null;
}
