import type React from "react";
import { Navigate } from "react-router";
import { t } from "@/i18n";
import { useAuth } from "./AuthContext";

interface ProtectedRouteProps {
	children: React.ReactNode;
	requiredRole?: "ADMIN" | "COACH";
}

export function ProtectedRoute({ children, requiredRole }: Readonly<ProtectedRouteProps>) {
	const { user, loading } = useAuth();

	// Explicit local-dev bypass. Must be opted into via VITE_SKIP_AUTH=true and is
	// never enabled by default, so it cannot leak into a deployed build. Never set
	// this in any deployed artifact.
	if (import.meta.env.VITE_SKIP_AUTH === "true" && !import.meta.env.VITEST) {
		return <>{children}</>;
	}

	if (loading) {
		return (
			<div className="flex min-h-screen items-center justify-center">
				<div className="text-sm text-text-light">{t("common.loading")}</div>
			</div>
		);
	}

	if (!user) {
		return <Navigate to="/login" replace />;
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
