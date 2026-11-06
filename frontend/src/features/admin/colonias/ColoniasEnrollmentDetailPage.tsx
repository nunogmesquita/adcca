import { useCallback, useState } from "react";
import {
	cancelColoniasEnrollment,
	deleteColoniasEnrollment,
	fetchColoniasEnrollment,
	updateColoniasEnrollment,
} from "@/api/adminColonias";
import type { ColoniasEnrollmentResponse } from "@/api/colonias";
import { DateInput } from "@/components/form/DateInput";
import { DetailField } from "@/features/admin/shared/DetailField";
import { DetailSection } from "@/features/admin/shared/DetailSection";
import { EnrollmentDetailShell } from "@/features/admin/shared/EnrollmentDetailShell";
import { formatReferenceMonth } from "@/features/admin/shared/InvoiceStatusBadge";
import { t } from "@/i18n";
import { money } from "@/utils/money";
import { formatDate, formatSchoolYear } from "@/utils/schoolYear";
import { yesterdayIso } from "@/utils/validation";

const config = {
	fetchFn: fetchColoniasEnrollment,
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
};

export function ColoniasEnrollmentDetailPage() {
	const [editChildName, setEditChildName] = useState("");
	const [editChildBirthDate, setEditChildBirthDate] = useState("");
	const [editSchoolYear, setEditSchoolYear] = useState("");

	const onPopulateForm = useCallback((e: ColoniasEnrollmentResponse) => {
		setEditChildName(e.childName);
		setEditChildBirthDate(e.childBirthDate);
		setEditSchoolYear(e.schoolYear ?? "");
	}, []);

	const onSave = useCallback(
		async (id: string) => {
			return updateColoniasEnrollment(id, {
				childName: editChildName,
				childBirthDate: editChildBirthDate,
				schoolYear: editSchoolYear || undefined,
			});
		},
		[editChildName, editChildBirthDate, editSchoolYear],
	);

	return (
		<EnrollmentDetailShell<ColoniasEnrollmentResponse>
			config={config}
			onPopulateForm={onPopulateForm}
			onSave={onSave}
		>
			{({ enrollment, editing, editObservations, setEditObservations }) => (
				<>
					{/* Child section */}
					<DetailSection title={t("admin.colonias.detail.sectionChild")}>
						{editing ? (
							<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
								<div>
									<label htmlFor="editChildName" className="text-xs text-text-light">
										{t("admin.colonias.detail.labelName")}
									</label>
									<input
										id="editChildName"
										type="text"
										value={editChildName}
										onChange={(e) => setEditChildName(e.target.value)}
										className="form-input mt-1 w-full"
									/>
								</div>
								<div>
									<label htmlFor="editChildBirthDate" className="text-xs text-text-light">
										{t("admin.colonias.detail.labelBirthDate")}
									</label>
									<DateInput
										id="editChildBirthDate"
										value={editChildBirthDate}
										max={yesterdayIso()}
										onChange={(e) => setEditChildBirthDate(e.target.value)}
										className="form-input mt-1 w-full"
									/>
								</div>
								<div>
									<label htmlFor="editSchoolYear" className="text-xs text-text-light">
										{t("admin.colonias.detail.labelSchoolYear")}
									</label>
									<input
										id="editSchoolYear"
										type="text"
										value={editSchoolYear}
										onChange={(e) => setEditSchoolYear(e.target.value)}
										className="form-input mt-1 w-full"
									/>
								</div>
							</div>
						) : (
							<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
								<DetailField
									label={t("admin.colonias.detail.labelName")}
									value={enrollment.childName}
								/>
								<DetailField
									label={t("admin.colonias.detail.labelBirthDate")}
									value={formatDate(enrollment.childBirthDate)}
								/>
								<DetailField
									label={t("admin.colonias.detail.labelSchoolYear")}
									value={formatSchoolYear(enrollment.schoolYear) || "—"}
								/>
							</div>
						)}
					</DetailSection>

					{/* Parent section */}
					<DetailSection title={t("admin.colonias.detail.sectionParent")}>
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<DetailField
								label={t("admin.colonias.detail.labelName")}
								value={enrollment.parentName}
							/>
							<DetailField
								label={t("admin.colonias.detail.labelEmail")}
								value={enrollment.parentEmail}
							/>
						</div>
					</DetailSection>

					{/* Payment section */}
					<DetailSection title={t("admin.colonias.detail.sectionPayment")}>
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
							<DetailField
								label={t("admin.colonias.detail.labelEdition")}
								value={enrollment.editionName}
							/>
							<DetailField
								label={t("admin.colonias.detail.labelAmount")}
								value={money(enrollment.amount)}
							/>
							<DetailField
								label={t("admin.colonias.detail.labelBillingMonth")}
								value={
									enrollment.billingMonth ? formatReferenceMonth(enrollment.billingMonth) : "—"
								}
							/>
						</div>
					</DetailSection>

					{/* Observations */}
					{editing && (
						<DetailSection title={t("admin.colonias.detail.sectionObservations")}>
							<textarea
								value={editObservations}
								onChange={(e) => setEditObservations(e.target.value)}
								className="form-input w-full"
								rows={3}
							/>
						</DetailSection>
					)}
					{!editing && enrollment.observations && (
						<DetailSection title={t("admin.colonias.detail.sectionObservations")}>
							<p className="text-sm text-on-surface whitespace-pre-wrap">
								{enrollment.observations}
							</p>
						</DetailSection>
					)}
				</>
			)}
		</EnrollmentDetailShell>
	);
}
