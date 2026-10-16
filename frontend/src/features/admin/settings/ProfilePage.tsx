import type React from "react";
import { useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { Field } from "@/components/form";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { ChangePasswordSection } from "./components/ChangePasswordSection";
import { Feedback } from "./components/Feedback";

export function ProfilePage() {
	const { user, updateProfile } = useAuth();

	const [name, setName] = useState(user?.name ?? "");
	const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null);
	const [profileLoading, setProfileLoading] = useState(false);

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

			<ChangePasswordSection />
		</div>
	);
}
