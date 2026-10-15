import { useState } from "react";
import {
	type AthleteSearchResult,
	confirmVerificationCode,
	fetchMyAthletes,
	requestVerificationCode,
} from "@/api/client";
import { setParentVerificationToken } from "@/api/parentVerification";
import { FormField } from "@/components/form";
import { Button } from "@/components/ui";
import { t } from "@/i18n";

type Step = "email" | "code";

interface ParentVerificationGateProps {
	/** Called once the parent is verified, with the token and their owned athletes. */
	onVerified: (token: string, athletes: AthleteSearchResult[]) => void;
}

/**
 * Reusable email-OTP gate for parent self-service. The parent enters their email, receives a code,
 * and confirms it. On success the verification token is stored (session) and the caller receives
 * the token plus the list of athletes that email owns.
 */
export function ParentVerificationGate({ onVerified }: Readonly<ParentVerificationGateProps>) {
	const [step, setStep] = useState<Step>("email");
	const [email, setEmail] = useState("");
	const [code, setCode] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function handleRequest() {
		if (!email.trim()) return;
		setBusy(true);
		setError(null);
		try {
			await requestVerificationCode(email.trim());
			setStep("code");
		} catch (e) {
			// Unknown emails still succeed (no enumeration); only rate limits and network errors land here.
			setError(e instanceof Error ? e.message : t("common.loadError"));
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
			const athletes = await fetchMyAthletes(token);
			onVerified(token, athletes);
		} catch (e) {
			setError(e instanceof Error ? e.message : t("enrollment.verification.invalidCode"));
		} finally {
			setBusy(false);
		}
	}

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
						hint={t("enrollment.verification.emailHint")}
					>
						{(control) => (
							<input
								{...control}
								type="email"
								inputMode="email"
								autoComplete="email"
								value={email}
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
						<Button variant="ghost" onClick={() => setStep("email")} disabled={busy}>
							{t("enrollment.verification.changeEmail")}
						</Button>
					</div>
				</form>
			)}
		</div>
	);
}
