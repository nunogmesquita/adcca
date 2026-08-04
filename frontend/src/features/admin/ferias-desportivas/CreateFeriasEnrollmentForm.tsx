import type React from "react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { createAdminFeriasEnrollment, fetchAdminFeriasEdition } from "@/api/adminFeriasDesportivas";
import { type AthleteListItem, fetchAthletes } from "@/api/athletes";
import type { FeriasDesportivasEdition, TierSelection } from "@/api/feriasDesportivas";
import { fetchParents, type ParentListItem } from "@/api/parents";
import { CheckboxField, Field, FormSection } from "@/components/form";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { t } from "@/i18n";

export function CreateFeriasEnrollmentForm() {
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const editionId = searchParams.get("edition");

	const [edition, setEdition] = useState<FeriasDesportivasEdition | null>(null);
	const [parents, setParents] = useState<ParentListItem[]>([]);
	const [athletes, setAthletes] = useState<AthleteListItem[]>([]);

	// Form state
	const [childName, setChildName] = useState("");
	const [childBirthDate, setChildBirthDate] = useState("");
	const [isAdccaAthlete, setIsAdccaAthlete] = useState(false);
	const [selectedAthleteId, setSelectedAthleteId] = useState<string | null>(null);
	const [athleteSearch, setAthleteSearch] = useState("");
	const [selectedParentId, setSelectedParentId] = useState("");
	const [parentSearch, setParentSearch] = useState("");
	const [tierSelections, setTierSelections] = useState<TierSelection[]>([]);
	const [observations, setObservations] = useState("");

	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	// Load edition, parents, and athletes
	useEffect(() => {
		if (editionId) {
			fetchAdminFeriasEdition(editionId).then((ed) => {
				setEdition(ed);
				setTierSelections(ed.tiers.map((tier) => ({ tierId: tier.id, quantity: 0 })));
			});
		}
		fetchParents().then(setParents);
		fetchAthletes().then(setAthletes);
	}, [editionId]);

	// Filter parents by search
	const filteredParents = useMemo(() => {
		if (!parentSearch.trim()) return parents.slice(0, 10);
		const q = parentSearch.toLowerCase();
		return parents
			.filter((p) => p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q))
			.slice(0, 10);
	}, [parents, parentSearch]);

	// Filter athletes by search
	const filteredAthletes = useMemo(() => {
		if (!athleteSearch.trim()) return athletes.slice(0, 10);
		const q = athleteSearch.toLowerCase();
		return athletes
			.filter((a) => a.name.toLowerCase().includes(q) || a.parentName.toLowerCase().includes(q))
			.slice(0, 10);
	}, [athletes, athleteSearch]);

	const selectedAthlete = selectedAthleteId
		? athletes.find((a) => a.id === selectedAthleteId)
		: null;
	const selectedParent = parents.find((p) => p.id === selectedParentId);

	function handleAthleteSelect(athlete: AthleteListItem) {
		setSelectedAthleteId(athlete.id);
		setChildName(athlete.name);
		setChildBirthDate(athlete.birthDate);
		setAthleteSearch("");
		// Auto-select parent by matching parentName/parentEmail
		const matchedParent = parents.find(
			(p) => p.name === athlete.parentName || p.email === athlete.parentEmail,
		);
		if (matchedParent) {
			setSelectedParentId(matchedParent.id);
		}
	}

	function handleAthleteClear() {
		setSelectedAthleteId(null);
		setChildName("");
		setChildBirthDate("");
	}

	function handleTierChange(tierId: string, quantity: number) {
		setTierSelections((prev) =>
			prev.map((ts) => (ts.tierId === tierId ? { ...ts, quantity: Math.max(0, quantity) } : ts)),
		);
	}

	const totalPrice = useMemo(() => {
		if (!edition) return 0;
		return tierSelections.reduce((sum, ts) => {
			const tier = edition.tiers.find((t) => t.id === ts.tierId);
			if (!tier) return sum;
			const price = isAdccaAthlete ? tier.priceAthlete : tier.priceNonAthlete;
			return sum + price * ts.quantity;
		}, 0);
	}, [edition, tierSelections, isAdccaAthlete]);

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		if (!editionId || !selectedParentId) return;
		setLoading(true);
		setError(null);

		try {
			await createAdminFeriasEnrollment({
				editionId,
				parentId: selectedParentId,
				athleteId: selectedAthleteId ?? undefined,
				childName,
				childBirthDate,
				isAdccaAthlete,
				selectedTiers: tierSelections.filter((ts) => ts.quantity > 0),
				observations: observations || undefined,
			});
			navigate("/admin/ferias-desportivas");
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: "criar inscrição" }),
			);
		} finally {
			setLoading(false);
		}
	}

	if (!edition) {
		return (
			<div className="max-w-4xl">
				<p className="text-sm text-text-light">{t("common.loading")}</p>
			</div>
		);
	}

	return (
		<AdminEntityForm
			title={t("admin.feriasDesportivas.form.title")}
			subtitle={edition.name}
			backLabel={t("admin.feriasDesportivas.form.backLabel")}
			onBack={() => navigate("/admin/ferias-desportivas")}
			onSubmit={handleSubmit}
			submitLabel={t("admin.feriasDesportivas.form.submitLabel")}
			loading={loading}
			error={error}
		>
			{/* Child section */}
			<FormSection title={t("admin.feriasDesportivas.form.sectionChild")}>
				<div className="mb-4">
					<CheckboxField
						label={t("admin.feriasDesportivas.form.isAdccaAthlete")}
						checked={isAdccaAthlete}
						onChange={(v) => {
							setIsAdccaAthlete(v);
							if (!v) handleAthleteClear();
						}}
					/>
				</div>

				{isAdccaAthlete ? (
					// Athlete search mode
					selectedAthlete ? (
						<div className="flex items-center gap-3 rounded-lg border border-border bg-white px-4 py-3">
							<div className="flex-1">
								<p className="text-sm font-medium text-gray-800">{selectedAthlete.name}</p>
								<p className="text-xs text-text-light">
									{selectedAthlete.birthDate} · {selectedAthlete.parentName}
								</p>
							</div>
							<button
								type="button"
								onClick={handleAthleteClear}
								className="text-xs text-primary hover:underline cursor-pointer"
							>
								{t("common.remove")}
							</button>
						</div>
					) : (
						<div className="space-y-2">
							<input
								type="text"
								value={athleteSearch}
								onChange={(e) => setAthleteSearch(e.target.value)}
								placeholder={t("admin.feriasDesportivas.form.athleteSearch")}
								className="form-input w-full"
							/>
							{filteredAthletes.length > 0 ? (
								<div className="max-h-48 overflow-y-auto rounded-lg border border-border">
									{filteredAthletes.map((a) => (
										<button
											key={a.id}
											type="button"
											onClick={() => handleAthleteSelect(a)}
											className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-bg-light transition cursor-pointer"
										>
											<div>
												<p className="text-sm text-gray-800">{a.name}</p>
												<p className="text-xs text-text-light">
													{a.birthDate} · EE: {a.parentName}
												</p>
											</div>
										</button>
									))}
								</div>
							) : athleteSearch.trim() ? (
								<p className="text-xs text-text-light">{t("common.noResults")}</p>
							) : null}
						</div>
					)
				) : (
					// Manual child info
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<Field
							label={t("admin.feriasDesportivas.form.childName")}
							value={childName}
							onChange={setChildName}
							required
						/>
						<Field
							label={t("admin.feriasDesportivas.form.childBirthDate")}
							value={childBirthDate}
							type="date"
							onChange={setChildBirthDate}
							required
						/>
					</div>
				)}
			</FormSection>

			{/* Parent section */}
			<FormSection title={t("admin.feriasDesportivas.form.sectionParent")}>
				{selectedParent ? (
					<div className="flex items-center gap-3 rounded-lg border border-border bg-white px-4 py-3">
						<div className="flex-1">
							<p className="text-sm font-medium text-gray-800">{selectedParent.name}</p>
							<p className="text-xs text-text-light">{selectedParent.email}</p>
						</div>
						<button
							type="button"
							onClick={() => setSelectedParentId("")}
							className="text-xs text-primary hover:underline cursor-pointer"
						>
							{t("common.remove")}
						</button>
					</div>
				) : (
					<div className="space-y-2">
						<input
							type="text"
							value={parentSearch}
							onChange={(e) => setParentSearch(e.target.value)}
							placeholder={t("admin.feriasDesportivas.form.parentSearch")}
							className="form-input w-full"
						/>
						{filteredParents.length > 0 ? (
							<div className="max-h-48 overflow-y-auto rounded-lg border border-border">
								{filteredParents.map((p) => (
									<button
										key={p.id}
										type="button"
										onClick={() => {
											setSelectedParentId(p.id);
											setParentSearch("");
										}}
										className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-bg-light transition cursor-pointer"
									>
										<div>
											<p className="text-sm text-gray-800">{p.name}</p>
											<p className="text-xs text-text-light">{p.email}</p>
										</div>
									</button>
								))}
							</div>
						) : parentSearch.trim() ? (
							<p className="text-xs text-text-light">
								{t("admin.feriasDesportivas.form.parentNotFound")}
							</p>
						) : null}
					</div>
				)}
			</FormSection>

			{/* Tiers section */}
			<FormSection title={t("admin.feriasDesportivas.form.sectionTiers")}>
				<div className="space-y-3">
					{edition.tiers.map((tier) => {
						const price = isAdccaAthlete ? tier.priceAthlete : tier.priceNonAthlete;
						const selection = tierSelections.find((ts) => ts.tierId === tier.id);
						return (
							<div
								key={tier.id}
								className="flex items-center justify-between rounded-lg border border-border px-4 py-3"
							>
								<div>
									<span className="text-sm font-medium text-gray-800">{tier.label}</span>
									<span className="ml-2 text-xs text-text-light">{price.toFixed(2)} EUR</span>
								</div>
								<input
									type="number"
									min={0}
									max={10}
									value={selection?.quantity ?? 0}
									onChange={(e) => handleTierChange(tier.id, Number(e.target.value))}
									className="w-16 rounded border border-border px-2 py-1 text-center text-sm"
								/>
							</div>
						);
					})}
					{totalPrice > 0 && (
						<div className="border-t border-border pt-3 text-right text-sm font-semibold text-gray-800">
							{t("common.total")}: {totalPrice.toFixed(2)} EUR
						</div>
					)}
				</div>
			</FormSection>

			{/* Observations */}
			<FormSection title={t("admin.feriasDesportivas.form.observations")}>
				<textarea
					value={observations}
					onChange={(e) => setObservations(e.target.value)}
					className="form-input w-full"
					rows={3}
					placeholder={`${t("common.optional")}`}
				/>
			</FormSection>
		</AdminEntityForm>
	);
}
