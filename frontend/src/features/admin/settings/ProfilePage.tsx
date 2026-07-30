import type React from "react";
import { useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/ui";
import { t } from "@/i18n";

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
						: t("common.errorGeneric", { action: "atualizar perfil" }),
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
		if (newPassword.length < 8) {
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
						: t("common.errorGeneric", { action: "alterar palavra-passe" }),
			});
		}
		setPasswordLoading(false);
	}

	return (
		<div className="max-w-md space-y-8">
			<h1 className="font-heading text-xl font-semibold text-gray-800">
				{t("admin.settings.profile.title")}
			</h1>

			{/* Profile info */}
			<section className="rounded-xl border border-border bg-white p-6 shadow-sm">
				<h2 className="mb-4 text-sm font-semibold text-gray-700">
					{t("admin.settings.profile.personalInfo")}
				</h2>
				<form onSubmit={handleProfileSubmit} className="space-y-4">
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="profile-name">
							{t("admin.settings.profile.nameLabel")}
						</label>
						<input
							id="profile-name"
							type="text"
							value={name}
							onChange={(e) => setName(e.target.value)}
							required
							className="form-input"
						/>
					</div>
					{profileMsg && <Feedback ok={profileMsg.ok} text={profileMsg.text} />}
					<Button type="submit" loading={profileLoading} loadingText={t("common.saving")}>
						{t("common.save")}
					</Button>
				</form>
			</section>

			{/* Change password */}
			<section className="rounded-xl border border-border bg-white p-6 shadow-sm">
				<h2 className="mb-4 text-sm font-semibold text-gray-700">
					{t("admin.settings.profile.changePassword")}
				</h2>
				<form onSubmit={handlePasswordSubmit} className="space-y-4">
					<div>
						<label
							className="mb-1 block text-sm font-medium text-gray-800"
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
							className="form-input"
						/>
					</div>
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="new-password">
							{t("admin.settings.profile.newPassword")}
						</label>
						<input
							id="new-password"
							type="password"
							value={newPassword}
							onChange={(e) => setNewPassword(e.target.value)}
							required
							minLength={8}
							className="form-input"
						/>
					</div>
					<div>
						<label
							className="mb-1 block text-sm font-medium text-gray-800"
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
							minLength={8}
							className="form-input"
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

function Feedback({ ok, text }: Readonly<{ ok: boolean; text: string }>) {
	return (
		<div
			className={`rounded-lg border p-3 text-xs ${ok ? "border-green-300 bg-green-50 text-green-700" : "border-red-300 bg-red-50 text-red-700"}`}
		>
			{text}
		</div>
	);
}
