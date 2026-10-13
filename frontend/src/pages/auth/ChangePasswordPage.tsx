import type React from "react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { useAuth } from "../../auth/AuthContext";
import { PASSWORD_MIN_LENGTH } from "../../auth/config";

export function ChangePasswordPage() {
	const { completeNewPassword } = useAuth();
	const navigate = useNavigate();
	const [password, setPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setError(null);

		if (password !== confirmPassword) {
			setError(t("auth.changePassword.errorMismatch"));
			return;
		}

		if (password.length < PASSWORD_MIN_LENGTH) {
			setError(t("auth.changePassword.errorMinLength"));
			return;
		}

		setLoading(true);
		try {
			await completeNewPassword(password);
			// The login page redirects a signed-in user to their own panel (admin or coach).
			navigate("/login", { replace: true });
		} catch (err) {
			setError(err instanceof Error ? err.message : t("auth.changePassword.errorChange"));
		}
		setLoading(false);
	}

	return (
		<div className="flex min-h-screen items-center justify-center bg-surface-dim">
			<div className="w-full max-w-sm border border-outline bg-surface p-8">
				<div className="mb-6 text-center">
					<h1 className="text-headline-lg text-on-surface">{t("auth.changePassword.title")}</h1>
					<p className="mt-1 text-xs text-text-muted">{t("auth.changePassword.subtitle")}</p>
				</div>

				<form onSubmit={handleSubmit} className="space-y-4">
					<div>
						<label
							className="text-label-caps mb-1 block text-on-surface-variant"
							htmlFor="new-password"
						>
							{t("auth.changePassword.newPasswordLabel")}
						</label>
						<input
							id="new-password"
							type="password"
							value={password}
							onChange={(e) => setPassword(e.target.value)}
							placeholder="••••••••"
							required
							minLength={PASSWORD_MIN_LENGTH}
							className="form-input"
						/>
					</div>
					<div>
						<label
							className="text-label-caps mb-1 block text-on-surface-variant"
							htmlFor="confirm-password"
						>
							{t("auth.changePassword.confirmPasswordLabel")}
						</label>
						<input
							id="confirm-password"
							type="password"
							value={confirmPassword}
							onChange={(e) => setConfirmPassword(e.target.value)}
							placeholder="••••••••"
							required
							minLength={PASSWORD_MIN_LENGTH}
							className="form-input"
						/>
					</div>

					{error && (
						<div className="border border-red-300 bg-red-50 p-3 text-xs text-red-700">{error}</div>
					)}

					<Button
						type="submit"
						loading={loading}
						loadingText={t("auth.changePassword.submitting")}
						className="w-full"
					>
						{t("auth.changePassword.submitBtn")}
					</Button>
				</form>
			</div>
		</div>
	);
}
