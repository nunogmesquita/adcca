import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { fetchParentById, type ParentDetail } from "@/api/admin.ts";
import type { DocumentInfo } from "@/api/documents";
import { DocumentUpload } from "@/components/DocumentUpload";
import { RELATIONS } from "@/data/constants.ts";
import { EquipmentOrdersSection } from "@/features/admin/equipment/EquipmentOrdersSection";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { DetailField } from "@/features/admin/shared/DetailField";
import { DetailSection } from "@/features/admin/shared/DetailSection";
import { t } from "@/i18n";
import { CreateParentForm } from "./CreateParentForm";
import { ParentCreditSection } from "./ParentCreditSection";
import { ParentInvoiceSection } from "./ParentInvoiceSection";
import { ParentSuspensionSection } from "./ParentSuspensionSection";

const relationLabel = (key: string) => RELATIONS.find((r) => r.key === key)?.label ?? key;

export function ParentDetailPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [detail, setDetail] = useState<ParentDetail | null>(null);
	const [loading, setLoading] = useState(true);
	const [editing, setEditing] = useState(false);
	const [expandedAthlete, setExpandedAthlete] = useState<string | null>(null);

	useEffect(() => {
		if (!id) return;
		setLoading(true);
		fetchParentById(id)
			.then(setDetail)
			.catch(() => setDetail(null))
			.finally(() => setLoading(false));
	}, [id]);

	function refreshParent() {
		if (!id) return;
		fetchParentById(id)
			.then(setDetail)
			.catch(() => {});
	}

	if (loading) return <p className="text-sm text-text-light">{t("common.loading")}</p>;
	if (!detail) {
		return (
			<div>
				<button
					type="button"
					onClick={() => navigate("/admin/encarregados-educacao")}
					className="mb-4 text-sm text-primary hover:underline cursor-pointer"
				>
					← {t("admin.parents.backToList")}
				</button>
				<p className="text-sm text-red-600">{t("admin.parents.notFound")}</p>
			</div>
		);
	}

	if (editing) {
		return (
			<CreateParentForm
				initial={detail}
				onSave={(updated) => {
					setEditing(false);
					setDetail(updated);
				}}
				onCancel={() => setEditing(false)}
			/>
		);
	}

	return (
		<AdminDetailPage
			backLabel={t("admin.parents.backToList")}
			onBack={() => navigate("/admin/encarregados-educacao")}
			title={detail.name}
			subtitle={detail.email}
			avatarInitial={detail.name.charAt(0)}
			onEdit={() => setEditing(true)}
		>
			{/* Personal Info */}
			<DetailSection title={t("admin.parents.sections.personalInfo")}>
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
					<DetailField label="Nome" value={detail.name} />
					<DetailField label="Email" value={detail.email} />
					<DetailField label="Contacto" value={detail.phone ?? "—"} />
					<DetailField label="NIF" value={detail.nif ?? "—"} />
					<DetailField label="CC" value={detail.cc ?? "—"} />
					<DetailField
						label="Validade do CC"
						value={
							detail.ccValidity ? new Date(detail.ccValidity).toLocaleDateString("pt-PT") : "—"
						}
					/>
					<DetailField label="Parentesco" value={relationLabel(detail.relation)} />
					<DetailField
						label="Consentimento WhatsApp"
						value={detail.whatsAppConsent ? "Sim" : "Não"}
					/>
					<DetailField
						label="Registado em"
						value={new Date(detail.createdAt).toLocaleDateString("pt-PT")}
					/>
				</div>
			</DetailSection>

			{/* Athletes */}
			<DetailSection title={t("admin.parents.sections.athletes")} count={detail.athletes.length}>
				{detail.athletes.length === 0 ? (
					<p className="text-sm text-text-light">{t("admin.parents.detail.noAthletes")}</p>
				) : (
					<div className="space-y-2">
						{detail.athletes.map((a) => (
							<div key={a.id} className="rounded-lg border border-border bg-white overflow-hidden">
								<div className="flex items-center justify-between px-4 py-3 hover:bg-bg-light">
									<button
										type="button"
										onClick={() => navigate(`/admin/atletas/${a.id}`)}
										className="text-sm font-medium text-primary hover:underline cursor-pointer text-left"
									>
										{a.name}
									</button>
									<div className="flex items-center gap-3">
										<span className="text-xs text-text-light">
											{a.activeSports.join(", ") || "—"}
										</span>
										<span className="text-sm font-semibold text-gray-800">
											{a.totalMonthlyFee != null ? `${a.totalMonthlyFee.toFixed(2)} EUR/mês` : "—"}
										</span>
										{a.hasAthleteOverride && (
											<span className="rounded bg-purple-100 px-1.5 py-0.5 text-xs font-medium text-purple-700">
												{t("admin.parents.detail.fixed")}
											</span>
										)}
										<button
											type="button"
											onClick={() => setExpandedAthlete(expandedAthlete === a.id ? null : a.id)}
											className="text-xs text-text-light cursor-pointer px-1"
										>
											{expandedAthlete === a.id ? "▲" : "▼"}
										</button>
									</div>
								</div>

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
														className="rounded border border-border/50 bg-white p-3"
													>
														<div className="flex items-center justify-between mb-1">
															<span className="text-xs font-semibold text-gray-700">
																{ef.sport} — {ef.level}
															</span>
															<div className="flex items-center gap-2">
																<span className="text-xs font-semibold text-gray-800">
																	{ef.monthlyFee.toFixed(2)} EUR
																</span>
																{ef.isOverridden && (
																	<span className="rounded bg-purple-100 px-1.5 py-0.5 text-xs text-purple-700">
																		{t("admin.parents.detail.fixed")}
																	</span>
																)}
															</div>
														</div>
														{ef.isOverridden ? (
															<p className="text-xs text-purple-600">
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
																	<span>{ef.basePrice.toFixed(2)} EUR</span>
																</div>
																{ef.discounts.map((d) => (
																	<div
																		key={d.label}
																		className="flex justify-between text-xs text-green-700"
																	>
																		<span>
																			{d.label} ({d.percentage}%)
																		</span>
																		<span>-{d.amount.toFixed(2)} EUR</span>
																	</div>
																))}
															</div>
														)}
													</div>
												))}
												<div className="flex justify-between text-sm font-semibold border-t border-border/50 pt-2">
													<span className="text-gray-700">
														{t("admin.parents.detail.totalLabel", { name: a.name })}
													</span>
													<span className="text-gray-800">
														{a.totalMonthlyFee != null
															? `${a.totalMonthlyFee.toFixed(2)} EUR/mês`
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
			</DetailSection>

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
				<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
				</div>
			</DetailSection>
		</AdminDetailPage>
	);
}
