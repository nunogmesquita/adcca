import { useState } from "react";
import type { EmailChangeRequestNotification } from "@/api/adminNotifications";
import { apiErrorMessage } from "@/api/http";
import { FormField } from "@/components/form";
import { Alert, ConfirmDialog, EntityLink } from "@/components/ui";
import { t } from "@/i18n";

interface EmailChangeRequestItemProps {
	request: EmailChangeRequestNotification;
	onNavigate: () => void;
	onApply: () => Promise<void>;
	onReject: (reason: string) => Promise<void>;
}

/** One bell row: a parent asking to change their sign-in email, applied or refused with a reason. */
export function EmailChangeRequestItem({
	request,
	onNavigate,
	onApply,
	onReject,
}: Readonly<EmailChangeRequestItemProps>) {
	const [rejecting, setRejecting] = useState(false);
	const [reason, setReason] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function act(work: () => Promise<void>) {
		setBusy(true);
		setError(null);
		try {
			await work();
			setRejecting(false);
		} catch (e) {
			setError(apiErrorMessage(e, t("common.requestError")));
		} finally {
			setBusy(false);
		}
	}

	return (
		<li className="space-y-1 px-4 py-3">
			<EntityLink
				to={`/admin/encarregados-educacao/${request.parentId}`}
				onClick={onNavigate}
				className="text-sm font-medium text-primary"
			>
				{request.parentName}
			</EntityLink>
			<p className="break-all text-xs text-text-light">
				{t("admin.notifications.emailRequestLine", {
					from: request.currentEmail,
					to: request.requestedEmail,
				})}
			</p>
			{request.note && <p className="text-xs italic text-text-light">{request.note}</p>}
			{error && !rejecting && <p className="text-xs text-status-danger-text">{error}</p>}
			<div className="flex gap-3">
				<button
					type="button"
					disabled={busy}
					onClick={() => void act(onApply)}
					className="cursor-pointer text-xs font-medium text-primary hover:underline disabled:opacity-50"
				>
					{t("admin.notifications.apply")}
				</button>
				<button
					type="button"
					onClick={() => setRejecting(true)}
					className="cursor-pointer text-xs font-medium text-text-light transition hover:text-primary"
				>
					{t("admin.notifications.reject")}
				</button>
			</div>
			<ConfirmDialog
				open={rejecting}
				title={t("admin.notifications.rejectTitle", { name: request.parentName })}
				message=""
				confirmLabel={t("admin.notifications.rejectConfirm")}
				variant="danger"
				loading={busy}
				onCancel={() => setRejecting(false)}
				onConfirm={() => void act(() => onReject(reason))}
			>
				<FormField label={t("admin.notifications.rejectReason")} optional>
					{(control) => (
						<textarea
							{...control}
							rows={3}
							maxLength={500}
							value={reason}
							onChange={(e) => setReason(e.target.value)}
							className="form-input"
						/>
					)}
				</FormField>
				{error && <Alert>{error}</Alert>}
			</ConfirmDialog>
		</li>
	);
}
