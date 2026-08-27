import { useCallback, useState } from "react";
import {
	cancelFeriasEnrollment,
	deleteFeriasEnrollment,
	fetchFeriasEnrollment,
	updateFeriasEnrollment,
} from "@/api/adminFeriasDesportivas";
import type { FeriasDesportivasEnrollmentResponse } from "@/api/feriasDesportivas";
import { DetailField } from "@/features/admin/shared/DetailField";
import { DetailSection } from "@/features/admin/shared/DetailSection";
import { EnrollmentDetailShell } from "@/features/admin/shared/EnrollmentDetailShell";
import { statusLabel } from "@/features/admin/shared/statusLabel";
import { t } from "@/i18n";
import { formatDate, formatDateTime } from "@/utils/schoolYear";
import { yesterdayIso } from "@/utils/validation";

const config = {
	fetchFn: fetchFeriasEnrollment,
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
};

export function FeriasEnrollmentDetailPage() {
	const [editChildName, setEditChildName] = useState("");
	const [editChildBirthDate, setEditChildBirthDate] = useState("");
	const [editIsAdccaAthlete, setEditIsAdccaAthlete] = useState(false);

	const onPopulateForm = useCallback((e: FeriasDesportivasEnrollmentResponse) => {
		setEditChildName(e.childName);
		setEditChildBirthDate(e.childBirthDate);
		setEditIsAdccaAthlete(e.isAdccaAthlete);
	}, []);

	const onSave = useCallback(
		async (id: string) => {
			return updateFeriasEnrollment(id, {
				childName: editChildName,
				childBirthDate: editChildBirthDate,
				isAdccaAthlete: editIsAdccaAthlete,
			});
		},
		[editChildName, editChildBirthDate, editIsAdccaAthlete],
	);

	return (
		<EnrollmentDetailShell<FeriasDesportivasEnrollmentResponse>
			config={config}
			onPopulateForm={onPopulateForm}
			onSave={onSave}
		>
			{({ enrollment, editing, editObservations, setEditObservations }) => (
				<>
					{/* Child section */}
					<DetailSection title={t("admin.feriasDesportivas.detail.sectionChild")}>
						{editing ? (
							<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
								<div>
									<label htmlFor="editChildName" className="text-xs text-text-light">
										{t("admin.feriasDesportivas.detail.childName")}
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
										{t("admin.feriasDesportivas.detail.childBirthDate")}
									</label>
									<input
										id="editChildBirthDate"
										type="date"
										value={editChildBirthDate}
										max={yesterdayIso()}
										onChange={(e) => setEditChildBirthDate(e.target.value)}
										className="form-input mt-1 w-full"
									/>
								</div>
								<div className="flex items-center gap-2">
									<input
										type="checkbox"
										id="isAdccaAthlete"
										checked={editIsAdccaAthlete}
										onChange={(e) => setEditIsAdccaAthlete(e.target.checked)}
										className="cursor-pointer"
									/>
									<label
										htmlFor="isAdccaAthlete"
										className="text-sm text-on-surface cursor-pointer"
									>
										{t("admin.feriasDesportivas.detail.isAdccaAthlete")}
									</label>
								</div>
							</div>
						) : (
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
						)}
					</DetailSection>

					{/* Parent section */}
					<DetailSection title={t("admin.feriasDesportivas.detail.sectionParent")}>
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<DetailField
								label={t("admin.feriasDesportivas.detail.parentName")}
								value={enrollment.parentName}
							/>
							<DetailField
								label={t("admin.feriasDesportivas.detail.parentEmail")}
								value={enrollment.parentEmail}
							/>
						</div>
					</DetailSection>

					{/* Edition + Payment */}
					<DetailSection title={t("admin.feriasDesportivas.detail.sectionPayment")}>
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
							<DetailField
								label={t("admin.feriasDesportivas.detail.editionName")}
								value={enrollment.editionName}
							/>
							<DetailField
								label={t("admin.feriasDesportivas.detail.billingMonth")}
								value={enrollment.billingMonth}
							/>
							<DetailField
								label={t("admin.feriasDesportivas.detail.status")}
								value={statusLabel(enrollment.status)}
							/>
							<DetailField
								label={t("admin.feriasDesportivas.detail.totalAmount")}
								value={t("common.currency.eurSymbol", {
									amount: enrollment.totalAmount.toFixed(2),
								})}
							/>
							<DetailField
								label={t("admin.feriasDesportivas.detail.createdAt")}
								value={formatDateTime(enrollment.createdAt)}
							/>
						</div>
					</DetailSection>

					{/* Tiers */}
					<DetailSection
						title={t("admin.feriasDesportivas.detail.sectionTiers")}
						count={enrollment.selectedTiers.length}
					>
						{enrollment.selectedTiers.length > 0 ? (
							<div className="overflow-x-auto">
								<table className="w-full text-sm">
									<thead>
										<tr className="border-b border-border text-left text-xs text-text-light">
											<th className="pb-2 pr-4">{t("admin.feriasDesportivas.detail.tierLabel")}</th>
											<th className="pb-2 pr-4">{t("admin.feriasDesportivas.detail.tierQty")}</th>
											<th className="pb-2 pr-4">{t("admin.feriasDesportivas.detail.tierPrice")}</th>
											<th className="pb-2">{t("admin.feriasDesportivas.detail.tierSubtotal")}</th>
										</tr>
									</thead>
									<tbody>
										{enrollment.selectedTiers.map((tier) => (
											<tr key={tier.tierId} className="border-b border-border/50">
												<td className="py-2 pr-4 text-on-surface">{tier.label}</td>
												<td className="py-2 pr-4">{tier.quantity}</td>
												<td className="py-2 pr-4">
													{t("common.currency.eurSymbol", { amount: tier.unitPrice.toFixed(2) })}
												</td>
												<td className="py-2 font-medium">
													{t("common.currency.eurSymbol", {
														amount: (tier.unitPrice * tier.quantity).toFixed(2),
													})}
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
					{enrollment.selectedDays && enrollment.selectedDays.length > 0 && (
						<DetailSection
							title={t("admin.feriasDesportivas.selectedDaysTitle")}
							count={enrollment.selectedDays.length}
						>
							<div className="flex flex-wrap gap-1.5">
								{enrollment.selectedDays.map((day) => (
									<span
										key={day}
										className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
									>
										{new Date(day).toLocaleDateString("pt-PT", {
											weekday: "short",
											day: "numeric",
											month: "short",
										})}
									</span>
								))}
							</div>
						</DetailSection>
					)}

					{/* Observations */}
					{editing && (
						<DetailSection title={t("admin.feriasDesportivas.detail.observations")}>
							<textarea
								value={editObservations}
								onChange={(e) => setEditObservations(e.target.value)}
								className="form-input w-full"
								rows={3}
							/>
						</DetailSection>
					)}
					{!editing && enrollment.observations && (
						<DetailSection title={t("admin.feriasDesportivas.detail.observations")}>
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
