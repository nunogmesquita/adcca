import type React from "react";
import { Navigate } from "react-router";
import { t } from "@/i18n";
import { useAuth } from "./AuthContext";

interface ProtectedRouteProps {
	children: React.ReactNode;
	requiredRole?: "ADMIN" | "PARENT" | "COACH";
}

export function ProtectedRoute({ children, requiredRole }: Readonly<ProtectedRouteProps>) {
	const { user, loading } = useAuth();

	// Skip auth in development mode (not in test)
	if (import.meta.env.DEV && !import.meta.env.VITEST) {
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
		return <Navigate to="/" replace />;
	}

	if (requiredRole === "COACH" && !user.isCoach && !user.isAdmin) {
		return <Navigate to="/" replace />;
	}

	return <>{children}</>;
}
