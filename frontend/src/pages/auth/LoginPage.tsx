import type React from "react";
import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { useAuth } from "../../auth/AuthContext";

export function LoginPage() {
	const { user, login } = useAuth();
	const navigate = useNavigate();
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);

	if (user) {
		return <Navigate to={user.isAdmin ? "/admin" : "/"} replace />;
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setError(null);
		setLoading(true);

		const result = await login(email, password);

		if (result.status === "SUCCESS") {
			navigate("/admin");
		} else if (result.status === "NEW_PASSWORD_REQUIRED") {
			navigate("/alterar-password");
		} else {
			setError(result.message);
		}

		setLoading(false);
	}

	return (
		<div className="flex min-h-screen items-center justify-center bg-bg-light">
			<div className="w-full max-w-sm rounded-xl border border-border bg-white p-8 shadow-sm">
				<div className="mb-6 text-center">
					<img src="/images/logo-adcca.png" alt="ADCCA" className="mx-auto h-16 w-auto" />
					<h1 className="mt-4 font-heading text-xl font-semibold text-gray-800">
						{t("auth.login.title")}
					</h1>
					<p className="mt-1 text-xs text-text-light">{t("auth.login.subtitle")}</p>
				</div>

				<form onSubmit={handleSubmit} className="space-y-4">
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="email">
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
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="password">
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

					{error && (
						<div className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-700">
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
	);
}
