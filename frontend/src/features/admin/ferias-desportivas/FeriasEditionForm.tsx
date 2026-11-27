import type React from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import type { DailyProgramInput } from "@/api/adminFeriasDesportivas";
import {
	createFeriasEdition,
	deleteFeriasEdition,
	deleteFeriasPoster,
	fetchAdminFeriasEdition,
	fetchFeriasHolidays,
	updateFeriasEdition,
	uploadFeriasPoster,
} from "@/api/adminFeriasDesportivas";
import {
	FERIAS_TYPE_LABELS,
	FERIAS_TYPES,
	type FeriasDesportivasType,
	type Holiday,
} from "@/api/feriasDesportivas";
import { fetchSeasons } from "@/api/seasons";
import { CheckboxField, Field, FileField, FormSection, SelectField } from "@/components/form";
import { Button, ConfirmDialog, LoadingState } from "@/components/ui";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { useFormPersistence } from "@/hooks/useFormPersistence";
import { t } from "@/i18n";
import { formatDayLabel, getWeekdaysInRange } from "@/utils/dateUtils";

const DRAFT_KEY = "adcca:ferias-edition-draft";

/** Everything typed into the edition form, kept as a draft until the edition is saved. */
interface EditionDraft {
	type: string;
	season: string;
	startDate: string;
	endDate: string;
	maxCapacity: string;
	waitlistEnabled: boolean;
	observations: string;
	pricePerDayAthlete: string;
	pricePerDayNonAthlete: string;
	pricePerWeekAthlete: string;
	pricePerWeekNonAthlete: string;
	pricePerEditionAthlete: string;
	pricePerEditionNonAthlete: string;
	dailyPrograms: Record<string, string>;
	closedDays?: string[];
	siblingDiscountPercent?: string;
	educatorDiscountPercent?: string;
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
	const [waitlistEnabled, setWaitlistEnabled] = useState(false);
	const [observations, setObservations] = useState("");

	// Pricing
	const [pricePerDayAthlete, setPricePerDayAthlete] = useState("");
	const [pricePerDayNonAthlete, setPricePerDayNonAthlete] = useState("");
	const [pricePerWeekAthlete, setPricePerWeekAthlete] = useState("");
	const [pricePerWeekNonAthlete, setPricePerWeekNonAthlete] = useState("");
	const [pricePerEditionAthlete, setPricePerEditionAthlete] = useState("");
	const [pricePerEditionNonAthlete, setPricePerEditionNonAthlete] = useState("");
	// Sibling discount: off when empty
	const [siblingDiscountOn, setSiblingDiscountOn] = useState(false);
	const [siblingDiscountPercent, setSiblingDiscountPercent] = useState("");
	const [educatorDiscountOn, setEducatorDiscountOn] = useState(false);
	const [educatorDiscountPercent, setEducatorDiscountPercent] = useState("");

	// Daily programs, the days the club closes, and the national holidays in the dates
	const [dailyPrograms, setDailyPrograms] = useState<Record<string, string>>({});
	const [closedDays, setClosedDays] = useState<string[]>([]);
	const [holidays, setHolidays] = useState<Holiday[]>([]);

	// A new edition is kept as a draft in this browser tab, so a failed save, a reload or a step
	// back doesn't cost what was typed.
	const [draftRestored, setDraftRestored] = useState(false);
	const draft: EditionDraft = {
		type,
		season,
		startDate,
		endDate,
		maxCapacity,
		waitlistEnabled,
		observations,
		pricePerDayAthlete,
		pricePerDayNonAthlete,
		pricePerWeekAthlete,
		pricePerWeekNonAthlete,
		pricePerEditionAthlete,
		pricePerEditionNonAthlete,
		dailyPrograms,
		closedDays,
		siblingDiscountPercent: siblingDiscountOn ? siblingDiscountPercent : "",
		educatorDiscountPercent: educatorDiscountOn ? educatorDiscountPercent : "",
	};
	const applyDraft = useCallback((d: EditionDraft) => {
		setType(d.type);
		setSeason(d.season);
		setStartDate(d.startDate);
		setEndDate(d.endDate);
		setMaxCapacity(d.maxCapacity);
		setWaitlistEnabled(d.waitlistEnabled);
		setObservations(d.observations);
		setPricePerDayAthlete(d.pricePerDayAthlete);
		setPricePerDayNonAthlete(d.pricePerDayNonAthlete);
		setPricePerWeekAthlete(d.pricePerWeekAthlete);
		setPricePerWeekNonAthlete(d.pricePerWeekNonAthlete);
		setPricePerEditionAthlete(d.pricePerEditionAthlete);
		setPricePerEditionNonAthlete(d.pricePerEditionNonAthlete);
		setDailyPrograms(d.dailyPrograms);
		setClosedDays(d.closedDays ?? []);
		setSiblingDiscountOn(Boolean(d.siblingDiscountPercent));
		setSiblingDiscountPercent(d.siblingDiscountPercent ?? "");
		setEducatorDiscountOn(Boolean(d.educatorDiscountPercent));
		setEducatorDiscountPercent(d.educatorDiscountPercent ?? "");
		// Only worth announcing when something was actually typed (the season is pre-filled).
		setDraftRestored(
			[d.startDate, d.endDate, d.maxCapacity, d.observations, d.pricePerDayAthlete].some(Boolean),
		);
	}, []);
	const { clearPersistedState } = useFormPersistence(DRAFT_KEY, draft, applyDraft, {
		enabled: !isEdit,
	});

	function discardDraft() {
		clearPersistedState();
		window.location.reload();
	}

	// Poster (Cartaz): the file picked, the one the edition already has, and whether it was removed.
	const [posterFile, setPosterFile] = useState<File | null>(null);
	const [posterUrl, setPosterUrl] = useState<string | null>(null);
	const [posterRemoved, setPosterRemoved] = useState(false);
	const [createdEditionId, setCreatedEditionId] = useState<string | null>(null);

	const [loading, setLoading] = useState(false);
	const [loadingData, setLoadingData] = useState(isEdit);
	const [error, setError] = useState<string | null>(null);
	const [showDelete, setShowDelete] = useState(false);

	// The season is picked from the seasons that exist: a typed one that differs from the active
	// season's name would hide the edition from the public page.
	const [seasonNames, setSeasonNames] = useState<string[]>([]);
	useEffect(() => {
		fetchSeasons()
			.then((list) => setSeasonNames(list.map((s) => s.name)))
			.catch(() => setSeasonNames([]));
	}, []);
	const seasonOptions = [...new Set([...seasonNames, ...(season ? [season] : [])])].map((name) => ({
		value: name,
		label: name,
	}));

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

	// The national holidays in the dates: shown in the day list, never bookable.
	useEffect(() => {
		if (!startDate || !endDate || endDate < startDate) {
			setHolidays([]);
			return;
		}
		let cancelled = false;
		fetchFeriasHolidays(startDate, endDate)
			.then((result) => {
				if (!cancelled) setHolidays(result);
			})
			.catch(() => {
				if (!cancelled) setHolidays([]);
			});
		return () => {
			cancelled = true;
		};
	}, [startDate, endDate]);

	function toggleClosed(date: string, closed: boolean) {
		setClosedDays((prev) => (closed ? [...prev, date] : prev.filter((d) => d !== date)));
	}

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
				setWaitlistEnabled(edition.waitlistEnabled ?? false);
				setObservations(edition.observations ?? "");
				setPricePerDayAthlete(edition.pricePerDayAthlete?.toString() ?? "");
				setPricePerDayNonAthlete(edition.pricePerDayNonAthlete?.toString() ?? "");
				setPricePerWeekAthlete(edition.pricePerWeekAthlete?.toString() ?? "");
				setPricePerWeekNonAthlete(edition.pricePerWeekNonAthlete?.toString() ?? "");
				setPricePerEditionAthlete(edition.pricePerEditionAthlete?.toString() ?? "");
				setPricePerEditionNonAthlete(edition.pricePerEditionNonAthlete?.toString() ?? "");
				setSiblingDiscountOn(edition.siblingDiscountPercent != null);
				setSiblingDiscountPercent(edition.siblingDiscountPercent?.toString() ?? "");
				setEducatorDiscountOn(edition.educatorDiscountPercent != null);
				setEducatorDiscountPercent(edition.educatorDiscountPercent?.toString() ?? "");
				setPosterUrl(edition.posterUrl);

				// Load daily programs
				const programs: Record<string, string> = {};
				for (const dp of edition.dailyPrograms ?? []) {
					programs[dp.date] = dp.programName ?? "";
				}
				setDailyPrograms(programs);
				setClosedDays((edition.dailyPrograms ?? []).filter((dp) => dp.closed).map((dp) => dp.date));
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

		const derivedName = t("admin.feriasDesportivas.editionForm.derivedName", {
			type: FERIAS_TYPE_LABELS[type as FeriasDesportivasType],
			season,
		});

		// Build daily programs payload
		const programsPayload: DailyProgramInput[] = weekdays.map((date) => ({
			date,
			programName: dailyPrograms[date]?.trim() || null,
			closed: closedDays.includes(date),
		}));

		const payload = {
			name: derivedName,
			startDate,
			endDate,
			season,
			observations: observations || undefined,
			maxCapacity: maxCapacity ? Number(maxCapacity) : undefined,
			waitlistEnabled,
			pricePerDayAthlete: pricePerDayAthlete ? Number(pricePerDayAthlete) : undefined,
			pricePerDayNonAthlete: pricePerDayNonAthlete ? Number(pricePerDayNonAthlete) : undefined,
			pricePerWeekAthlete: pricePerWeekAthlete ? Number(pricePerWeekAthlete) : undefined,
			pricePerWeekNonAthlete: pricePerWeekNonAthlete ? Number(pricePerWeekNonAthlete) : undefined,
			pricePerEditionAthlete: pricePerEditionAthlete ? Number(pricePerEditionAthlete) : undefined,
			pricePerEditionNonAthlete: pricePerEditionNonAthlete
				? Number(pricePerEditionNonAthlete)
				: undefined,
			siblingDiscountPercent:
				siblingDiscountOn && siblingDiscountPercent ? Number(siblingDiscountPercent) : undefined,
			educatorDiscountPercent:
				educatorDiscountOn && educatorDiscountPercent ? Number(educatorDiscountPercent) : undefined,
			dailyPrograms: programsPayload,
		};

		try {
			// The poster is uploaded to an edition that exists, so a new edition is created first. If
			// the upload then fails, trying again updates that edition instead of creating a second.
			let editionId = id ?? createdEditionId;
			if (editionId) {
				await updateFeriasEdition(editionId, payload);
			} else {
				editionId = (await createFeriasEdition({ ...payload, type })).id;
				setCreatedEditionId(editionId);
			}
			if (posterFile) {
				await uploadFeriasPoster(editionId, posterFile);
			} else if (posterRemoved && posterUrl) {
				await deleteFeriasPoster(editionId);
			}
			clearPersistedState();
			navigate("/admin/ferias-desportivas");
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", {
							action: isEdit ? t("common.errorActions.save") : t("common.errorActions.create"),
						}),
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
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.delete") }),
			);
		}
	}

	if (loadingData) {
		return (
			<div className="max-w-4xl">
				<LoadingState />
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
				{draftRestored && !isEdit && (
					<div className="flex flex-wrap items-center justify-between gap-2 rounded border border-outline bg-surface-dim px-3 py-2 text-sm text-on-surface-variant">
						<span>{t("admin.feriasDesportivas.editionForm.draftRestored")}</span>
						<Button type="button" variant="secondary" size="sm" onClick={discardDraft}>
							{t("admin.feriasDesportivas.editionForm.draftDiscard")}
						</Button>
					</div>
				)}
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
						<SelectField
							label={t("admin.feriasDesportivas.editionForm.season")}
							value={season}
							options={seasonOptions}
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
						{/* Same layout as the field beside it (label line, then the input's height), so the
						    checkbox lines up with the input and not with the hint below it. */}
						<div className="flex flex-col gap-1.5 self-start">
							<span aria-hidden="true" className="text-label invisible">
								&nbsp;
							</span>
							<div className="flex min-h-[2.625rem] items-center [&>div]:pt-0">
								<CheckboxField
									label={t("admin.feriasDesportivas.editionForm.waitlistLabel")}
									checked={waitlistEnabled}
									onChange={setWaitlistEnabled}
								/>
							</div>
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
				<FormSection title={t("admin.feriasDesportivas.editionForm.sectionPricing")}>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<Field
							label={t("admin.feriasDesportivas.editionForm.pricePerDayAthlete")}
							value={pricePerDayAthlete}
							type="number"
							step="0.01"
							min="0"
							onChange={setPricePerDayAthlete}
							required
						/>
						<Field
							label={t("admin.feriasDesportivas.editionForm.pricePerDayNonAthlete")}
							value={pricePerDayNonAthlete}
							type="number"
							step="0.01"
							min="0"
							onChange={setPricePerDayNonAthlete}
							required
						/>
						<Field
							label={t("admin.feriasDesportivas.editionForm.pricePerWeekAthlete")}
							value={pricePerWeekAthlete}
							type="number"
							step="0.01"
							min="0"
							onChange={setPricePerWeekAthlete}
						/>
						<Field
							label={t("admin.feriasDesportivas.editionForm.pricePerWeekNonAthlete")}
							value={pricePerWeekNonAthlete}
							type="number"
							step="0.01"
							min="0"
							onChange={setPricePerWeekNonAthlete}
						/>
						<Field
							label={t("admin.feriasDesportivas.editionForm.pricePerEditionAthlete")}
							value={pricePerEditionAthlete}
							type="number"
							step="0.01"
							min="0"
							onChange={setPricePerEditionAthlete}
						/>
						<Field
							label={t("admin.feriasDesportivas.editionForm.pricePerEditionNonAthlete")}
							value={pricePerEditionNonAthlete}
							type="number"
							step="0.01"
							min="0"
							onChange={setPricePerEditionNonAthlete}
						/>
					</div>
					<p className="mt-2 text-xs text-text-light">
						{t("admin.feriasDesportivas.editionForm.pricingHint")}
					</p>
					<div className="mt-4 flex flex-wrap items-end gap-4">
						<CheckboxField
							label={t("admin.feriasDesportivas.editionForm.siblingDiscount")}
							checked={siblingDiscountOn}
							onChange={setSiblingDiscountOn}
						/>
						{siblingDiscountOn && (
							<Field
								label={t("admin.feriasDesportivas.editionForm.siblingDiscountPercent")}
								value={siblingDiscountPercent}
								type="number"
								step="1"
								min="1"
								max="100"
								onChange={setSiblingDiscountPercent}
								required
							/>
						)}
					</div>
					{siblingDiscountOn && (
						<p className="mt-1 text-xs text-text-light">
							{t("admin.feriasDesportivas.editionForm.siblingDiscountHint")}
							<div className="mt-4 flex flex-wrap items-end gap-4">
								<CheckboxField
									label={t("admin.feriasDesportivas.editionForm.educatorDiscount")}
									checked={educatorDiscountOn}
									onChange={setEducatorDiscountOn}
								/>
								{educatorDiscountOn && (
									<Field
										label={t("admin.feriasDesportivas.editionForm.educatorDiscountPercent")}
										value={educatorDiscountPercent}
										type="number"
										step="1"
										min="1"
										max="100"
										onChange={setEducatorDiscountPercent}
										required
									/>
								)}
							</div>
							{educatorDiscountOn && (
								<p className="mt-1 text-xs text-text-light">
									{t("admin.feriasDesportivas.editionForm.educatorDiscountHint")}
								</p>
							)}
						</p>
					)}
				</FormSection>

				{/* Daily Programs */}
				{weekdays.length > 0 && (
					<FormSection title={t("admin.feriasDesportivas.editionForm.sectionDailyProgram")}>
						<p className="mb-3 text-xs text-text-light">
							{t("admin.feriasDesportivas.editionForm.dailyProgramHint")}
						</p>
						<div className="space-y-2">
							{weekdays.map((date) => {
								const holiday = holidays.find((h) => h.date === date);
								const closed = closedDays.includes(date);
								return (
									<div key={date} className="flex flex-wrap items-center gap-3">
										<span className="w-32 shrink-0 text-sm font-medium text-on-surface-variant">
											{formatDayLabel(date)}
										</span>
										{holiday ? (
											<span className="flex-1 text-sm text-text-muted">
												{t("ferias.stepDaySelect.holiday", { name: holiday.name })}
											</span>
										) : (
											<>
												<input
													type="text"
													value={dailyPrograms[date] ?? ""}
													disabled={closed}
													onChange={(e) => updateDailyProgram(date, e.target.value)}
													placeholder={t(
														"admin.feriasDesportivas.editionForm.dailyProgramPlaceholder",
													)}
													aria-label={formatDayLabel(date)}
													className="form-input min-w-0 flex-1"
												/>
												<CheckboxField
													label={t("admin.feriasDesportivas.editionForm.closedDay")}
													checked={closed}
													onChange={(v) => toggleClosed(date, v)}
												/>
											</>
										)}
									</div>
								);
							})}
						</div>
					</FormSection>
				)}

				{/* After the day programs, so those show right under the dates and prices */}
				<FormSection title={t("admin.feriasDesportivas.editionForm.sectionPoster")}>
					<p className="mb-3 text-xs text-text-light">
						{t("admin.feriasDesportivas.editionForm.posterHint")}
					</p>
					<FileField
						label={t("admin.feriasDesportivas.editionForm.poster")}
						kind="image"
						file={posterFile}
						current={!posterRemoved && posterUrl ? { url: posterUrl } : null}
						onPick={(file) => {
							setPosterFile(file);
							setPosterRemoved(false);
						}}
						onRemove={() => {
							setPosterFile(null);
							setPosterRemoved(true);
						}}
						previewAlt={t("admin.feriasDesportivas.editionForm.posterPreview")}
					/>
				</FormSection>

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
