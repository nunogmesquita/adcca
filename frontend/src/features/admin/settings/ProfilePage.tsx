import type React from "react";
import { useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { ChangePasswordSection } from "@/components/account/ChangePasswordSection";
import { Field } from "@/components/form";
import { Button, PageHeader } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";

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
				text: errorMessage(
					err,
					t("common.errorGeneric", { action: t("common.errorActions.updateProfile") }),
				),
			});
		}
		setProfileLoading(false);
	}

	return (
		<div className="max-w-md space-y-8">
			<PageHeader title={t("admin.settings.profile.title")} />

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
					{profileMsg && (
						<Alert tone={profileMsg.ok ? "success" : "danger"}>{profileMsg.text}</Alert>
					)}
					<Button type="submit" loading={profileLoading} loadingText={t("common.saving")}>
						{t("common.save")}
					</Button>
				</form>
			</section>

			<ChangePasswordSection />
		</div>
	);
}
