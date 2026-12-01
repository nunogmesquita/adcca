import {
	billColoniasEnrollmentAgain,
	cancelColoniasEnrollment,
	deleteColoniasEnrollment,
	fetchColoniasEnrollment,
	type UpdateColoniasEnrollmentRequest,
	updateColoniasEnrollment,
} from "@/api/adminColonias";
import type { ColoniasEnrollmentResponse } from "@/api/colonias";
import { Field, SelectField } from "@/components/form";
import { DetailSection, EditDialog, useSectionEdit } from "@/components/ui";
import { DetailField } from "@/components/ui/DetailField";
import { SCHOOL_YEAR_OPTIONS } from "@/data/constants";
import { CampBillingGap } from "@/features/admin/shared/CampBillingGap";
import {
	EnrollmentDetailShell,
	type EnrollmentSectionProps,
} from "@/features/admin/shared/EnrollmentDetailShell";
import { t } from "@/i18n";
import { formatDate, formatMonth } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { formatSchoolYear } from "@/utils/schoolYear";
import { yesterdayIso } from "@/utils/validation";

const config = {
	fetchFn: fetchColoniasEnrollment,
	updateFn: updateColoniasEnrollment,
	toRequest: (e: ColoniasEnrollmentResponse): UpdateColoniasEnrollmentRequest => ({
		childName: e.childName,
		childBirthDate: e.childBirthDate,
		schoolYear: e.schoolYear ?? undefined,
		observations: e.observations ?? undefined,
	}),
	cancelFn: cancelColoniasEnrollment,
	deleteFn: deleteColoniasEnrollment,
	backPath: "/admin/colonias",
	backLabel: t("admin.colonias.enrollmentDetail.backLabel"),
	cancelButtonLabel: t("admin.colonias.enrollmentDetail.cancelButtonLabel"),
	cancelDialogTitle: t("admin.colonias.enrollmentDetail.cancelDialogTitle"),
	cancelDialogMessage: t("admin.colonias.enrollmentDetail.cancelDialogMessage"),
	cancelDialogConfirm: t("admin.colonias.enrollmentDetail.cancelDialogConfirm"),
	deleteDialogTitle: t("admin.colonias.enrollmentDetail.deleteDialogTitle"),
	deleteDialogMessage: t("admin.colonias.enrollmentDetail.deleteDialogMessage"),
	deleteDialogConfirm: t("admin.colonias.enrollmentDetail.deleteDialogConfirm"),
	notFoundMessage: t("admin.colonias.enrollmentDetail.notFoundMessage"),
	observationsTitle: t("admin.colonias.detail.sectionObservations"),
};

type SectionProps = EnrollmentSectionProps<
	ColoniasEnrollmentResponse,
	UpdateColoniasEnrollmentRequest
>;

export function ColoniasEnrollmentDetailPage() {
	return (
		<EnrollmentDetailShell config={config}>
			{(section) => (
				<>
					<ChildSection {...section} />

					{/* Parent section */}
					<DetailSection title={t("admin.colonias.detail.sectionParent")}>
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<DetailField
								label={t("admin.colonias.detail.labelName")}
								value={section.enrollment.parentName}
							/>
							<DetailField
								label={t("admin.colonias.detail.labelEmail")}
								value={section.enrollment.parentEmail}
							/>
						</div>
					</DetailSection>

					{/* Payment section */}
					<DetailSection title={t("admin.colonias.detail.sectionPayment")}>
						<CampBillingGap
							enrollmentId={section.enrollment.id}
							billingToSettle={section.enrollment.billingToSettle}
							billAgain={billColoniasEnrollmentAgain}
							onBilled={section.replaceEnrollment}
						/>
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
							<DetailField
								label={t("admin.colonias.detail.labelEdition")}
								value={section.enrollment.editionName}
							/>
							<DetailField
								label={t("admin.colonias.detail.labelAmount")}
								value={money(section.enrollment.amount)}
							/>
							<DetailField
								label={t("admin.colonias.detail.labelBillingMonth")}
								value={
									section.enrollment.billingMonth
										? formatMonth(section.enrollment.billingMonth)
										: "—"
								}
							/>
						</div>
					</DetailSection>
				</>
			)}
		</EnrollmentDetailShell>
	);
}

/** The child's name, birth date and school year, edited in a dialog. */
function ChildSection({
	enrollment,
	saveSection,
	sectionError,
	clearSectionError,
}: Readonly<SectionProps>) {
	const child = useSectionEdit({
		childName: enrollment.childName,
		childBirthDate: enrollment.childBirthDate,
		schoolYear: enrollment.schoolYear ?? "",
	});
	const sectionTitle = t("admin.colonias.detail.sectionChild");

	return (
		<>
			<DetailSection title={sectionTitle} onEdit={child.open}>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
					<DetailField label={t("admin.colonias.detail.labelName")} value={enrollment.childName} />
					<DetailField
						label={t("admin.colonias.detail.labelBirthDate")}
						value={formatDate(enrollment.childBirthDate)}
					/>
					<DetailField
						label={t("admin.colonias.detail.labelSchoolYear")}
						value={formatSchoolYear(enrollment.schoolYear) || "—"}
					/>
				</div>
			</DetailSection>
			<EditDialog
				open={child.isOpen}
				title={t("common.editSection", { section: sectionTitle.toLowerCase() })}
				dirty={child.dirty}
				error={sectionError}
				onSave={() =>
					child.draft
						? saveSection({ ...child.draft, schoolYear: child.draft.schoolYear || undefined })
						: Promise.resolve(false)
				}
				onClose={() => {
					child.close();
					clearSectionError();
				}}
			>
				{child.draft && (
					<div className="grid grid-cols-1 gap-4">
						<Field
							label={t("admin.colonias.detail.labelName")}
							value={child.draft.childName}
							onChange={(childName) => child.draft && child.setDraft({ ...child.draft, childName })}
							required
						/>
						<Field
							label={t("admin.colonias.detail.labelBirthDate")}
							type="date"
							value={child.draft.childBirthDate}
							max={yesterdayIso()}
							onChange={(childBirthDate) =>
								child.draft && child.setDraft({ ...child.draft, childBirthDate })
							}
							required
						/>
						<SelectField
							label={t("admin.colonias.detail.labelSchoolYear")}
							value={child.draft.schoolYear ?? ""}
							options={SCHOOL_YEAR_OPTIONS}
							onChange={(schoolYear) =>
								child.draft && child.setDraft({ ...child.draft, schoolYear })
							}
							nullable
						/>
					</div>
				)}
			</EditDialog>
		</>
	);
}
