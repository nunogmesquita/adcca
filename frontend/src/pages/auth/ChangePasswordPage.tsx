import type React from "react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { PASSWORD_MIN_LENGTH } from "@/auth/config";
import { TextField } from "@/components/form";
import { Alert, Button } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { t } from "@/i18n";
import { useAuth } from "../../auth/AuthContext";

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
	const change = useAction(t("auth.changePassword.errorChange"));

	function problem(): string | null {
		if (password !== confirmPassword) return t("auth.changePassword.errorMismatch");
		if (password.length < PASSWORD_MIN_LENGTH) return t("auth.changePassword.errorMinLength");
		if ((needsGivenName && !givenName.trim()) || (needsFamilyName && !familyName.trim())) {
			return t("auth.changePassword.errorNames");
		}
		return null;
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		const found = problem();
		change.setError(found);
		if (found) return;

		const attributes: Record<string, string> = {};
		if (needsGivenName) attributes.given_name = givenName.trim();
		if (needsFamilyName) attributes.family_name = familyName.trim();
		await change.run(async () => {
			await completeNewPassword(password, attributes);
			// The login page redirects a signed-in user to their own panel (admin or coach).
			navigate("/login", { replace: true });
		});
	}

	return (
		<div className="flex min-h-screen items-center justify-center bg-surface-dim">
			<div className="w-full max-w-sm border border-outline bg-surface p-8">
				<div className="mb-6 text-center">
					<h1 className="text-headline-lg text-on-surface">{t("auth.changePassword.title")}</h1>
					<p className="mt-1 text-start text-xs text-text-muted">
						{t("auth.changePassword.subtitle")}
					</p>
				</div>

				<form onSubmit={handleSubmit} className="space-y-4">
					{needsGivenName && (
						<TextField
							id="given-name"
							label={t("auth.changePassword.givenNameLabel")}
							type="text"
							value={givenName}
							onChange={setGivenName}
							autoComplete="given-name"
							required
							maxLength={100}
						/>
					)}
					{needsFamilyName && (
						<TextField
							id="family-name"
							label={t("auth.changePassword.familyNameLabel")}
							type="text"
							value={familyName}
							onChange={setFamilyName}
							autoComplete="family-name"
							required
							maxLength={100}
						/>
					)}
					<TextField
						id="new-password"
						label={t("auth.changePassword.newPasswordLabel")}
						type="password"
						value={password}
						onChange={setPassword}
						placeholder="••••••••"
						required
						minLength={PASSWORD_MIN_LENGTH}
					/>
					<TextField
						id="confirm-password"
						label={t("auth.changePassword.confirmPasswordLabel")}
						type="password"
						value={confirmPassword}
						onChange={setConfirmPassword}
						placeholder="••••••••"
						required
						minLength={PASSWORD_MIN_LENGTH}
					/>

					{change.error && <Alert>{change.error}</Alert>}

					<Button
						type="submit"
						loading={change.busy}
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
