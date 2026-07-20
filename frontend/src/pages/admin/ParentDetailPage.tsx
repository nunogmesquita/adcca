import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { fetchParentById, type ParentDetail } from "../../api/admin";
import { RELATIONS } from "../../data/constants";
import { AdminDetailPage } from "./components/AdminDetailPage";
import { CreateParentForm } from "./components/CreateParentForm";

const relationLabel = (key: string) => RELATIONS.find((r) => r.key === key)?.label ?? key;

function DetailField({ label, value }: { label: string; value: string }) {
	return (
		<div>
			<p className="text-xs text-text-light">{label}</p>
			<p className="text-sm text-gray-800">{value}</p>
		</div>
	);
}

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

	if (loading) return <p className="text-sm text-text-light">A carregar...</p>;
	if (!detail) {
		return (
			<div>
				<button
					type="button"
					onClick={() => navigate("/admin/encarregados")}
					className="mb-4 text-sm text-primary hover:underline cursor-pointer"
				>
					← Voltar à lista
				</button>
				<p className="text-sm text-red-600">Encarregado não encontrado.</p>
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
			backLabel="Voltar à lista"
			onBack={() => navigate("/admin/encarregados")}
			title={detail.name}
			subtitle={detail.email}
			avatarInitial={detail.name.charAt(0)}
			onEdit={() => setEditing(true)}
		>
			{/* Personal Info */}
			<div className="rounded-xl border border-border bg-white p-6 mb-6">
				<h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">
					Informações pessoais
				</h2>
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
					<DetailField label="Nome" value={detail.name} />
					<DetailField label="Email" value={detail.email} />
					<DetailField label="Contacto" value={detail.phone ?? "—"} />
					<DetailField label="NIF" value={detail.nif ?? "—"} />
					<DetailField label="CC" value={detail.cc ?? "—"} />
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
			</div>

			{/* Athletes */}
			<div className="rounded-xl border border-border bg-white p-6">
				<h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">
					Atletas ({detail.athletes.length})
				</h2>
				{detail.athletes.length === 0 ? (
					<p className="text-sm text-text-light">Nenhum atleta associado.</p>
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
												Fixado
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
											<p className="text-xs text-text-light">Sem inscrições ativas.</p>
										) : (
											<div className="space-y-3">
												{a.enrollmentFees.map((ef) => (
													<div
														key={ef.enrollmentId}
														className="rounded border border-border/50 bg-white p-3"
													>
														<div className="flex items-center justify-between mb-1">
															<span className="text-xs font-semibold text-gray-700">
																{ef.sport} — {ef.levelGroup}
															</span>
															<div className="flex items-center gap-2">
																<span className="text-xs font-semibold text-gray-800">
																	{ef.monthlyFee.toFixed(2)} EUR
																</span>
																{ef.isOverridden && (
																	<span className="rounded bg-purple-100 px-1.5 py-0.5 text-xs text-purple-700">
																		Fixado
																	</span>
																)}
															</div>
														</div>
														{ef.isOverridden ? (
															<p className="text-xs text-purple-600">
																Valor fixado pelo administrador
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
																	<span className="text-text-light">Base</span>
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
													<span className="text-gray-700">Total {a.name}</span>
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
			</div>
		</AdminDetailPage>
	);
}
