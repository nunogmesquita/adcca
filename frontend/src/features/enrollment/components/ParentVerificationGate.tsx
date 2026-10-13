import { useState } from "react";
import {
	type AthleteSearchResult,
	confirmVerificationCode,
	fetchMyAthletes,
	requestVerificationCode,
} from "@/api/client";
import { setParentVerificationToken } from "@/api/parentVerification";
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
		<div className="space-y-4">
			{error && <p className="text-sm text-primary">{error}</p>}

			{step === "email" ? (
				<div className="space-y-3">
					<label className="block text-sm font-medium text-on-surface" htmlFor="verify-email">
						{t("enrollment.verification.emailLabel")}
					</label>
					<input
						id="verify-email"
						type="email"
						value={email}
						onChange={(e) => setEmail(e.target.value)}
						placeholder={t("enrollment.verification.emailPlaceholder")}
						className="form-input"
					/>
					<p className="text-xs text-text-light">{t("enrollment.verification.emailHint")}</p>
					<Button onClick={handleRequest} loading={busy} disabled={!email.trim()}>
						{t("enrollment.verification.sendCode")}
					</Button>
				</div>
			) : (
				<div className="space-y-3">
					<label className="block text-sm font-medium text-on-surface" htmlFor="verify-code">
						{t("enrollment.verification.codeLabel")}
					</label>
					<input
						id="verify-code"
						type="text"
						inputMode="numeric"
						autoComplete="one-time-code"
						value={code}
						maxLength={6}
						onChange={(e) => setCode(e.target.value)}
						placeholder={t("enrollment.verification.codePlaceholder")}
						className="form-input tracking-widest"
					/>
					<p className="text-xs text-text-light">
						{t("enrollment.verification.codeHint", { email })}
					</p>
					<div className="flex gap-2">
						<Button onClick={handleConfirm} loading={busy} disabled={!code.trim()}>
							{t("enrollment.verification.confirm")}
						</Button>
						<Button variant="ghost" onClick={() => setStep("email")} disabled={busy}>
							{t("common.back")}
						</Button>
					</div>
				</div>
			)}
		</div>
	);
}
