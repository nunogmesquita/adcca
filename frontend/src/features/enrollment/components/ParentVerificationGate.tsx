import { useEffect, useState } from "react";
import {
	type AthleteSearchResult,
	confirmVerificationCode,
	fetchMyAthletes,
	requestVerificationCode,
} from "@/api/client";
import {
	clearParentVerificationToken,
	getParentVerificationToken,
	setParentVerificationToken,
} from "@/api/parentVerification";
import { FormField } from "@/components/form";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";

type Step = "email" | "code";

interface ParentVerificationGateProps {
	/** Called once the parent is verified, with the token and their owned athletes. */
	onVerified: (token: string, athletes: AthleteSearchResult[]) => void;
	/**
	 * The email to verify, when the caller already has it (a sign-up form's parent email). It is
	 * shown read-only, since the server only accepts the form's own email.
	 */
	fixedEmail?: string;
	/** Fetch the athletes the email owns (default). Sign-ups have none to pick, so they skip it. */
	loadAthletes?: boolean;
}

/**
 * Reusable email-OTP gate for parent self-service. The parent enters their email, receives a code,
 * and confirms it. On success the verification token is stored (session) and the caller receives
 * the token plus the list of athletes that email owns. Errors show the server's message, including
 * the lock after too many wrong codes. A parent who comes back with a valid token skips the code.
 */
export function ParentVerificationGate({
	onVerified,
	fixedEmail,
	loadAthletes = true,
}: Readonly<ParentVerificationGateProps>) {
	const [step, setStep] = useState<Step>("email");
	const [typedEmail, setEmail] = useState("");
	const email = fixedEmail ?? typedEmail;
	const [code, setCode] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [storedToken] = useState(() =>
		loadAthletes && fixedEmail === undefined ? getParentVerificationToken() : undefined,
	);
	const [resuming, setResuming] = useState(storedToken !== undefined);

	// biome-ignore lint/correctness/useExhaustiveDependencies: resumes once, on arrival
	useEffect(() => {
		if (!storedToken) return;
		let current = true;
		fetchMyAthletes(storedToken).then(
			(athletes) => current && onVerified(storedToken, athletes),
			() => {
				if (!current) return;
				clearParentVerificationToken();
				setResuming(false);
			},
		);
		return () => {
			current = false;
		};
	}, []);

	async function handleRequest() {
		if (!email.trim()) return;
		setBusy(true);
		setError(null);
		try {
			await requestVerificationCode(email.trim());
			setStep("code");
		} catch (e) {
			// Unknown emails still succeed (no enumeration); only rate limits and network errors land here.
			setError(errorMessage(e, t("common.loadError")));
		} finally {
			setBusy(false);
		}
	}

	async function handleConfirm() {
		if (!code.trim()) return;
		setBusy(true);
		setError(null);
		try {
			const { token, expiresInMinutes } = await confirmVerificationCode(email.trim(), code.trim());
			setParentVerificationToken(token, expiresInMinutes);
			const athletes = loadAthletes ? await fetchMyAthletes(token) : [];
			onVerified(token, athletes);
		} catch (e) {
			setError(errorMessage(e, t("enrollment.verification.invalidCode")));
		} finally {
			setBusy(false);
		}
	}

	if (resuming) return <p className="text-sm text-text-light">{t("common.loading")}</p>;

	return (
		<div className="flex flex-col gap-4">
			{error && (
				<p
					role="alert"
					className="text-body-sm border-l-4 border-status-danger-text bg-status-danger-bg p-3 text-status-danger-text"
				>
					{error}
				</p>
			)}

			{step === "email" ? (
				<form
					className="flex flex-col gap-4"
					onSubmit={(e) => {
						e.preventDefault();
						if (email.trim()) handleRequest();
					}}
				>
					<FormField
						label={t("enrollment.verification.emailLabel")}
						hint={t(
							fixedEmail
								? "enrollment.verification.fixedEmailHint"
								: "enrollment.verification.emailHint",
						)}
					>
						{(control) => (
							<input
								{...control}
								type="email"
								inputMode="email"
								autoComplete="email"
								value={email}
								readOnly={fixedEmail !== undefined}
								onChange={(e) => setEmail(e.target.value)}
								className="form-input"
							/>
						)}
					</FormField>
					<Button
						type="submit"
						size="lg"
						loading={busy}
						disabled={!email.trim()}
						className="sm:self-start"
					>
						{t("enrollment.verification.sendCode")}
					</Button>
				</form>
			) : (
				<form
					className="flex flex-col gap-4"
					onSubmit={(e) => {
						e.preventDefault();
						if (code.trim()) handleConfirm();
					}}
				>
					<FormField
						label={t("enrollment.verification.codeLabel")}
						hint={t("enrollment.verification.codeHint", { email })}
					>
						{(control) => (
							<input
								{...control}
								type="text"
								inputMode="numeric"
								autoComplete="one-time-code"
								value={code}
								maxLength={6}
								onChange={(e) => setCode(e.target.value)}
								className="form-input text-lg tracking-[0.4em] tabular-nums"
							/>
						)}
					</FormField>
					<div className="flex flex-col gap-3 sm:flex-row">
						<Button type="submit" size="lg" loading={busy} disabled={!code.trim()}>
							{t("enrollment.verification.confirm")}
						</Button>
						{fixedEmail ? (
							<Button variant="ghost" onClick={handleRequest} disabled={busy}>
								{t("enrollment.verification.resendCode")}
							</Button>
						) : (
							<Button variant="ghost" onClick={() => setStep("email")} disabled={busy}>
								{t("enrollment.verification.changeEmail")}
							</Button>
						)}
					</div>
				</form>
			)}
		</div>
	);
}
