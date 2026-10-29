import type React from "react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { Alert, Button } from "@/components/ui";
import { t } from "@/i18n";
import { useAuth } from "../../auth/AuthContext";
import { PASSWORD_MIN_LENGTH } from "../../auth/config";

export function ChangePasswordPage() {
	const { completeNewPassword, newPasswordChallenge } = useAuth();
	const navigate = useNavigate();
	// The pool requires a given and a family name; ask only for the ones Cognito says are missing.
	const required = newPasswordChallenge?.requiredAttributes ?? [];
	const needsGivenName = required.includes("given_name");
	const needsFamilyName = required.includes("family_name");
	const [givenName, setGivenName] = useState(newPasswordChallenge?.known.given_name ?? "");
	const [familyName, setFamilyName] = useState(newPasswordChallenge?.known.family_name ?? "");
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

		if ((needsGivenName && !givenName.trim()) || (needsFamilyName && !familyName.trim())) {
			setError(t("auth.changePassword.errorNames"));
			return;
		}

		const attributes: Record<string, string> = {};
		if (needsGivenName) attributes.given_name = givenName.trim();
		if (needsFamilyName) attributes.family_name = familyName.trim();

		setLoading(true);
		try {
			await completeNewPassword(password, attributes);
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
					<p className="mt-1 text-justify text-xs text-text-muted">
						{t("auth.changePassword.subtitle")}
					</p>
				</div>

				<form onSubmit={handleSubmit} className="space-y-4">
					{needsGivenName && (
						<div>
							<label className="text-label mb-1 block text-on-surface-variant" htmlFor="given-name">
								{t("auth.changePassword.givenNameLabel")}
							</label>
							<input
								id="given-name"
								type="text"
								value={givenName}
								onChange={(e) => setGivenName(e.target.value)}
								autoComplete="given-name"
								required
								maxLength={100}
								className="form-input"
							/>
						</div>
					)}
					{needsFamilyName && (
						<div>
							<label
								className="text-label mb-1 block text-on-surface-variant"
								htmlFor="family-name"
							>
								{t("auth.changePassword.familyNameLabel")}
							</label>
							<input
								id="family-name"
								type="text"
								value={familyName}
								onChange={(e) => setFamilyName(e.target.value)}
								autoComplete="family-name"
								required
								maxLength={100}
								className="form-input"
							/>
						</div>
					)}
					<div>
						<label className="text-label mb-1 block text-on-surface-variant" htmlFor="new-password">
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
							className="text-label mb-1 block text-on-surface-variant"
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

					{error && <Alert>{error}</Alert>}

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
