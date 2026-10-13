import type React from "react";
import { useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { PASSWORD_MIN_LENGTH } from "@/auth/config";
import { Field } from "@/components/form";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { Feedback } from "./components/Feedback";

export function ProfilePage() {
	const { user, updateProfile, changePassword } = useAuth();

	const [name, setName] = useState(user?.name ?? "");
	const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null);
	const [profileLoading, setProfileLoading] = useState(false);

	const [currentPassword, setCurrentPassword] = useState("");
	const [newPassword, setNewPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [passwordMsg, setPasswordMsg] = useState<{ ok: boolean; text: string } | null>(null);
	const [passwordLoading, setPasswordLoading] = useState(false);

	async function handleProfileSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setProfileMsg(null);
		setProfileLoading(true);
		try {
			await updateProfile({ name });
			setProfileMsg({ ok: true, text: t("admin.settings.profile.profileSuccess") });
		} catch (err) {
			setProfileMsg({
				ok: false,
				text:
					err instanceof Error
						? err.message
						: t("common.errorGeneric", { action: t("common.errorActions.updateProfile") }),
			});
		}
		setProfileLoading(false);
	}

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
		<div className="max-w-md space-y-8">
			<h1 className="font-heading text-xl font-semibold text-on-surface">
				{t("admin.settings.profile.title")}
			</h1>

			{/* Profile info */}
			<section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
				<h2 className="mb-4 text-sm font-semibold text-on-surface-variant">
					{t("admin.settings.profile.personalInfo")}
				</h2>
				<form onSubmit={handleProfileSubmit} className="space-y-4">
					<Field
						label={t("admin.settings.profile.nameLabel")}
						value={name}
						onChange={setName}
						required
					/>
					{profileMsg && <Feedback ok={profileMsg.ok} text={profileMsg.text} />}
					<Button type="submit" loading={profileLoading} loadingText={t("common.saving")}>
						{t("common.save")}
					</Button>
				</form>
			</section>

			{/* Change password */}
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
							className="mt-1 w-full rounded border border-border bg-surface px-3 py-1.5 text-sm font-normal text-on-surface focus:border-primary focus:outline-none"
						/>
					</div>
					<div>
						<label
							className="text-xs font-medium text-text-light mb-1 block"
							htmlFor="new-password"
						>
							{t("admin.settings.profile.newPassword")}
						</label>
						<input
							id="new-password"
							type="password"
							value={newPassword}
							onChange={(e) => setNewPassword(e.target.value)}
							required
							minLength={PASSWORD_MIN_LENGTH}
							className="mt-1 w-full rounded border border-border bg-surface px-3 py-1.5 text-sm font-normal text-on-surface focus:border-primary focus:outline-none"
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
							className="mt-1 w-full rounded border border-border bg-surface px-3 py-1.5 text-sm font-normal text-on-surface focus:border-primary focus:outline-none"
						/>
					</div>
					{passwordMsg && <Feedback ok={passwordMsg.ok} text={passwordMsg.text} />}
					<Button type="submit" loading={passwordLoading} loadingText={t("common.saving")}>
						{t("admin.settings.profile.changeBtn")}
					</Button>
				</form>
			</section>
		</div>
	);
}
