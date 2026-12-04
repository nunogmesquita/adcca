import { useState } from "react";
import {
	applyFeriasChange,
	billFeriasEnrollmentAgain,
	cancelFeriasEnrollment,
	decideFeriasEducator,
	deleteFeriasEnrollment,
	fetchAdminFeriasEdition,
	fetchFeriasEnrollment,
	fetchFeriasSiblingCandidates,
	linkFeriasSiblings,
	type FeriasPaymentPreview as Preview,
	previewFeriasCancel,
	previewFeriasChange,
	rejectFeriasSiblings,
	type UpdateFeriasEnrollmentRequest,
	updateFeriasEnrollment,
} from "@/api/adminFeriasDesportivas";
import type {
	FeriasDesportivasEdition,
	FeriasDesportivasEnrollmentResponse,
	FeriasSiblingRef,
} from "@/api/feriasDesportivas";
import { CheckboxField, Field } from "@/components/form";
import { ResponsiveTable } from "@/components/table/ResponsiveTable";
import {
	Alert,
	Button,
	ConfirmDialog,
	DetailSection,
	EditDialog,
	useSectionEdit,
} from "@/components/ui";
import { Badge } from "@/components/ui/Badge";
import { DetailField } from "@/components/ui/DetailField";
import { campStatus, statusLabel } from "@/components/ui/status";
import { CampBillingGap } from "@/features/admin/shared/CampBillingGap";
import {
	EnrollmentDetailShell,
	type EnrollmentSectionProps,
} from "@/features/admin/shared/EnrollmentDetailShell";
import { ParentDetailSection } from "@/features/admin/shared/ParentDetailSection";
import { FeriasDayPicker } from "@/features/ferias-desportivas/components/FeriasDayPicker";
import { t } from "@/i18n";
import { formatDate, formatDateTime, formatDayShort, formatMonth } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { validateNif, yesterdayIso } from "@/utils/validation";
import { BookingInvoices } from "./BookingInvoices";
import { FeriasPaymentPreview } from "./FeriasPaymentPreview";

const config = {
	fetchFn: fetchFeriasEnrollment,
	updateFn: updateFeriasEnrollment,
	toRequest: (e: FeriasDesportivasEnrollmentResponse): UpdateFeriasEnrollmentRequest => ({
		childName: e.childName,
		childBirthDate: e.childBirthDate,
		childNif: e.childNif ?? undefined,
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
	cancelPreview: async (id: string) => (
		<FeriasPaymentPreview preview={await previewFeriasCancel(id)} />
	),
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

					<ParentDetailSection
						title={t("admin.feriasDesportivas.detail.sectionParent")}
						nameLabel={t("admin.feriasDesportivas.detail.parentName")}
						emailLabel={t("admin.feriasDesportivas.detail.parentEmail")}
						name={section.enrollment.parentName}
						email={section.enrollment.parentEmail}
					/>

					{/* Edition + Payment */}
					<DetailSection title={t("admin.feriasDesportivas.detail.sectionPayment")}>
						<CampBillingGap
							enrollmentId={section.enrollment.id}
							billingToSettle={section.enrollment.billingToSettle}
							billAgain={billFeriasEnrollmentAgain}
							onBilled={section.replaceEnrollment}
						/>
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
								value={statusLabel("camp", campStatus(section.enrollment))}
							/>
							<DetailField
								label={t("admin.feriasDesportivas.detail.totalAmount")}
								value={money(section.enrollment.totalAmount)}
							/>
							<DetailField
								label={t("admin.feriasDesportivas.detail.paymentStatus")}
								value={t(
									`admin.feriasDesportivas.paymentStatus.${section.enrollment.paymentStatus}` as "admin.feriasDesportivas.paymentStatus.PAID",
								)}
							/>
							<DetailField
								label={t("admin.feriasDesportivas.detail.amountPaid")}
								value={money(section.enrollment.amountPaid)}
							/>
							<DetailField
								label={t("admin.feriasDesportivas.detail.amountDue")}
								value={money(section.enrollment.amountDue)}
							/>
							{section.enrollment.refundPending > 0 && (
								<DetailField
									label={t("admin.feriasDesportivas.detail.refundPending")}
									value={money(section.enrollment.refundPending)}
								/>
							)}
							<DetailField
								label={t("admin.feriasDesportivas.detail.createdAt")}
								value={formatDateTime(section.enrollment.createdAt)}
							/>
						</div>
						{/* Remounted when the amounts change, so an edit reloads the notes. */}
						<BookingInvoices
							key={`${section.enrollment.amountPaid}-${section.enrollment.amountDue}`}
							invoiceIds={section.enrollment.invoiceIds ?? []}
						/>
					</DetailSection>

					{/* Tiers */}
					<DetailSection
						title={t("admin.feriasDesportivas.detail.sectionTiers")}
						count={section.enrollment.selectedTiers.length}
					>
						{section.enrollment.selectedTiers.length > 0 ? (
							<ResponsiveTable
								rows={section.enrollment.selectedTiers}
								rowKey={(tier) => tier.tierId}
								columns={[
									{
										key: "tier",
										label: t("admin.feriasDesportivas.detail.tierLabel"),
										card: "title",
										render: (tier) => tier.label,
									},
									{
										key: "qty",
										label: t("admin.feriasDesportivas.detail.tierQty"),
										card: "subtitle",
										align: "end",
										render: (tier) => `${tier.quantity} × ${money(tier.unitPrice)}`,
									},
									{
										key: "subtotal",
										label: t("admin.feriasDesportivas.detail.tierSubtotal"),
										card: "amount",
										align: "end",
										render: (tier) => (
											<span className="font-medium tabular-nums">
												{money(tier.unitPrice * tier.quantity)}
											</span>
										),
									},
								]}
							/>
						) : (
							<p className="text-sm text-text-light">—</p>
						)}
					</DetailSection>

					<DaysSection {...section} />
					<SiblingsSection {...section} />
					<EducatorSection {...section} />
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
		childNif: enrollment.childNif ?? "",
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
						label={t("admin.feriasDesportivas.detail.childNif")}
						value={enrollment.childNif ?? "—"}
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
						<Field
							label={t("admin.feriasDesportivas.detail.childNif")}
							value={child.draft.childNif}
							onChange={(childNif) => child.draft && child.setDraft({ ...child.draft, childNif })}
							digitsOnly
							maxLength={9}
							validate={validateNif}
							errorMessage={t("enrollment.validation.invalidNif")}
						/>
					</div>
				)}
			</EditDialog>
		</>
	);
}

/**
 * The booking's days and rate. Changing them goes through a review that shows what the family pays
 * more or gets back; on confirming, the booking is repriced and the family emailed.
 */
function DaysSection({ enrollment, replaceEnrollment }: Readonly<SectionProps>) {
	const [edition, setEdition] = useState<FeriasDesportivasEdition | null>(null);
	const [days, setDays] = useState<string[]>([]);
	const [athleteRate, setAthleteRate] = useState(false);
	const [editing, setEditing] = useState(false);
	const [preview, setPreview] = useState<Preview | null>(null);
	const [error, setError] = useState<string | null>(null);
	const editable = enrollment.status !== "CANCELLED" && !enrollment.waitlisted;

	async function open() {
		setError(null);
		setDays(enrollment.selectedDays);
		setAthleteRate(enrollment.isAdccaAthlete);
		setEditing(true);
		try {
			setEdition(await fetchAdminFeriasEdition(enrollment.editionId));
		} catch (err) {
			setError(err instanceof Error ? err.message : String(err));
		}
	}

	async function review(): Promise<boolean> {
		setError(null);
		try {
			setPreview(
				await previewFeriasChange(enrollment.id, {
					selectedDays: days,
					isAdccaAthlete: athleteRate,
				}),
			);
			return true;
		} catch (err) {
			setError(err instanceof Error ? err.message : String(err));
			return false;
		}
	}

	async function confirm() {
		try {
			replaceEnrollment(
				await applyFeriasChange(enrollment.id, { selectedDays: days, isAdccaAthlete: athleteRate }),
			);
			setPreview(null);
			setEditing(false);
		} catch (err) {
			setPreview(null);
			setError(err instanceof Error ? err.message : String(err));
		}
	}

	const sectionTitle = t("admin.feriasDesportivas.detail.sectionDays");
	return (
		<>
			<DetailSection
				title={sectionTitle}
				count={enrollment.selectedDays.length}
				onEdit={editable ? open : undefined}
			>
				<div className="space-y-3">
					<DetailField
						label={t("admin.feriasDesportivas.detail.isAdccaAthlete")}
						value={enrollment.isAdccaAthlete ? t("common.yes") : t("common.no")}
					/>
					<div className="flex flex-wrap gap-1.5">
						{enrollment.selectedDays.map((day) => (
							<Badge key={day}>{formatDayShort(day)}</Badge>
						))}
					</div>
				</div>
			</DetailSection>
			<EditDialog
				open={editing && preview === null}
				title={t("admin.feriasDesportivas.detail.editDays")}
				dirty
				error={error}
				saveLabel={t("admin.feriasDesportivas.detail.reviewChange")}
				onSave={async () => {
					await review();
					return false;
				}}
				onClose={() => setEditing(false)}
			>
				<CheckboxField
					label={t("admin.feriasDesportivas.detail.rateLabel")}
					checked={athleteRate}
					onChange={setAthleteRate}
				/>
				{edition && (
					<FeriasDayPicker
						edition={edition}
						isAdccaAthlete={athleteRate}
						selectedDays={days}
						setSelectedDays={setDays}
						ownDays={enrollment.selectedDays}
						// The booking's own rates and discount apply: the review step shows the price.
						showPricing={false}
					/>
				)}
			</EditDialog>
			{preview && (
				<ConfirmDialog
					open
					title={t("admin.feriasDesportivas.detail.confirmChangeTitle")}
					message={t("admin.feriasDesportivas.detail.confirmChangeMessage", {
						count: String(days.length),
					})}
					confirmLabel={t("admin.feriasDesportivas.detail.confirmChange")}
					onConfirm={preview.fullDays.length > 0 ? () => setPreview(null) : confirm}
					onCancel={() => setPreview(null)}
				>
					<FeriasPaymentPreview preview={preview} />
				</ConfirmDialog>
			)}
		</>
	);
}

/**
 * The sibling discount: claimed on the form, then linked by the admin to the brothers and sisters
 * booked in the edition (all get the discount) or turned down (the child pays the full price).
 */
function SiblingsSection({ enrollment, replaceEnrollment }: Readonly<SectionProps>) {
	const [candidates, setCandidates] = useState<FeriasSiblingRef[] | null>(null);
	const [picked, setPicked] = useState<string[]>([]);
	const [rejecting, setRejecting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const percent = enrollment.discountPercent != null ? String(enrollment.discountPercent) : "";
	const live = enrollment.status !== "CANCELLED";
	if (
		!enrollment.siblingDiscount &&
		enrollment.siblingClaimStatus == null &&
		enrollment.siblings.length === 0
	) {
		return null;
	}

	let status = t("admin.feriasDesportivas.detail.siblingNone");
	if (enrollment.siblingClaimStatus === "REJECTED")
		status = t("admin.feriasDesportivas.detail.siblingRejected");
	else if (enrollment.siblingDiscount && enrollment.siblingClaimStatus === "LINKED")
		status = t("admin.feriasDesportivas.detail.siblingLinked", { percent });
	else if (enrollment.siblingDiscount)
		status = t("admin.feriasDesportivas.detail.siblingPending", { percent });

	async function openLink() {
		setError(null);
		setPicked([]);
		try {
			// Siblings already linked show ticked and can't be unticked here ("Retirar desconto" does that).
			setCandidates(await fetchFeriasSiblingCandidates(enrollment.id));
		} catch (err) {
			setError(err instanceof Error ? err.message : String(err));
		}
	}

	async function link(): Promise<boolean> {
		try {
			replaceEnrollment(await linkFeriasSiblings(enrollment.id, picked));
			setCandidates(null);
			return true;
		} catch (err) {
			setError(err instanceof Error ? err.message : String(err));
			return false;
		}
	}

	async function reject() {
		try {
			replaceEnrollment(await rejectFeriasSiblings(enrollment.id));
		} catch (err) {
			setError(err instanceof Error ? err.message : String(err));
		} finally {
			setRejecting(false);
		}
	}

	return (
		<>
			<DetailSection title={t("admin.feriasDesportivas.detail.sectionSiblings")}>
				<div className="space-y-3">
					<DetailField label={t("admin.feriasDesportivas.detail.siblingStatus")} value={status} />
					{enrollment.siblings.length > 0 && (
						<DetailField
							label={t("admin.feriasDesportivas.detail.linkedWith")}
							value={enrollment.siblings.map((s) => s.childName).join(", ")}
						/>
					)}
					{error && <Alert>{error}</Alert>}
					{live && (
						<div className="flex flex-wrap gap-2">
							<Button variant="outline" size="sm" onClick={openLink}>
								{t("admin.feriasDesportivas.detail.linkSiblings")}
							</Button>
							{enrollment.siblingDiscount && (
								<Button variant="danger" size="sm" onClick={() => setRejecting(true)}>
									{t("admin.feriasDesportivas.detail.rejectSiblings")}
								</Button>
							)}
						</div>
					)}
				</div>
			</DetailSection>
			<EditDialog
				open={candidates !== null}
				title={t("admin.feriasDesportivas.detail.linkSiblings")}
				dirty={picked.length > 0}
				error={error}
				saveDisabled={picked.length === 0}
				onSave={link}
				onClose={() => setCandidates(null)}
			>
				<p className="text-sm text-text-muted">
					{t("admin.feriasDesportivas.detail.linkSiblingsHint")}
				</p>
				{candidates?.length === 0 && (
					<p className="text-sm">{t("admin.feriasDesportivas.detail.noCandidates")}</p>
				)}
				{candidates?.map((c) => (
					<CheckboxField
						key={c.enrollmentId}
						label={
							c.linked
								? t("admin.feriasDesportivas.detail.alreadyLinked", {
										name: `${c.childName} (${c.parentName})`,
									})
								: `${c.childName} (${c.parentName})`
						}
						checked={c.linked === true || picked.includes(c.enrollmentId)}
						disabled={c.linked === true}
						onChange={(on) =>
							setPicked((prev) =>
								on ? [...prev, c.enrollmentId] : prev.filter((id) => id !== c.enrollmentId),
							)
						}
					/>
				))}
			</EditDialog>
			{rejecting && (
				<ConfirmDialog
					open
					title={t("admin.feriasDesportivas.detail.rejectTitle")}
					message={t("admin.feriasDesportivas.detail.rejectMessage")}
					confirmLabel={t("admin.feriasDesportivas.detail.rejectSiblings")}
					variant="danger"
					onConfirm={reject}
					onCancel={() => setRejecting(false)}
				/>
			)}
		</>
	);
}

/** A new child's "son or daughter of an educator" answer from the form, for the admin to check. */
function EducatorSection({ enrollment, replaceEnrollment }: Readonly<SectionProps>) {
	const [error, setError] = useState<string | null>(null);
	if (!enrollment.educatorClaimStatus) return null;
	const percent = String(enrollment.educatorDiscountPercent ?? "");
	const status = t(
		`admin.feriasDesportivas.detail.educator${enrollment.educatorClaimStatus}` as "admin.feriasDesportivas.detail.educatorPENDING",
		{ percent },
	);

	async function decide(confirm: boolean) {
		try {
			replaceEnrollment(await decideFeriasEducator(enrollment.id, confirm));
		} catch (err) {
			setError(err instanceof Error ? err.message : String(err));
		}
	}

	return (
		<DetailSection title={t("admin.feriasDesportivas.detail.sectionEducator")}>
			<div className="space-y-3">
				<DetailField label={t("admin.feriasDesportivas.detail.educatorStatus")} value={status} />
				{error && <Alert>{error}</Alert>}
				{enrollment.educatorClaimStatus === "PENDING" && enrollment.status !== "CANCELLED" && (
					<div className="flex flex-wrap gap-2">
						<Button variant="outline" size="sm" onClick={() => decide(true)}>
							{t("admin.feriasDesportivas.detail.educatorConfirm")}
						</Button>
						<Button variant="danger" size="sm" onClick={() => decide(false)}>
							{t("admin.feriasDesportivas.detail.educatorReject")}
						</Button>
					</div>
				)}
			</div>
		</DetailSection>
	);
}
