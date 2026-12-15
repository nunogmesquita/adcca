import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
	deleteParent,
	fetchParentById,
	type ParentDetail,
	restoreParent,
	type UpdateParentRequest,
	updateParent,
} from "@/api/admin.ts";
import { deleteParentPermanently } from "@/api/athleteLifecycle";
import type { DocumentInfo } from "@/api/documents";
import { DocumentUpload } from "@/components/DocumentUpload";
import {
	Alert,
	Avatar,
	BackLink,
	Badge,
	Button,
	ConfirmDialog,
	EditDialog,
	EmptyState,
	EntityLink,
	ICONS,
	Icon,
	LoadingState,
	showSuccess,
	TypedConfirmDialog,
	useSectionEdit,
} from "@/components/ui";
import { DetailSection } from "@/components/ui/DetailSection";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { usePanelBase, useReadOnly } from "@/contexts/ReadOnlyContext";
import { EquipmentOrdersSection } from "@/features/admin/equipment/EquipmentOrdersSection";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { useCcRenewalRequest } from "@/hooks/useCcRenewalRequest";
import { t } from "@/i18n";
import { validateIdDocument } from "@/utils/idDocuments";
import { initials } from "@/utils/initials";
import { money } from "@/utils/money";
import { shortName } from "@/utils/shortName";
import {
	validationMessages as msg,
	validateEmail,
	validateNif,
	validatePhone,
} from "@/utils/validation";
import { ArchivedAthletesList } from "./components/ArchivedAthletesList";
import { CoGuardedAthletesList } from "./components/CoGuardedAthletesList";
import { ParentCoachLinks } from "./ParentCoachLinks";
import { ParentCreditSection } from "./ParentCreditSection";
import { ParentFields } from "./ParentForm";
import { ParentInvoiceSection } from "./ParentInvoiceSection";
import { ParentSuspensionSection } from "./ParentSuspensionSection";

function buildFormFromParent(p: ParentDetail): UpdateParentRequest {
	return {
		name: p.name,
		email: p.email,
		phone: p.phone ?? undefined,
		nif: p.nif ?? undefined,
		cc: p.cc ?? undefined,
		idDocumentType: p.idDocumentType ?? "CITIZEN_CARD",
		ccValidity: p.ccValidity ?? undefined,
		relation: p.relation,
		whatsAppConsent: p.whatsAppConsent,
	};
}

export function ParentDetailPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const panelBase = usePanelBase();
	const readOnly = useReadOnly();
	const [detail, setDetail] = useState<ParentDetail | null>(null);
	const [loading, setLoading] = useState(true);
	const [editError, setEditError] = useState<string | null>(null);
	const [deleting, setDeleting] = useState(false);
	const [showDeleteDialog, setShowDeleteDialog] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [form, setForm] = useState<UpdateParentRequest | null>(null);
	const personal = useSectionEdit(form);
	const [expandedAthlete, setExpandedAthlete] = useState<string | null>(null);
	const [restoring, setRestoring] = useState(false);
	const [showEraseDialog, setShowEraseDialog] = useState(false);
	const [erasing, setErasing] = useState(false);
	const [eraseError, setEraseError] = useState<string | null>(null);
	const ccRequest = useCcRenewalRequest((emailSent) => {
		if (emailSent) showSuccess(t("admin.athletes.ccRequest.sent"));
		refreshParent();
	});

	useEffect(() => {
		if (!id) return;
		setLoading(true);
		fetchParentById(id, true)
			.then((data) => {
				setDetail(data);
				setForm(buildFormFromParent(data));
			})
			.catch(() => setDetail(null))
			.finally(() => setLoading(false));
	}, [id]);

	function refreshParent() {
		if (!id) return;
		fetchParentById(id, true)
			.then((data) => {
				setDetail(data);
				setForm(buildFormFromParent(data));
			})
			.catch(reportRequestFailure);
	}

	const documentOnFile = detail?.cc
		? { type: detail.idDocumentType ?? "CITIZEN_CARD", number: detail.cc }
		: null;

	function hasValidationErrors(draft: UpdateParentRequest): boolean {
		const checks: [string | undefined, (v: string) => boolean][] = [
			[draft.phone, validatePhone],
			[draft.email, validateEmail],
			[draft.nif, validateNif],
			[
				draft.cc,
				(v) => validateIdDocument(draft.idDocumentType ?? "CITIZEN_CARD", v, documentOnFile),
			],
		];
		return checks.some(([value, validate]) => value && !validate(value));
	}

	/** Saves the personal-data draft; the dialog closes when this resolves true. */
	async function saveDraft(draft: UpdateParentRequest | null): Promise<boolean> {
		if (!id || !draft) return false;
		if (hasValidationErrors(draft)) {
			setEditError(msg.formHasErrors);
			return false;
		}
		setEditError(null);
		try {
			const updated = await updateParent(id, draft);
			setDetail(updated);
			setForm(buildFormFromParent(updated));
			return true;
		} catch (err) {
			setEditError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.save") }),
			);
			return false;
		}
	}

	async function handleDelete() {
		if (!id) return;
		setDeleting(true);
		try {
			await deleteParent(id);
			navigate(`${panelBase}/encarregados-educacao`);
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.delete") }),
			);
			setDeleting(false);
			setShowDeleteDialog(false);
		}
	}

	async function handleErase() {
		if (!id) return;
		setErasing(true);
		setEraseError(null);
		try {
			const outcome = await deleteParentPermanently(id);
			if (outcome === "HARD_DELETED") {
				navigate(`${panelBase}/encarregados-educacao`);
			} else {
				setShowEraseDialog(false);
				refreshParent();
			}
		} catch (err) {
			setEraseError(err instanceof Error ? err.message : t("admin.parents.permanentDelete.error"));
		} finally {
			setErasing(false);
		}
	}

	async function handleRestore() {
		if (!id) return;
		setRestoring(true);
		setError(null);
		try {
			const restored = await restoreParent(id);
			setDetail(restored);
			setForm(buildFormFromParent(restored));
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.restore") }),
			);
		} finally {
			setRestoring(false);
		}
	}

	if (loading) return <LoadingState />;
	if (!detail) {
		return (
			<div>
				<BackLink onClick={() => navigate(`${panelBase}/encarregados-educacao`)} className="mb-4">
					{t("admin.parents.backToList")}
				</BackLink>
				<Alert>{t("admin.parents.notFound")}</Alert>
			</div>
		);
	}

	const isArchived = !!detail.deletedAt;
	const isErased = !!detail.anonymizedAt;

	return (
		<AdminDetailPage
			backLabel={t("admin.parents.backToList")}
			onBack={() => navigate(`${panelBase}/encarregados-educacao`)}
			title={shortName(detail.name)}
			subtitle={detail.email}
			avatarInitial={initials(detail.name)}
			onDelete={isArchived ? undefined : () => setShowDeleteDialog(true)}
			deleteLabel={t("common.archive")}
			deleteIcon="archive"
			error={error}
			menuActions={
				isArchived && !isErased
					? [
							{
								key: "restore",
								label: t("admin.parents.restore"),
								icon: "unarchive",
								disabled: restoring,
								onSelect: handleRestore,
							},
							{
								key: "erase",
								label: t("admin.parents.permanentDelete.open"),
								icon: "delete_forever",
								variant: "danger",
								onSelect: () => setShowEraseDialog(true),
							},
						]
					: []
			}
			extraActions={
				isArchived && !isErased ? (
					<>
						<Button variant="danger" onClick={() => setShowEraseDialog(true)}>
							{t("admin.parents.permanentDelete.open")}
						</Button>
						<Button onClick={handleRestore} loading={restoring} loadingText={t("common.saving")}>
							{t("admin.parents.restore")}
						</Button>
					</>
				) : undefined
			}
		>
			{isArchived && (
				<Alert tone={isErased ? "info" : "warning"} className="mb-6">
					{t(isErased ? "admin.parents.erasedBanner" : "admin.parents.archivedBanner")}
				</Alert>
			)}
			{showEraseDialog && (
				<TypedConfirmDialog
					title={t("admin.parents.permanentDelete.title", { name: detail.name })}
					confirmText={detail.name}
					confirmLabel={t("admin.parents.permanentDelete.confirm")}
					loading={erasing}
					error={eraseError}
					onConfirm={handleErase}
					onCancel={() => setShowEraseDialog(false)}
				>
					<p>{t("admin.parents.permanentDelete.body")}</p>
					<p className="font-medium text-status-danger-text">
						{t("admin.parents.permanentDelete.irreversible")}
					</p>
				</TypedConfirmDialog>
			)}

			{form && (
				<DetailSection
					title={t("admin.parents.sections.personalInfo")}
					onEdit={isArchived ? undefined : personal.open}
				>
					<ParentFields
						form={form}
						editing={false}
						onChange={setForm}
						coachChild={detail.isCoachChild}
						hideIdentity={readOnly}
					/>
				</DetailSection>
			)}
			<EditDialog
				open={personal.isOpen}
				title={t("common.editSection", {
					section: t("admin.parents.sections.personalInfo").toLowerCase(),
				})}
				dirty={personal.dirty}
				error={editError}
				maxWidth="max-w-2xl"
				onSave={() => saveDraft(personal.draft)}
				onClose={() => {
					personal.close();
					setEditError(null);
				}}
			>
				{personal.draft && (
					<ParentFields
						form={personal.draft}
						editing
						onChange={personal.setDraft}
						coachChild={detail.isCoachChild}
						inDialog
						documentOnFile={documentOnFile}
					/>
				)}
			</EditDialog>

			{!readOnly && <ParentCoachLinks parentId={detail.id} />}
			{ccRequest.dialog}

			{/* Athletes */}
			<DetailSection title={t("admin.parents.sections.athletes")} count={detail.athletes.length}>
				{detail.athletes.length === 0 && !detail.coGuardedAthletes?.length ? (
					<EmptyState variant="section" message={t("admin.parents.detail.noAthletes")} />
				) : (
					<div className="space-y-2">
						{detail.athletes.map((a) => (
							<div
								key={a.id}
								className="rounded-lg border border-border bg-surface overflow-hidden"
							>
								<div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3 hover:bg-bg-light">
									<div className="flex min-w-0 items-center gap-3">
										<Avatar initial={initials(a.name)} photoUrl={a.photoUrl} alt="" size="sm" />
										<EntityLink
											to={`${panelBase}/atletas/${a.id}`}
											className="min-w-0 text-sm font-medium text-primary"
										>
											{a.name}
										</EntityLink>
									</div>
									<div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
										<span className="text-xs text-text-light">
											{a.activeSports.join(", ") || "—"}
										</span>
										{/* Asks the parent for a new CC when the bell would (expired or expiring); on phones on its own line, last. */}
										{!readOnly && !isArchived && a.ccStatus && (
											<span className="order-last basis-full sm:order-none sm:basis-auto">
												<Button
													variant="link"
													size="sm"
													disabled={ccRequest.sendingId !== null}
													onClick={() =>
														ccRequest.ask({
															athleteId: a.id,
															athleteName: a.name,
															renewalRequestedAt: a.ccRenewalRequestedAt,
														})
													}
												>
													{a.ccRenewalRequestedAt
														? t("admin.athletes.ccRequest.resend")
														: t("admin.athletes.ccRequest.open")}
												</Button>
											</span>
										)}
										{/* Coaches are not shown what families pay. */}
										{!readOnly && (
											<>
												<span className="text-sm font-semibold text-on-surface">
													{a.totalMonthlyFee != null
														? t("admin.parents.detail.monthlyFee", {
																amount: money(a.totalMonthlyFee),
															})
														: "—"}
												</span>
												{a.hasAthleteOverride && (
													<Badge variant="navy">{t("admin.parents.detail.fixed")}</Badge>
												)}
												<button
													type="button"
													onClick={() => setExpandedAthlete(expandedAthlete === a.id ? null : a.id)}
													aria-expanded={expandedAthlete === a.id}
													aria-label={t("admin.parents.detail.feeBreakdown")}
													className="inline-flex h-8 w-8 cursor-pointer items-center justify-center text-text-light pointer-coarse:h-11 pointer-coarse:w-11"
												>
													<Icon name={expandedAthlete === a.id ? ICONS.collapse : ICONS.expand} />
												</button>
											</>
										)}
									</div>
								</div>

								{ccRequest.notice?.athleteId === a.id && (
									<p className="border-t border-border px-4 py-2 text-xs text-text-light">
										{ccRequest.notice.message}
									</p>
								)}

								{/* Expanded fee breakdown */}
								{expandedAthlete === a.id && (
									<div className="border-t border-border px-4 py-3 bg-bg-light/50">
										{a.enrollmentFees.length === 0 ? (
											<p className="text-xs text-text-light">
												{t("admin.parents.detail.noActiveEnrollments")}
											</p>
										) : (
											<div className="space-y-3">
												{a.enrollmentFees.map((ef) => (
													<div
														key={ef.enrollmentId}
														className="rounded border border-border/50 bg-surface p-3"
													>
														<div className="flex items-center justify-between mb-1">
															<span className="text-xs font-semibold text-on-surface-variant">
																{ef.sport} — {ef.level}
															</span>
															<div className="flex items-center gap-2">
																<span className="text-xs font-semibold text-on-surface">
																	{money(ef.monthlyFee)}
																</span>
																{ef.isOverridden && (
																	<Badge variant="navy">{t("admin.parents.detail.fixed")}</Badge>
																)}
															</div>
														</div>
														{ef.isOverridden ? (
															<p className="text-xs text-status-info-text">
																{t("admin.parents.detail.fixedByAdmin")}
																{ef.overrideNote && (
																	<span className="text-text-light italic">
																		{" "}
																		— {ef.overrideNote}
																	</span>
																)}
															</p>
														) : (
															<div className="space-y-0.5">
																<div className="flex justify-between text-xs">
																	<span className="text-text-light">
																		{t("admin.parents.detail.baseLabel")}
																	</span>
																	<span>{money(ef.basePrice)}</span>
																</div>
																{ef.discounts.map((d) => (
																	<div
																		key={d.label}
																		className="flex justify-between text-xs text-status-success-text"
																	>
																		<span>
																			{d.label} ({d.percentage}%)
																		</span>
																		<span>{money(-d.amount)}</span>
																	</div>
																))}
															</div>
														)}
													</div>
												))}
												<div className="flex justify-between text-sm font-semibold border-t border-border/50 pt-2">
													<span className="text-on-surface-variant">
														{t("admin.parents.detail.totalLabel", { name: a.name })}
													</span>
													<span className="text-on-surface">
														{a.totalMonthlyFee != null
															? t("admin.parents.detail.monthlyFee", {
																	amount: money(a.totalMonthlyFee),
																})
															: "—"}
													</span>
												</div>
											</div>
										)}
									</div>
								)}
							</div>
						))}
					</div>
				)}
				<CoGuardedAthletesList
					athletes={detail.coGuardedAthletes ?? []}
					athleteHref={(athleteId) => `${panelBase}/atletas/${athleteId}`}
					parentHref={(parentId) => `${panelBase}/encarregados-educacao/${parentId}`}
				/>
				<ArchivedAthletesList
					athletes={detail.archivedAthletes ?? []}
					hrefOf={(athleteId) => `${panelBase}/atletas/${athleteId}`}
				/>
			</DetailSection>

			{!readOnly && (
				<>
					{/* Invoicing */}
					<DetailSection title={t("admin.parents.sections.invoicing")}>
						<ParentInvoiceSection parentId={id as string} />
					</DetailSection>

					{/* Equipment */}
					<DetailSection title={t("admin.parents.sections.equipment")}>
						<EquipmentOrdersSection parentId={id as string} />
					</DetailSection>

					{/* Credits */}
					<DetailSection title={t("admin.parents.sections.credits")}>
						<ParentCreditSection parentId={id as string} />
					</DetailSection>

					{/* Suspensions */}
					<DetailSection title={t("admin.parents.sections.suspensions")}>
						<ParentSuspensionSection parentId={id as string} />
					</DetailSection>

					{/* Documents */}
					<DetailSection title={t("admin.parents.sections.documents")}>
						<ul className="divide-y divide-border">
							<DocumentUpload
								entityType="PARENT"
								entityId={id as string}
								docType="CITIZEN_CARD"
								label={t("admin.parents.sections.citizenCard")}
								currentDocument={
									detail.documents?.find((d) => d.docType === "CITIZEN_CARD") as
										| DocumentInfo
										| undefined
								}
								onUploadComplete={() => refreshParent()}
								onDelete={() => refreshParent()}
							/>
						</ul>
					</DetailSection>
				</>
			)}

			<ConfirmDialog
				open={showDeleteDialog}
				title={t("admin.parents.deleteTitle")}
				message={t("admin.parents.deleteMessage", { name: detail.name })}
				confirmLabel={t("common.archive")}
				loading={deleting}
				loadingText={t("common.archiving")}
				onConfirm={handleDelete}
				onCancel={() => setShowDeleteDialog(false)}
			/>
		</AdminDetailPage>
	);
}
