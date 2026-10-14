import type React from "react";
import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { useAuth } from "../../auth/AuthContext";
import { LOGOUT_REASON_PARAM, parseLogoutReason } from "../../auth/logoutReason";

export function LoginPage() {
	const { user, login } = useAuth();
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const logoutReason = parseLogoutReason(searchParams.get(LOGOUT_REASON_PARAM));
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);

	if (user) {
		if (user.isAdmin) return <Navigate to="/admin" replace />;
		if (user.isCoach) return <Navigate to="/treinador" replace />;
		return <Navigate to="/" replace />;
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setError(null);
		setLoading(true);

		const result = await login(email, password);

		if (result.status === "SUCCESS") {
			// Re-render will trigger the Navigate redirect above based on role
		} else if (result.status === "NEW_PASSWORD_REQUIRED") {
			navigate("/alterar-password");
		} else {
			setError(result.message);
		}

		setLoading(false);
	}

	return (
		<div className="flex min-h-screen items-center justify-center bg-surface-dim px-4">
			<div className="w-full max-w-sm">
				<Link
					to="/"
					className="mb-4 inline-flex items-center text-xs font-medium text-text-muted transition hover:text-primary"
				>
					{t("common.back")}
				</Link>
				<div className="border border-outline bg-surface p-8">
					<div className="mb-6 text-center">
						<img src="/images/logo-adcca.png" alt="ADCCA" className="mx-auto h-16 w-auto" />
						<h1 className="text-headline-lg mt-4 text-on-surface">{t("auth.login.title")}</h1>
						<p className="mt-1 text-xs text-text-muted">{t("auth.login.subtitle")}</p>
					</div>

					<form onSubmit={handleSubmit} className="space-y-4">
						<div>
							<label className="text-label-caps mb-1 block text-on-surface-variant" htmlFor="email">
								{t("auth.login.emailLabel")}
							</label>
							<input
								id="email"
								type="email"
								value={email}
								onChange={(e) => setEmail(e.target.value)}
								placeholder={t("auth.login.emailPlaceholder")}
								required
								className="form-input"
							/>
						</div>
						<div>
							<label
								className="text-label-caps mb-1 block text-on-surface-variant"
								htmlFor="password"
							>
								{t("auth.login.passwordLabel")}
							</label>
							<input
								id="password"
								type="password"
								value={password}
								onChange={(e) => setPassword(e.target.value)}
								placeholder="••••••••"
								required
								className="form-input"
							/>
						</div>

						{logoutReason && !error && (
							<div
								role="status"
								className="border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800"
							>
								{logoutReason === "inatividade"
									? t("auth.login.idleLogout")
									: t("common.sessionExpired")}
							</div>
						)}

						{error && (
							<div className="border border-red-300 bg-red-50 p-3 text-xs text-red-700">
								{error}
							</div>
						)}

						<Button
							type="submit"
							loading={loading}
							loadingText={t("auth.login.submitting")}
							className="w-full"
						>
							{t("auth.login.submitBtn")}
						</Button>
					</form>
				</div>
			</div>
		</div>
	);
}
