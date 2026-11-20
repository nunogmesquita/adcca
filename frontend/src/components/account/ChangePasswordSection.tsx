import type React from "react";
import { useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { PASSWORD_MIN_LENGTH } from "@/auth/config";
import { Button } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { t } from "@/i18n";

/** Change the signed-in user's password: current one, new one, confirmed. */
export function ChangePasswordSection() {
	const { changePassword } = useAuth();

	const [currentPassword, setCurrentPassword] = useState("");
	const [newPassword, setNewPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [passwordMsg, setPasswordMsg] = useState<{ ok: boolean; text: string } | null>(null);
	const [passwordLoading, setPasswordLoading] = useState(false);

	async function handlePasswordSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setPasswordMsg(null);
		if (newPassword !== confirmPassword) {
			setPasswordMsg({ ok: false, text: t("admin.settings.profile.passwordMismatch") });
			return;
		}
		if (newPassword.length < PASSWORD_MIN_LENGTH) {
			setPasswordMsg({ ok: false, text: t("admin.settings.profile.passwordMinLength") });
			return;
		}
		setPasswordLoading(true);
		try {
			await changePassword(currentPassword, newPassword);
			setPasswordMsg({ ok: true, text: t("admin.settings.profile.passwordSuccess") });
			setCurrentPassword("");
			setNewPassword("");
			setConfirmPassword("");
		} catch (err) {
			setPasswordMsg({
				ok: false,
				text:
					err instanceof Error
						? err.message
						: t("common.errorGeneric", { action: t("common.errorActions.changePassword") }),
			});
		}
		setPasswordLoading(false);
	}

	return (
		<section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
			<h2 className="mb-4 text-sm font-semibold text-on-surface-variant">
				{t("admin.settings.profile.changePassword")}
			</h2>
			<form onSubmit={handlePasswordSubmit} className="space-y-4">
				<div>
					<label
						className="text-xs font-medium text-text-light mb-1 block"
						htmlFor="current-password"
					>
						{t("admin.settings.profile.currentPassword")}
					</label>
					<input
						id="current-password"
						type="password"
						value={currentPassword}
						onChange={(e) => setCurrentPassword(e.target.value)}
						required
						className="mt-1 w-full rounded border border-border bg-surface px-3 py-1.5 text-sm font-normal text-on-surface focus:border-on-surface focus:outline-none"
					/>
				</div>
				<div>
					<label className="text-xs font-medium text-text-light mb-1 block" htmlFor="new-password">
						{t("admin.settings.profile.newPassword")}
					</label>
					<input
						id="new-password"
						type="password"
						value={newPassword}
						onChange={(e) => setNewPassword(e.target.value)}
						required
						minLength={PASSWORD_MIN_LENGTH}
						className="mt-1 w-full rounded border border-border bg-surface px-3 py-1.5 text-sm font-normal text-on-surface focus:border-on-surface focus:outline-none"
					/>
				</div>
				<div>
					<label
						className="text-xs font-medium text-text-light mb-1 block"
						htmlFor="confirm-new-password"
					>
						{t("admin.settings.profile.confirmPassword")}
					</label>
					<input
						id="confirm-new-password"
						type="password"
						value={confirmPassword}
						onChange={(e) => setConfirmPassword(e.target.value)}
						required
						minLength={PASSWORD_MIN_LENGTH}
						className="mt-1 w-full rounded border border-border bg-surface px-3 py-1.5 text-sm font-normal text-on-surface focus:border-on-surface focus:outline-none"
					/>
				</div>
				{passwordMsg && (
					<Alert tone={passwordMsg.ok ? "success" : "danger"}>{passwordMsg.text}</Alert>
				)}
				<Button type="submit" loading={passwordLoading} loadingText={t("common.saving")}>
					{t("admin.settings.profile.changeBtn")}
				</Button>
			</form>
		</section>
	);
}
