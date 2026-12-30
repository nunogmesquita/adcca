import { useState } from "react";
import { useNavigate } from "react-router";
import {
	type AppUser,
	disableUser,
	enableUser,
	grantAdmin,
	resendInvite,
	revokeAdmin,
} from "@/api/users";
import { Button, ConfirmDialog, Dialog, DialogFooter } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { DetailField } from "@/components/ui/DetailField";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";
import { UserStatusBadge, UserTypeBadges } from "./users.config";

type ConfirmAction = "grantAdmin" | "revokeAdmin" | "disable" | "enable";

interface UserDialogProps {
	user: AppUser;
	/** The signed-in admin's email. */
	currentEmail: string | undefined;
	/** Whether [user] is the only enabled admin. */
	isLastActiveAdmin: boolean;
	onClose: () => void;
	onUpdated: (user: AppUser) => void;
}

const run: Record<ConfirmAction, (email: string) => Promise<AppUser>> = {
	grantAdmin,
	revokeAdmin,
	disable: disableUser,
	enable: enableUser,
};

/**
 * Account details and the actions allowed on it. The backend enforces the same rules (no
 * self-changes, keep one admin, coach accounts belong to the coach page); hiding the buttons here
 * just avoids offering an action that would be refused.
 */
export function UserDialog({
	user,
	currentEmail,
	isLastActiveAdmin,
	onClose,
	onUpdated,
}: Readonly<UserDialogProps>) {
	const navigate = useNavigate();
	const [confirm, setConfirm] = useState<ConfirmAction | null>(null);
	const [busy, setBusy] = useState(false);
	const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

	const isSelf = !!currentEmail && user.email === currentEmail.trim().toLowerCase();
	const isAdmin = user.groups.includes("ADMIN");
	const isCoach = user.groups.includes("COACH");
	const protectedAdmin = isSelf || isLastActiveAdmin;

	const canGrantAdmin = !isAdmin;
	const canRevokeAdmin = isAdmin && !protectedAdmin;
	const canDisable = !isCoach && user.status !== "DISABLED" && !protectedAdmin;
	const canEnable = !isCoach && user.status === "DISABLED";
	const canResend = user.status === "PENDING";

	let hint: string | null = null;
	if (isSelf) hint = t("admin.users.hints.self");
	else if (isLastActiveAdmin) hint = t("admin.users.hints.lastAdmin");
	else if (isCoach) hint = t("admin.users.hints.coach");

	async function perform(action: () => Promise<AppUser>, successText?: string) {
		setBusy(true);
		setMsg(null);
		try {
			onUpdated(await action());
			if (successText) setMsg({ ok: true, text: successText });
		} catch (err) {
			setMsg({
				ok: false,
				text: errorMessage(err, t("common.loadError")),
			});
		} finally {
			setBusy(false);
			setConfirm(null);
		}
	}

	const revokeDisables = user.groups.length === 1 && isAdmin;
	const confirmText: Record<ConfirmAction, { title: string; message: string }> = {
		grantAdmin: {
			title: t("admin.users.confirm.grantAdminTitle"),
			message: t("admin.users.confirm.grantAdminMessage", { email: user.email }),
		},
		revokeAdmin: {
			title: t("admin.users.confirm.revokeAdminTitle"),
			message: revokeDisables
				? t("admin.users.confirm.revokeAdminDisables", { email: user.email })
				: t("admin.users.confirm.revokeAdminMessage", { email: user.email }),
		},
		disable: {
			title: t("admin.users.confirm.disableTitle"),
			message: t("admin.users.confirm.disableMessage", { email: user.email }),
		},
		enable: {
			title: t("admin.users.confirm.enableTitle"),
			message: t("admin.users.confirm.enableMessage", { email: user.email }),
		},
	};

	return (
		<>
			<Dialog open onClose={onClose} title={user.name ?? user.email} description={user.email}>
				<div className="grid grid-cols-2 gap-4">
					<div>
						<p className="mb-1 text-xs text-text-light">{t("admin.users.columns.type")}</p>
						<UserTypeBadges user={user} />
					</div>
					<div>
						<p className="mb-1 text-xs text-text-light">{t("admin.users.columns.status")}</p>
						<UserStatusBadge status={user.status} />
					</div>
					<DetailField
						label={t("admin.users.columns.createdAt")}
						value={formatDate(user.createdAt) || "—"}
					/>
				</div>

				{hint && <p className="mt-4 text-xs text-text-light">{hint}</p>}
				{msg && (
					<div className="mt-4">
						<Alert tone={msg.ok ? "success" : "danger"}>{msg.text}</Alert>
					</div>
				)}

				<div className="mt-6 flex flex-wrap gap-2">
					{canGrantAdmin && (
						<Button size="sm" onClick={() => setConfirm("grantAdmin")} disabled={busy}>
							{t("admin.users.actions.grantAdmin")}
						</Button>
					)}
					{canRevokeAdmin && (
						<Button
							size="sm"
							variant="danger"
							onClick={() => setConfirm("revokeAdmin")}
							disabled={busy}
						>
							{t("admin.users.actions.revokeAdmin")}
						</Button>
					)}
					{canResend && (
						<Button
							size="sm"
							variant="outline"
							loading={busy && !confirm}
							disabled={busy}
							onClick={() =>
								perform(
									() => resendInvite(user.email),
									t("admin.users.resendSuccess", { email: user.email }),
								)
							}
						>
							{t("admin.users.actions.resendInvite")}
						</Button>
					)}
					{canEnable && (
						<Button
							size="sm"
							variant="outline"
							onClick={() => setConfirm("enable")}
							disabled={busy}
						>
							{t("admin.users.actions.enable")}
						</Button>
					)}
					{canDisable && (
						<Button
							size="sm"
							variant="danger"
							onClick={() => setConfirm("disable")}
							disabled={busy}
						>
							{t("admin.users.actions.disable")}
						</Button>
					)}
					{user.coachId && (
						<Button
							size="sm"
							variant="ghost"
							onClick={() => navigate(`/admin/equipa-tecnica/${user.coachId}`)}
						>
							{t("admin.users.actions.viewCoach")}
						</Button>
					)}
				</div>

				<DialogFooter>
					<Button variant="outline" onClick={onClose}>
						{t("admin.users.actions.close")}
					</Button>
				</DialogFooter>
			</Dialog>

			{confirm && (
				<ConfirmDialog
					open
					title={confirmText[confirm].title}
					message={confirmText[confirm].message}
					confirmLabel={t(`admin.users.actions.${confirm}`)}
					variant={confirm === "revokeAdmin" || confirm === "disable" ? "danger" : "primary"}
					loading={busy}
					onConfirm={() => perform(() => run[confirm](user.email))}
					onCancel={() => setConfirm(null)}
				/>
			)}
		</>
	);
}
