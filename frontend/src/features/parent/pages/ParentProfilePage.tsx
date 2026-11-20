import { useState } from "react";
import { DocumentUpload } from "@/components/DocumentUpload";
import { Alert, Button, DocumentList, ICONS, PageHeader } from "@/components/ui";
import { DetailField } from "@/components/ui/DetailField";
import { DetailSection } from "@/components/ui/DetailSection";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { EmailChangeDialog } from "../components/EmailChangeDialog";
import { ParentEditDialog } from "../components/ParentEditDialog";
import { useParentPortal } from "../layout/ParentPortalContext";
import { portalOwnCardSource } from "../portalDocumentSource";

/** Os meus dados: the parent's own details and how to change them. */
export function ParentProfilePage() {
	const { me, reload } = useParentPortal();
	const [editing, setEditing] = useState(false);
	const [askingEmail, setAskingEmail] = useState(false);
	const address = [me.address, [me.postalCode, me.city].filter(Boolean).join(" ")]
		.filter(Boolean)
		.join(", ");
	const relation = t(`data.relations.${me.relation as "PAI"}`);
	const refresh = reload;

	return (
		<div className="max-w-3xl space-y-4">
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
			<DetailSection title={t("parent.profile.personal")} onEdit={() => setEditing(true)}>
				<dl className="grid grid-cols-1 gap-x-3 gap-y-3 sm:grid-cols-2">
					<div className="sm:col-span-2">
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
					<div className="sm:col-span-2">
						<DetailField label={t("parent.profile.address")} value={address || "—"} />
					</div>
					<div className="sm:col-span-2">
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
			<DetailSection title={t("parent.profile.documents")}>
				<DocumentList>
					<DocumentUpload
						entityType="PARENT"
						entityId={me.id}
						docType="CITIZEN_CARD"
						icon={ICONS.idCard}
						label={t("parent.child.ccDocument")}
						currentDocument={
							me.ccDocument
								? {
										id: me.ccDocument.id,
										entityType: "PARENT",
										entityId: me.id,
										docType: me.ccDocument.docType,
										fileName: me.ccDocument.fileName ?? "",
										contentType: me.ccDocument.contentType ?? "",
										fileSize: null,
										downloadUrl: me.ccDocument.downloadUrl,
										uploadedAt: me.ccDocument.uploadedAt,
									}
								: null
						}
						extraDetail={
							me.ccValidity
								? t("parent.child.ccExpires", { date: formatDate(me.ccValidity) })
								: undefined
						}
						cardValidity="required"
						source={portalOwnCardSource()}
						onUploadComplete={() => refresh()}
					/>
				</DocumentList>
			</DetailSection>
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
