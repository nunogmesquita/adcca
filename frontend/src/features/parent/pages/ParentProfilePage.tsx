import { useState } from "react";
import { fetchPortalChanges } from "@/api/parentPortal";
import { Alert, Button, PageHeader, Panel } from "@/components/ui";
import { DetailField } from "@/features/admin/shared/DetailField";
import { DetailSection } from "@/features/admin/shared/DetailSection";
import { t } from "@/i18n";
import { formatDate } from "@/utils/schoolYear";
import { ChangeHistory } from "../components/ChangeHistory";
import { EmailChangeDialog } from "../components/EmailChangeDialog";
import { ParentEditDialog } from "../components/ParentEditDialog";
import { usePortalData } from "../hooks/usePortalData";
import { useParentPortal } from "../layout/ParentPortalContext";

/** Os meus dados: the parent's own details, how to change them, and the family's change history. */
export function ParentProfilePage() {
	const { me, reload } = useParentPortal();
	const changes = usePortalData(fetchPortalChanges, []);
	const [editing, setEditing] = useState(false);
	const [askingEmail, setAskingEmail] = useState(false);
	const address = [me.address, [me.postalCode, me.city].filter(Boolean).join(" ")]
		.filter(Boolean)
		.join(", ");
	const relation = t(`parent.profile.relations.${me.relation as "PAI"}`);
	const refresh = () => {
		reload();
		changes.reload();
	};

	return (
		<div className="max-w-2xl space-y-4">
			<PageHeader title={t("parent.profile.title")} />
			<DetailSection title={t("parent.profile.loginEmail")}>
				<p className="text-sm text-on-surface">{me.email}</p>
				{me.pendingEmailChange ? (
					<Alert tone="warning" className="mt-3">
						{t("parent.email.pending", { email: me.pendingEmailChange })}
					</Alert>
				) : (
					<Button variant="outline" className="mt-3" onClick={() => setAskingEmail(true)}>
						{t("parent.email.requestChange")}
					</Button>
				)}
				<p className="mt-2 text-xs text-text-light">{t("parent.profile.loginEmailHint")}</p>
			</DetailSection>
			<DetailSection
				title={t("parent.profile.personal")}
				action={
					<button
						type="button"
						onClick={() => setEditing(true)}
						className="flex min-h-11 cursor-pointer items-center gap-1 text-sm font-semibold text-primary hover:underline"
					>
						<span aria-hidden="true" className="material-symbols-outlined text-[18px]">
							edit
						</span>
						{t("parent.edit.edit")}
					</button>
				}
			>
				<dl className="grid grid-cols-2 gap-x-3 gap-y-3">
					<div className="col-span-2">
						<DetailField label={t("parent.profile.name")} value={me.name} />
					</div>
					<DetailField label={t("parent.profile.phone")} value={me.phone ?? "—"} />
					<DetailField label={t("parent.profile.relation")} value={relation} />
					<DetailField label={t("parent.profile.nif")} value={me.nif ?? "—"} />
					<DetailField label={t("parent.profile.cc")} value={me.cc ?? "—"} />
					<DetailField
						label={t("parent.profile.ccValidity")}
						value={formatDate(me.ccValidity) || "—"}
					/>
					<div className="col-span-2">
						<DetailField label={t("parent.profile.address")} value={address || "—"} />
					</div>
					<div className="col-span-2">
						<DetailField
							label={t("parent.profile.whatsApp")}
							value={
								me.whatsAppConsent
									? t("parent.profile.whatsAppYes")
									: t("parent.profile.whatsAppNo")
							}
						/>
					</div>
				</dl>
			</DetailSection>
			<Panel title={t("parent.changes.title")} status={changes.status} onRetry={changes.reload}>
				{changes.status === "ready" && <ChangeHistory changes={changes.data} />}
			</Panel>
			{editing && (
				<ParentEditDialog
					me={me}
					onClose={() => setEditing(false)}
					onSaved={() => {
						setEditing(false);
						refresh();
					}}
				/>
			)}
			{askingEmail && (
				<EmailChangeDialog
					onClose={() => setAskingEmail(false)}
					onSent={() => {
						setAskingEmail(false);
						refresh();
					}}
				/>
			)}
		</div>
	);
}
