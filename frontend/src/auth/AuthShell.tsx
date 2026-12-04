import { Suspense } from "react";
import { Outlet } from "react-router";
import { PageLoading } from "@/components/ui/PageLoading";
import { AuthProvider } from "./AuthContext";
import { IdleSessionGuard } from "./IdleSessionGuard";
import { TokenProviderInit } from "./TokenProviderInit";

/**
 * The Cognito sign-in around the pages that need it: the sign-in pages and the admin and coach
 * panels. Loaded on its own, so the public site never downloads the Cognito library.
 */
export function AuthShell() {
	return (
		<AuthProvider>
			<TokenProviderInit />
			<IdleSessionGuard />
			<Suspense fallback={<PageLoading />}>
				<Outlet />
			</Suspense>
		</AuthProvider>
	);
}
