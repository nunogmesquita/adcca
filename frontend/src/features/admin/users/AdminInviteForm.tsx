import type React from "react";
import { useState } from "react";
import { type AppUser, inviteAdmin } from "@/api/users";
import { Button } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";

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
				text: t("admin.users.invite.successMsg", { email: email.trim() }),
			});
			setEmail("");
			onInvited?.(user);
		} catch (err) {
			setMsg({
				ok: false,
				text: errorMessage(
					err,
					t("common.errorGeneric", { action: t("common.errorActions.sendInvite") }),
				),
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
					placeholder={t("admin.users.invite.placeholder")}
					aria-label={t("admin.users.columns.email")}
					className="form-input flex-1"
				/>
				<Button
					type="submit"
					loading={loading}
					loadingText={t("admin.users.invite.sending")}
					disabled={!email.trim()}
				>
					{t("admin.users.invite.inviteBtn")}
				</Button>
			</form>
			{msg && (
				<div className="mt-3">
					<Alert tone={msg.ok ? "success" : "danger"}>{msg.text}</Alert>
				</div>
			)}
		</>
	);
}
