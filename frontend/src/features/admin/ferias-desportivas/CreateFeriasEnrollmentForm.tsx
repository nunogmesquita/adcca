import type React from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { createAdminFeriasEnrollment, fetchAdminFeriasEdition } from "@/api/adminFeriasDesportivas";
import { type AthleteListItem, fetchAthletes, filterAthletesBySearch } from "@/api/athletes";
import type { FeriasDesportivasEdition, TierSelection } from "@/api/feriasDesportivas";
import { CheckboxField, Field, FormSection } from "@/components/form";
import { Typeahead, type TypeaheadItem } from "@/components/ui";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { t } from "@/i18n";
import { toQuantity } from "@/utils/quantity";
import { yesterdayIso } from "@/utils/validation";

export function CreateFeriasEnrollmentForm() {
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const editionId = searchParams.get("edition");

	const [edition, setEdition] = useState<FeriasDesportivasEdition | null>(null);
	const [athletes, setAthletes] = useState<AthleteListItem[]>([]);

	// Form state
	const [childName, setChildName] = useState("");
	const [childBirthDate, setChildBirthDate] = useState("");
	const [isAdccaAthlete, setIsAdccaAthlete] = useState(false);
	const [selectedAthleteId, setSelectedAthleteId] = useState<string | null>(null);

	// Parent info (for non-athletes)
	const [parentName, setParentName] = useState("");
	const [parentEmail, setParentEmail] = useState("");
	const [parentPhone, setParentPhone] = useState("");

	const [tierSelections, setTierSelections] = useState<TierSelection[]>([]);
	const [observations, setObservations] = useState("");

	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	// Load edition and athletes
	useEffect(() => {
		if (editionId) {
			fetchAdminFeriasEdition(editionId).then((ed) => {
				setEdition(ed);
				setTierSelections(ed.tiers.map((tier) => ({ tierId: tier.id, quantity: 0 })));
			});
		}
		fetchAthletes().then(setAthletes);
	}, [editionId]);

	const selectedAthlete = selectedAthleteId
		? athletes.find((a) => a.id === selectedAthleteId)
		: null;

	const athleteTypeaheadValue: TypeaheadItem | null = selectedAthlete
		? {
				id: selectedAthlete.id,
				label: selectedAthlete.name,
				sublabel: `${selectedAthlete.birthDate} · EE: ${selectedAthlete.parentName}`,
			}
		: null;

	const searchAthletes = useCallback(
		async (query: string): Promise<TypeaheadItem[]> => {
			return filterAthletesBySearch(athletes, query).map((a) => ({
				id: a.id,
				label: a.name,
				sublabel: `${a.birthDate} · EE: ${a.parentName}`,
			}));
		},
		[athletes],
	);

	function handleAthleteSelect(item: TypeaheadItem) {
		const athlete = athletes.find((a) => a.id === item.id);
		if (!athlete) return;
		setSelectedAthleteId(athlete.id);
		setChildName(athlete.name);
		setChildBirthDate(athlete.birthDate);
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
		if (!editionId) return;
		setLoading(true);
		setError(null);

		try {
			await createAdminFeriasEnrollment({
				editionId,
				// For athletes, the backend resolves the parent from the athlete's linked parent
				athleteId: selectedAthleteId ?? undefined,
				childName,
				childBirthDate,
				isAdccaAthlete,
				selectedTiers: tierSelections.filter((ts) => ts.quantity > 0),
				observations: observations || undefined,
				// Parent info: for athletes it's resolved from the athlete; for non-athletes we send it
				parentName: isAdccaAthlete ? selectedAthlete?.parentName : parentName,
				parentEmail: isAdccaAthlete ? selectedAthlete?.parentEmail : parentEmail,
				parentPhone: !isAdccaAthlete && parentPhone ? parentPhone : undefined,
			});
			navigate("/admin/ferias-desportivas");
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.createEnrollment") }),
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

				{isAdccaAthlete && (
					<Typeahead
						placeholder={t("admin.feriasDesportivas.form.athleteSearch")}
						onSearch={searchAthletes}
						onSelect={handleAthleteSelect}
						value={athleteTypeaheadValue}
						onClear={handleAthleteClear}
						minChars={1}
					/>
				)}
				{!isAdccaAthlete && (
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
							max={yesterdayIso()}
							required
						/>
					</div>
				)}
			</FormSection>

			{/* Parent section - only for non-athletes */}
			{!isAdccaAthlete && (
				<FormSection title={t("admin.feriasDesportivas.form.sectionParent")}>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						<Field
							label={t("admin.feriasDesportivas.form.parentName")}
							value={parentName}
							onChange={setParentName}
							required
						/>
						<Field
							label={t("admin.feriasDesportivas.form.parentEmail")}
							value={parentEmail}
							type="email"
							onChange={setParentEmail}
							required
						/>
						<Field
							label={t("admin.feriasDesportivas.form.parentPhone")}
							value={parentPhone}
							onChange={setParentPhone}
						/>
					</div>
				</FormSection>
			)}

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
									<span className="text-sm font-medium text-on-surface">{tier.label}</span>
									<span className="ml-2 text-xs text-text-light">
										{t("common.currency.eur", { amount: price.toFixed(2) })}
									</span>
								</div>
								<input
									type="number"
									min={0}
									max={10}
									step={1}
									value={selection?.quantity ?? 0}
									onChange={(e) => handleTierChange(tier.id, toQuantity(e.target.value, 10))}
									className="w-16 rounded border border-border px-2 py-1 text-center text-sm"
								/>
							</div>
						);
					})}
					{totalPrice > 0 && (
						<div className="border-t border-border pt-3 text-right text-sm font-semibold text-on-surface">
							{t("common.total")}: {t("common.currency.eur", { amount: totalPrice.toFixed(2) })}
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
