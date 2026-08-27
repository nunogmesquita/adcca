import type React from "react";
import { useState } from "react";
import { inviteAdmin } from "@/api/admin";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { Feedback } from "./Feedback";

export function AdminInviteSection() {
	const [email, setEmail] = useState("");
	const [loading, setLoading] = useState(false);
	const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setLoading(true);
		setMsg(null);
		try {
			await inviteAdmin(email.trim());
			setMsg({
				ok: true,
				text: t("admin.settings.adminInvite.successMsg", { email: email.trim() }),
			});
			setEmail("");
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
		<section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
			<h2 className="mb-1 text-sm font-semibold text-on-surface-variant">
				{t("admin.settings.adminInvite.title")}
			</h2>
			<p className="mb-4 text-xs text-text-light">{t("admin.settings.adminInvite.subtitle")}</p>
			<form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
				<input
					id="invite-email"
					type="email"
					required
					value={email}
					onChange={(e) => setEmail(e.target.value)}
					placeholder={t("admin.settings.adminInvite.placeholder")}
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
		</section>
	);
}
