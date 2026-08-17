import type React from "react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import {
	createFeriasEdition,
	deleteFeriasEdition,
	fetchAdminFeriasEdition,
	updateFeriasEdition,
} from "@/api/adminFeriasDesportivas";
import type { DailyProgramInput } from "@/api/adminFeriasDesportivas";
import {
	FERIAS_TYPE_LABELS,
	FERIAS_TYPES,
	type FeriasDesportivasType,
} from "@/api/feriasDesportivas";
import { Field, FormSection, SelectField } from "@/components/form";
import { Button, ConfirmDialog } from "@/components/ui";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { t } from "@/i18n";

/**
 * Returns all weekdays (Mon-Fri) between startDate and endDate inclusive.
 */
function getWeekdaysInRange(startDate: string, endDate: string): string[] {
	if (!startDate || !endDate) return [];
	const start = new Date(startDate);
	const end = new Date(endDate);
	const days: string[] = [];
	const current = new Date(start);
	while (current <= end) {
		const dow = current.getDay();
		if (dow >= 1 && dow <= 5) {
			days.push(current.toISOString().slice(0, 10));
		}
		current.setDate(current.getDate() + 1);
	}
	return days;
}

function formatDateLabel(dateStr: string): string {
	const date = new Date(dateStr);
	const weekday = date.toLocaleDateString("pt-PT", { weekday: "short" });
	const day = date.getDate();
	const month = date.toLocaleDateString("pt-PT", { month: "short" });
	return `${weekday}, ${day} ${month}`;
}

export function FeriasEditionForm() {
	const navigate = useNavigate();
	const { id } = useParams<{ id: string }>();
	const [searchParams] = useSearchParams();
	const isEdit = !!id;

	// Form state
	const [type, setType] = useState<string>(searchParams.get("type") ?? "SUMMER");
	const [season, setSeason] = useState(searchParams.get("season") ?? "");
	const [startDate, setStartDate] = useState("");
	const [endDate, setEndDate] = useState("");
	const [maxCapacity, setMaxCapacity] = useState("");
	const [observations, setObservations] = useState("");

	// Pricing
	const [pricePerDayAthlete, setPricePerDayAthlete] = useState("");
	const [pricePerDayNonAthlete, setPricePerDayNonAthlete] = useState("");
	const [pricePerWeekAthlete, setPricePerWeekAthlete] = useState("");
	const [pricePerWeekNonAthlete, setPricePerWeekNonAthlete] = useState("");

	// Daily programs
	const [dailyPrograms, setDailyPrograms] = useState<Record<string, string>>({});

	const [loading, setLoading] = useState(false);
	const [loadingData, setLoadingData] = useState(isEdit);
	const [error, setError] = useState<string | null>(null);
	const [showDelete, setShowDelete] = useState(false);

	// Compute weekdays in the date range
	const weekdays = useMemo(() => getWeekdaysInRange(startDate, endDate), [startDate, endDate]);

	// Initialize daily programs when date range changes (only for new entries)
	useEffect(() => {
		if (!isEdit) {
			setDailyPrograms((prev) => {
				const updated = { ...prev };
				for (const day of weekdays) {
					if (!(day in updated)) {
						updated[day] = "";
					}
				}
				// Remove days outside range
				for (const key of Object.keys(updated)) {
					if (!weekdays.includes(key)) {
						delete updated[key];
					}
				}
				return updated;
			});
		}
	}, [weekdays, isEdit]);

	// Load existing edition for edit mode
	useEffect(() => {
		if (!id) return;
		setLoadingData(true);
		fetchAdminFeriasEdition(id)
			.then((edition) => {
				setType(edition.type);
				setSeason(edition.season);
				setStartDate(edition.startDate);
				setEndDate(edition.endDate);
				setMaxCapacity(edition.maxCapacity?.toString() ?? "");
				setObservations(edition.observations ?? "");
				setPricePerDayAthlete(edition.pricePerDayAthlete?.toString() ?? "");
				setPricePerDayNonAthlete(edition.pricePerDayNonAthlete?.toString() ?? "");
				setPricePerWeekAthlete(edition.pricePerWeekAthlete?.toString() ?? "");
				setPricePerWeekNonAthlete(edition.pricePerWeekNonAthlete?.toString() ?? "");

				// Load daily programs
				const programs: Record<string, string> = {};
				for (const dp of edition.dailyPrograms ?? []) {
					programs[dp.date] = dp.programName ?? "";
				}
				setDailyPrograms(programs);
			})
			.catch((err) => setError(err.message))
			.finally(() => setLoadingData(false));
	}, [id]);

	function updateDailyProgram(date: string, value: string) {
		setDailyPrograms((prev) => ({ ...prev, [date]: value }));
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setLoading(true);
		setError(null);

		const derivedName = `Férias Desportivas ${FERIAS_TYPE_LABELS[type as FeriasDesportivasType]} ${season}`;

		// Build daily programs payload
		const programsPayload: DailyProgramInput[] = weekdays.map((date) => ({
			date,
			programName: dailyPrograms[date]?.trim() || null,
		}));

		try {
			if (isEdit && id) {
				await updateFeriasEdition(id, {
					name: derivedName,
					startDate,
					endDate,
					season,
					observations: observations || undefined,
					maxCapacity: maxCapacity ? Number(maxCapacity) : undefined,
					pricePerDayAthlete: pricePerDayAthlete ? Number(pricePerDayAthlete) : undefined,
					pricePerDayNonAthlete: pricePerDayNonAthlete
						? Number(pricePerDayNonAthlete)
						: undefined,
					pricePerWeekAthlete: pricePerWeekAthlete ? Number(pricePerWeekAthlete) : undefined,
					pricePerWeekNonAthlete: pricePerWeekNonAthlete
						? Number(pricePerWeekNonAthlete)
						: undefined,
					dailyPrograms: programsPayload,
				});
			} else {
				await createFeriasEdition({
					name: derivedName,
					type,
					startDate,
					endDate,
					season,
					observations: observations || undefined,
					maxCapacity: maxCapacity ? Number(maxCapacity) : undefined,
					pricePerDayAthlete: pricePerDayAthlete ? Number(pricePerDayAthlete) : undefined,
					pricePerDayNonAthlete: pricePerDayNonAthlete
						? Number(pricePerDayNonAthlete)
						: undefined,
					pricePerWeekAthlete: pricePerWeekAthlete ? Number(pricePerWeekAthlete) : undefined,
					pricePerWeekNonAthlete: pricePerWeekNonAthlete
						? Number(pricePerWeekNonAthlete)
						: undefined,
					dailyPrograms: programsPayload,
				});
			}
			navigate("/admin/ferias-desportivas");
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: isEdit ? "guardar" : "criar" }),
			);
		} finally {
			setLoading(false);
		}
	}

	async function handleDelete() {
		if (!id) return;
		try {
			await deleteFeriasEdition(id);
			navigate("/admin/ferias-desportivas");
		} catch (err) {
			setError(
				err instanceof Error ? err.message : t("common.errorGeneric", { action: "eliminar" }),
			);
		}
	}

	if (loadingData) {
		return (
			<div className="max-w-4xl">
				<p className="text-sm text-text-light">{t("common.loading")}</p>
			</div>
		);
	}

	const typeOptions = FERIAS_TYPES.map((ft) => ({
		value: ft,
		label: FERIAS_TYPE_LABELS[ft as FeriasDesportivasType],
	}));

	return (
		<>
			<AdminEntityForm
				title={
					isEdit
						? t("admin.feriasDesportivas.editionForm.editTitle")
						: t("admin.feriasDesportivas.editionForm.createTitle")
				}
				backLabel={t("admin.feriasDesportivas.editionForm.backLabel")}
				onBack={() => navigate("/admin/ferias-desportivas")}
				onSubmit={handleSubmit}
				submitLabel={
					isEdit
						? t("admin.feriasDesportivas.editionForm.submitEdit")
						: t("admin.feriasDesportivas.editionForm.submitCreate")
				}
				loading={loading}
				error={error}
			>
				<FormSection title={t("admin.feriasDesportivas.editionForm.sectionDetails")}>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{!isEdit && (
							<SelectField
								label={t("admin.feriasDesportivas.editionForm.type")}
								value={type}
								options={typeOptions}
								onChange={setType}
								required
							/>
						)}
						<Field
							label={t("admin.feriasDesportivas.editionForm.season")}
							value={season}
							onChange={setSeason}
							required
						/>
						<Field
							label={t("admin.feriasDesportivas.editionForm.startDate")}
							value={startDate}
							type="date"
							onChange={setStartDate}
							required
						/>
						<Field
							label={t("admin.feriasDesportivas.editionForm.endDate")}
							value={endDate}
							type="date"
							onChange={setEndDate}
							required
						/>
						<div>
							<Field
								label={t("admin.feriasDesportivas.editionForm.maxCapacity")}
								value={maxCapacity}
								type="number"
								onChange={setMaxCapacity}
							/>
							<p className="mt-1 text-xs text-text-light">
								{t("admin.feriasDesportivas.editionForm.maxCapacityHint")}
							</p>
						</div>
					</div>
					<div className="mt-4">
						<Field
							label={t("admin.feriasDesportivas.editionForm.observations")}
							value={observations}
							onChange={setObservations}
						/>
					</div>
				</FormSection>

				{/* Pricing */}
				<FormSection title="Preços">
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<Field
							label="Preço por dia (atleta)"
							value={pricePerDayAthlete}
							type="number"
							onChange={setPricePerDayAthlete}
							required
						/>
						<Field
							label="Preço por dia (não-atleta)"
							value={pricePerDayNonAthlete}
							type="number"
							onChange={setPricePerDayNonAthlete}
							required
						/>
						<Field
							label="Preço por semana (atleta)"
							value={pricePerWeekAthlete}
							type="number"
							onChange={setPricePerWeekAthlete}
							required
						/>
						<Field
							label="Preço por semana (não-atleta)"
							value={pricePerWeekNonAthlete}
							type="number"
							onChange={setPricePerWeekNonAthlete}
							required
						/>
					</div>
					<p className="mt-2 text-xs text-text-light">
						Se todas as 5 dias úteis de uma semana forem selecionados, aplica-se o preço semanal
						(mais económico). Caso contrário, aplica-se o preço diário por cada dia individual.
					</p>
				</FormSection>

				{/* Daily Programs */}
				{weekdays.length > 0 && (
					<FormSection title="Programa Diário">
						<p className="mb-3 text-xs text-text-light">
							Indique a atividade para cada dia. Deixe em branco para "Por definir".
						</p>
						<div className="space-y-2">
							{weekdays.map((date) => (
								<div key={date} className="flex items-center gap-3">
									<span className="w-32 shrink-0 text-sm font-medium text-gray-700">
										{formatDateLabel(date)}
									</span>
									<input
										type="text"
										value={dailyPrograms[date] ?? ""}
										onChange={(e) => updateDailyProgram(date, e.target.value)}
										placeholder="Por definir"
										className="flex-1 rounded border border-border px-3 py-1.5 text-sm placeholder:text-gray-400 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
									/>
								</div>
							))}
						</div>
					</FormSection>
				)}

				{/* Delete button for edit mode */}
				{isEdit && (
					<div className="border-t border-border pt-6">
						<Button variant="danger" onClick={() => setShowDelete(true)}>
							{t("common.delete")}
						</Button>
					</div>
				)}
			</AdminEntityForm>

			{showDelete && (
				<ConfirmDialog
					open={showDelete}
					title={t("admin.feriasDesportivas.editionForm.deleteTitle")}
					message={t("admin.feriasDesportivas.editionForm.deleteMessage")}
					confirmLabel={t("admin.feriasDesportivas.editionForm.deleteConfirm")}
					variant="danger"
					onConfirm={handleDelete}
					onCancel={() => setShowDelete(false)}
				/>
			)}
		</>
	);
}
