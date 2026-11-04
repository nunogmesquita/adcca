import { PageHeader } from "@/components/ui";
import { DetailField } from "@/features/admin/shared/DetailField";
import { DetailSection } from "@/features/admin/shared/DetailSection";
import { t } from "@/i18n";
import { formatDate } from "@/utils/schoolYear";
import { useParentPortal } from "../layout/ParentPortalContext";

/** Os meus dados: the parent's own details as the club has them. */
export function ParentProfilePage() {
	const { me } = useParentPortal();
	const address = [me.address, [me.postalCode, me.city].filter(Boolean).join(" ")]
		.filter(Boolean)
		.join(", ");
	const relation = t(`parent.profile.relations.${me.relation as "PAI"}`);
	return (
		<div className="max-w-2xl space-y-4">
			<PageHeader title={t("parent.profile.title")} />
			<DetailSection title={t("parent.profile.loginEmail")}>
				<p className="text-sm text-on-surface">{me.email}</p>
				<p className="mt-1 text-xs text-text-light">{t("parent.profile.loginEmailHint")}</p>
			</DetailSection>
			<DetailSection title={t("parent.profile.personal")}>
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
		</div>
	);
}
