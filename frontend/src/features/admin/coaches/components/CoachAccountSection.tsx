import { useState } from "react";
import {
	type Coach,
	deactivateCoach,
	inviteCoach,
	reactivateCoach,
	resendCoachInvite,
} from "@/api/coaches";
import { Alert, Button, ConfirmDialog } from "@/components/ui";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { CoachAccountStatusBadge } from "./CoachAccountStatusBadge";

type Action = "invite" | "resend" | "deactivate" | "reactivate";

interface CoachAccountSectionProps {
	coach: Coach;
	/** Called with the coach as the server now has them. */
	onChange: (updated: Coach) => void;
}

const CALLS: Record<Action, (id: string) => Promise<Coach>> = {
	invite: inviteCoach,
	resend: resendCoachInvite,
	deactivate: deactivateCoach,
	reactivate: reactivateCoach,
};

/** Shows a coach's access and offers the one or two actions that make sense for where they are. */
export function CoachAccountSection({ coach, onChange }: Readonly<CoachAccountSectionProps>) {
	const [running, setRunning] = useState<Action | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [confirmingDeactivate, setConfirmingDeactivate] = useState(false);

	async function run(action: Action) {
		setRunning(action);
		setError(null);
		try {
			onChange(await CALLS[action](coach.id));
		} catch (err) {
			setError(errorMessage(err, t("admin.coaches.account.errorAction")));
		} finally {
			setRunning(null);
			setConfirmingDeactivate(false);
		}
	}

	const status = coach.accountStatus;
	const missingForInvite = missingForInvitation(coach);

	return (
		<div className="space-y-3">
			<div className="flex flex-wrap items-center gap-x-4 gap-y-2">
				<CoachAccountStatusBadge status={status} />

				{coach.kind === "STAFF" && (
					<span className="text-xs text-text-light">
						{t("admin.coaches.account.staffNoAccess")}
					</span>
				)}

				{coach.kind === "COACH" && status === "NO_ACCOUNT" && (
					<Button
						size="sm"
						variant="outline"
						loading={running === "invite"}
						loadingText={t("admin.coaches.account.inviting")}
						disabled={missingForInvite !== null || running !== null}
						onClick={() => run("invite")}
					>
						{t("admin.coaches.account.invite")}
					</Button>
				)}

				{status === "INVITED" && (
					<Button
						size="sm"
						variant="outline"
						loading={running === "resend"}
						loadingText={t("admin.coaches.account.resending")}
						disabled={running !== null}
						onClick={() => run("resend")}
					>
						{t("admin.coaches.account.resend")}
					</Button>
				)}

				{(status === "INVITED" || status === "PROFILE_PENDING" || status === "ACTIVE") && (
					<Button
						size="sm"
						variant="ghost"
						disabled={running !== null}
						onClick={() => setConfirmingDeactivate(true)}
					>
						{t("admin.coaches.account.deactivate")}
					</Button>
				)}

				{status === "INACTIVE" && (
					<Button
						size="sm"
						variant="outline"
						loading={running === "reactivate"}
						loadingText={t("admin.coaches.account.reactivating")}
						disabled={running !== null}
						onClick={() => run("reactivate")}
					>
						{t("admin.coaches.account.reactivate")}
					</Button>
				)}
			</div>

			{coach.kind === "COACH" && status === "NO_ACCOUNT" && missingForInvite && (
				<p className="text-xs text-text-light">{t(missingForInvite)}</p>
			)}
			{status === "INVITED" && (
				<p className="text-xs text-text-light">{t("admin.coaches.account.invitedHint")}</p>
			)}
			{status === "PROFILE_PENDING" && (
				<p className="text-xs text-text-light">{t("admin.coaches.account.profilePendingHint")}</p>
			)}

			{error && <Alert>{error}</Alert>}

			<ConfirmDialog
				open={confirmingDeactivate}
				title={t("admin.coaches.account.deactivateTitle")}
				message={t("admin.coaches.account.deactivateMessage", { name: coach.name })}
				confirmLabel={t("admin.coaches.account.deactivate")}
				loading={running === "deactivate"}
				onConfirm={() => run("deactivate")}
				onCancel={() => setConfirmingDeactivate(false)}
			/>
		</div>
	);
}

/** What an invitation still needs, as the copy key to show; null when it can be sent. */
function missingForInvitation(coach: Coach) {
	if (!coach.email) return "admin.coaches.account.needsEmail" as const;
	if (coach.fullName.trim().split(/\s+/).length < 2) {
		return "admin.coaches.account.needsNames" as const;
	}
	return null;
}
