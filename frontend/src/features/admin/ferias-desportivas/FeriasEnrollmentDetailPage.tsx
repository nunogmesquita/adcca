import {
	cancelFeriasEnrollment,
	deleteFeriasEnrollment,
	fetchFeriasEnrollment,
	type UpdateFeriasEnrollmentRequest,
	updateFeriasEnrollment,
} from "@/api/adminFeriasDesportivas";
import type { FeriasDesportivasEnrollmentResponse } from "@/api/feriasDesportivas";
import { CheckboxField, Field } from "@/components/form";
import { DetailSection, EditDialog, useSectionEdit } from "@/components/ui";
import { DetailField } from "@/components/ui/DetailField";
import { statusLabel } from "@/components/ui/status";
import {
	EnrollmentDetailShell,
	type EnrollmentSectionProps,
} from "@/features/admin/shared/EnrollmentDetailShell";
import { t } from "@/i18n";
import { formatDate, formatDateTime, formatDayShort, formatMonth } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { yesterdayIso } from "@/utils/validation";

const config = {
	fetchFn: fetchFeriasEnrollment,
	updateFn: updateFeriasEnrollment,
	toRequest: (e: FeriasDesportivasEnrollmentResponse): UpdateFeriasEnrollmentRequest => ({
		childName: e.childName,
		childBirthDate: e.childBirthDate,
		isAdccaAthlete: e.isAdccaAthlete,
		observations: e.observations ?? undefined,
	}),
	cancelFn: cancelFeriasEnrollment,
	deleteFn: deleteFeriasEnrollment,
	backPath: "/admin/ferias-desportivas",
	backLabel: t("admin.feriasDesportivas.detail.backLabel"),
	cancelButtonLabel: t("admin.feriasDesportivas.detail.cancelConfirm"),
	cancelDialogTitle: t("admin.feriasDesportivas.detail.cancelTitle"),
	cancelDialogMessage: t("admin.feriasDesportivas.detail.cancelMessage"),
	cancelDialogConfirm: t("admin.feriasDesportivas.detail.cancelConfirm"),
	deleteDialogTitle: t("admin.feriasDesportivas.detail.deleteTitle"),
	deleteDialogMessage: t("admin.feriasDesportivas.detail.deleteMessage"),
	deleteDialogConfirm: t("admin.feriasDesportivas.detail.deleteConfirm"),
	notFoundMessage: t("admin.feriasDesportivas.detail.notFound"),
	observationsTitle: t("admin.feriasDesportivas.detail.observations"),
};

type SectionProps = EnrollmentSectionProps<
	FeriasDesportivasEnrollmentResponse,
	UpdateFeriasEnrollmentRequest
>;

export function FeriasEnrollmentDetailPage() {
	return (
		<EnrollmentDetailShell config={config}>
			{(section) => (
				<>
					<ChildSection {...section} />

					{/* Parent section */}
					<DetailSection title={t("admin.feriasDesportivas.detail.sectionParent")}>
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<DetailField
								label={t("admin.feriasDesportivas.detail.parentName")}
								value={section.enrollment.parentName}
							/>
							<DetailField
								label={t("admin.feriasDesportivas.detail.parentEmail")}
								value={section.enrollment.parentEmail}
							/>
						</div>
					</DetailSection>

					{/* Edition + Payment */}
					<DetailSection title={t("admin.feriasDesportivas.detail.sectionPayment")}>
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
							<DetailField
								label={t("admin.feriasDesportivas.detail.editionName")}
								value={section.enrollment.editionName}
							/>
							<DetailField
								label={t("admin.feriasDesportivas.detail.billingMonth")}
								value={
									section.enrollment.billingMonth
										? formatMonth(section.enrollment.billingMonth)
										: "—"
								}
							/>
							<DetailField
								label={t("admin.feriasDesportivas.detail.status")}
								value={statusLabel("camp", section.enrollment.status)}
							/>
							<DetailField
								label={t("admin.feriasDesportivas.detail.totalAmount")}
								value={money(section.enrollment.totalAmount)}
							/>
							<DetailField
								label={t("admin.feriasDesportivas.detail.createdAt")}
								value={formatDateTime(section.enrollment.createdAt)}
							/>
						</div>
					</DetailSection>

					{/* Tiers */}
					<DetailSection
						title={t("admin.feriasDesportivas.detail.sectionTiers")}
						count={section.enrollment.selectedTiers.length}
					>
						{section.enrollment.selectedTiers.length > 0 ? (
							<div className="overflow-x-auto">
								<table className="w-full text-sm">
									<thead>
										<tr className="border-b border-border text-start text-xs text-text-light">
											<th className="pb-2 pr-4">{t("admin.feriasDesportivas.detail.tierLabel")}</th>
											<th className="pb-2 pr-4">{t("admin.feriasDesportivas.detail.tierQty")}</th>
											<th className="pb-2 pr-4">{t("admin.feriasDesportivas.detail.tierPrice")}</th>
											<th className="pb-2">{t("admin.feriasDesportivas.detail.tierSubtotal")}</th>
										</tr>
									</thead>
									<tbody>
										{section.enrollment.selectedTiers.map((tier) => (
											<tr key={tier.tierId} className="border-b border-border/50">
												<td className="py-2 pr-4 text-on-surface">{tier.label}</td>
												<td className="py-2 pr-4">{tier.quantity}</td>
												<td className="py-2 pr-4">{money(tier.unitPrice)}</td>
												<td className="py-2 font-medium">
													{money(tier.unitPrice * tier.quantity)}
												</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
						) : (
							<p className="text-sm text-text-light">—</p>
						)}
					</DetailSection>

					{/* Selected Days */}
					{section.enrollment.selectedDays && section.enrollment.selectedDays.length > 0 && (
						<DetailSection
							title={t("admin.feriasDesportivas.selectedDaysTitle")}
							count={section.enrollment.selectedDays.length}
						>
							<div className="flex flex-wrap gap-1.5">
								{section.enrollment.selectedDays.map((day) => (
									<span
										key={day}
										className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
									>
										{formatDayShort(day)}
									</span>
								))}
							</div>
						</DetailSection>
					)}
				</>
			)}
		</EnrollmentDetailShell>
	);
}

/** The child's name, birth date and whether they are an ADCCA athlete, edited in a dialog. */
function ChildSection({
	enrollment,
	saveSection,
	sectionError,
	clearSectionError,
}: Readonly<SectionProps>) {
	const child = useSectionEdit({
		childName: enrollment.childName,
		childBirthDate: enrollment.childBirthDate,
		isAdccaAthlete: enrollment.isAdccaAthlete,
	});
	const sectionTitle = t("admin.feriasDesportivas.detail.sectionChild");

	return (
		<>
			<DetailSection title={sectionTitle} onEdit={child.open}>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
					<DetailField
						label={t("admin.feriasDesportivas.detail.childName")}
						value={enrollment.childName}
					/>
					<DetailField
						label={t("admin.feriasDesportivas.detail.childBirthDate")}
						value={formatDate(enrollment.childBirthDate)}
					/>
					<DetailField
						label={t("admin.feriasDesportivas.detail.isAdccaAthlete")}
						value={enrollment.isAdccaAthlete ? t("common.yes") : t("common.no")}
					/>
				</div>
			</DetailSection>
			<EditDialog
				open={child.isOpen}
				title={t("common.editSection", { section: sectionTitle.toLowerCase() })}
				dirty={child.dirty}
				error={sectionError}
				onSave={() => (child.draft ? saveSection(child.draft) : Promise.resolve(false))}
				onClose={() => {
					child.close();
					clearSectionError();
				}}
			>
				{child.draft && (
					<div className="grid grid-cols-1 gap-4">
						<Field
							label={t("admin.feriasDesportivas.detail.childName")}
							value={child.draft.childName}
							onChange={(childName) => child.draft && child.setDraft({ ...child.draft, childName })}
							required
						/>
						<Field
							label={t("admin.feriasDesportivas.detail.childBirthDate")}
							type="date"
							value={child.draft.childBirthDate}
							max={yesterdayIso()}
							onChange={(childBirthDate) =>
								child.draft && child.setDraft({ ...child.draft, childBirthDate })
							}
							required
						/>
						<CheckboxField
							label={t("admin.feriasDesportivas.detail.isAdccaAthlete")}
							checked={child.draft.isAdccaAthlete}
							onChange={(isAdccaAthlete) =>
								child.draft && child.setDraft({ ...child.draft, isAdccaAthlete })
							}
						/>
					</div>
				)}
			</EditDialog>
		</>
	);
}
