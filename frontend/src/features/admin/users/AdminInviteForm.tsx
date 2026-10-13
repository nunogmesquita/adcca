import type React from "react";
import { useState } from "react";
import { type AppUser, inviteAdmin } from "@/api/users";
import { Button } from "@/components/ui";
import { Feedback } from "@/features/admin/settings/components/Feedback";
import { t } from "@/i18n";

/** Email field that invites an admin; [onInvited] receives the created or promoted account. */
export function AdminInviteForm({ onInvited }: Readonly<{ onInvited?: (user: AppUser) => void }>) {
	const [email, setEmail] = useState("");
	const [loading, setLoading] = useState(false);
	const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setLoading(true);
		setMsg(null);
		try {
			const user = await inviteAdmin(email.trim());
			setMsg({
				ok: true,
				text: t("admin.settings.adminInvite.successMsg", { email: email.trim() }),
			});
			setEmail("");
			onInvited?.(user);
		} catch (err) {
			setMsg({
				ok: false,
				text:
					err instanceof Error
						? err.message
						: t("common.errorGeneric", { action: t("common.errorActions.sendInvite") }),
			});
		}
		setLoading(false);
	}

	return (
		<>
			<form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
				<input
					id="invite-email"
					type="email"
					required
					value={email}
					onChange={(e) => setEmail(e.target.value)}
					placeholder={t("admin.settings.adminInvite.placeholder")}
					aria-label={t("admin.users.columns.email")}
					className="form-input flex-1"
				/>
				<Button
					type="submit"
					loading={loading}
					loadingText={t("admin.settings.adminInvite.sending")}
					disabled={!email.trim()}
				>
					{t("admin.settings.adminInvite.inviteBtn")}
				</Button>
			</form>
			{msg && (
				<div className="mt-3">
					<Feedback ok={msg.ok} text={msg.text} />
				</div>
			)}
		</>
	);
}
