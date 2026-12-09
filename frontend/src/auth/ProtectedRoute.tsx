import type React from "react";
import { Navigate, useLocation } from "react-router";
import { PageLoading } from "@/components/ui/PageLoading";
import { useAuth } from "./AuthContext";
import { loginUrl } from "./logoutReason";

interface ProtectedRouteProps {
	children: React.ReactNode;
	requiredRole?: "ADMIN" | "COACH";
}

export function ProtectedRoute({ children, requiredRole }: Readonly<ProtectedRouteProps>) {
	const { user, loading, signedOut } = useAuth();
	const location = useLocation();

	// Explicit local-dev bypass. Must be opted into via VITE_SKIP_AUTH=true and is
	// never enabled by default, so it cannot leak into a deployed build. Never set
	// this in any deployed artifact.
	if (import.meta.env.DEV && import.meta.env.VITE_SKIP_AUTH === "true" && !import.meta.env.VITEST) {
		return <>{children}</>;
	}

	if (loading) return <PageLoading />;

	if (!user) {
		// After a sign-out the page belongs to whoever left: the next person starts on their own panel.
		if (signedOut) return <Navigate to="/login" replace />;
		// A link from an email to a panel page lands there after signing in.
		return <Navigate to={loginUrl(undefined, location.pathname + location.search)} replace />;
	}

	if (requiredRole === "ADMIN" && !user.isAdmin) {
		// A coach who opens the admin panel belongs in their own.
		return <Navigate to={user.isCoach ? "/treinador" : "/"} replace />;
	}

	if (requiredRole === "COACH" && !user.isCoach && !user.isAdmin) {
		return <Navigate to="/" replace />;
	}

	return <>{children}</>;
}
