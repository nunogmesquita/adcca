import type React from "react";
import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { PASSWORD_MIN_LENGTH } from "@/auth/config.ts";
import { Alert, Button, Crest } from "@/components/ui";
import { t } from "@/i18n";
import { type PasswordResetConfirmResult, useAuth } from "../../auth/AuthContext";
import { PASSWORD_RESET_PARAM, PASSWORD_RESET_VALUE } from "./LoginPage";

type Step = "email" | "code";

/** Seconds before another code can be asked for, as for the parents' sign-in code. */
const RESEND_COOLDOWN_S = 60;

const CONFIRM_ERRORS = {
	CODE_INVALID: "auth.forgotPassword.errorCodeInvalid",
	CODE_EXPIRED: "auth.forgotPassword.errorCodeExpired",
	RATE_LIMITED: "auth.forgotPassword.errorRateLimited",
	WEAK_PASSWORD: "auth.forgotPassword.errorWeakPassword",
	ERROR: "auth.forgotPassword.errorGeneric",
} as const satisfies Record<Exclude<PasswordResetConfirmResult["status"], "SUCCESS">, string>;

/**
 * Staff (admin and coach) password recovery: Cognito emails a code, the person types it here with
 * the new password. The notice after asking for a code reads the same for any address.
 */
export function ForgotPasswordPage() {
	const { user, requestPasswordReset, confirmPasswordReset } = useAuth();
	const navigate = useNavigate();
	const location = useLocation();
	const [step, setStep] = useState<Step>("email");
	const [email, setEmail] = useState(
		(location.state as { email?: string } | null)?.email?.trim() ?? "",
	);
	const [sent, setSent] = useState(false);
	const [code, setCode] = useState("");
	const [password, setPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);
	const [cooldown, setCooldown] = useState(0);

	useEffect(() => {
		if (cooldown <= 0) return;
		const id = setTimeout(() => setCooldown((s) => s - 1), 1000);
		return () => clearTimeout(id);
	}, [cooldown]);

	if (user) {
		if (user.isAdmin) return <Navigate to="/admin" replace />;
		if (user.isCoach) return <Navigate to="/treinador" replace />;
		return <Navigate to="/" replace />;
	}

	/** Asks for a code; true when the page may move on to the code step. */
	async function sendCode(): Promise<boolean> {
		setError(null);
		setLoading(true);
		const result = await requestPasswordReset(email);
		setLoading(false);
		if (result.status === "SENT") {
			setSent(true);
			setCooldown(RESEND_COOLDOWN_S);
			return true;
		}
		setError(
			t(
				result.status === "RATE_LIMITED"
					? "auth.forgotPassword.errorRateLimited"
					: "auth.forgotPassword.errorGeneric",
			),
		);
		return false;
	}

	async function handleRequest(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		if (await sendCode()) setStep("code");
	}

	async function handleConfirm(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setError(null);

		if (password !== confirmPassword) {
			setError(t("auth.forgotPassword.errorMismatch"));
			return;
		}
		if (password.length < PASSWORD_MIN_LENGTH) {
			setError(t("auth.forgotPassword.errorMinLength"));
			return;
		}

		setLoading(true);
		const result = await confirmPasswordReset(email, code, password);
		setLoading(false);
		if (result.status === "SUCCESS") {
			navigate(`/login?${PASSWORD_RESET_PARAM}=${PASSWORD_RESET_VALUE}`, { replace: true });
			return;
		}
		setError(t(CONFIRM_ERRORS[result.status]));
	}

	return (
		<div className="flex min-h-screen items-center justify-center bg-surface-dim px-4">
			<div className="w-full max-w-md">
				<Link
					to="/login"
					className="mb-4 inline-flex items-center text-xs font-medium text-text-muted transition hover:text-primary"
				>
					{t("auth.forgotPassword.backToLogin")}
				</Link>
				<div className="border border-outline bg-surface p-8">
					<div className="mb-6 text-center">
						<Crest className="mx-auto h-16 w-auto" size={64} />
						<h1 className="text-headline-lg mt-4 text-on-surface">
							{t("auth.forgotPassword.title")}
						</h1>
						<p className="mt-1 text-xs text-text-muted">{t("auth.forgotPassword.subtitle")}</p>
					</div>

					{step === "email" ? (
						<form onSubmit={handleRequest} className="space-y-4">
							<div>
								<label className="text-label mb-1 block text-on-surface-variant" htmlFor="email">
									{t("auth.forgotPassword.emailLabel")}
								</label>
								<input
									id="email"
									type="email"
									value={email}
									onChange={(e) => setEmail(e.target.value)}
									placeholder={t("auth.login.emailPlaceholder")}
									autoComplete="email"
									required
									className="form-input"
								/>
							</div>

							{error && <Alert>{error}</Alert>}

							<Button
								type="submit"
								loading={loading}
								loadingText={t("auth.forgotPassword.sending")}
								className="w-full"
							>
								{t("auth.forgotPassword.sendCode")}
							</Button>
							<div className="text-center">
								<button
									type="button"
									onClick={() => setStep("code")}
									className="text-xs font-medium text-primary hover:underline"
								>
									{t("auth.forgotPassword.haveCode")}
								</button>
							</div>
						</form>
					) : (
						<form onSubmit={handleConfirm} className="space-y-4">
							{sent && <Alert tone="info">{t("auth.forgotPassword.sentNotice")}</Alert>}
							<div>
								<label className="text-label mb-1 block text-on-surface-variant" htmlFor="email">
									{t("auth.forgotPassword.emailLabel")}
								</label>
								<input
									id="email"
									type="email"
									value={email}
									onChange={(e) => setEmail(e.target.value)}
									placeholder={t("auth.login.emailPlaceholder")}
									autoComplete="email"
									required
									className="form-input"
								/>
							</div>
							<div>
								<label className="text-label mb-1 block text-on-surface-variant" htmlFor="code">
									{t("auth.forgotPassword.codeLabel")}
								</label>
								<input
									id="code"
									type="text"
									inputMode="numeric"
									autoComplete="one-time-code"
									value={code}
									onChange={(e) => setCode(e.target.value)}
									maxLength={6}
									required
									className="form-input text-lg tracking-[0.4em] tabular-nums"
								/>
							</div>
							<div>
								<label
									className="text-label mb-1 block text-on-surface-variant"
									htmlFor="new-password"
								>
									{t("auth.forgotPassword.newPasswordLabel")}
								</label>
								<input
									id="new-password"
									type="password"
									value={password}
									onChange={(e) => setPassword(e.target.value)}
									placeholder="••••••••"
									autoComplete="new-password"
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
									{t("auth.forgotPassword.confirmPasswordLabel")}
								</label>
								<input
									id="confirm-password"
									type="password"
									value={confirmPassword}
									onChange={(e) => setConfirmPassword(e.target.value)}
									placeholder="••••••••"
									autoComplete="new-password"
									required
									minLength={PASSWORD_MIN_LENGTH}
									className="form-input"
								/>
							</div>

							{error && <Alert>{error}</Alert>}

							<Button
								type="submit"
								loading={loading}
								loadingText={t("auth.forgotPassword.submitting")}
								className="w-full"
							>
								{t("auth.forgotPassword.submitBtn")}
							</Button>
							<div className="flex items-center justify-between">
								<Button
									variant="ghost"
									onClick={() => void sendCode()}
									disabled={loading || cooldown > 0 || !email.trim()}
								>
									{cooldown > 0
										? t("auth.forgotPassword.resendIn", { seconds: cooldown })
										: t("auth.forgotPassword.resend")}
								</Button>
								<Button variant="ghost" onClick={() => setStep("email")} disabled={loading}>
									{t("auth.forgotPassword.changeEmail")}
								</Button>
							</div>
						</form>
					)}
				</div>
			</div>
		</div>
	);
}
