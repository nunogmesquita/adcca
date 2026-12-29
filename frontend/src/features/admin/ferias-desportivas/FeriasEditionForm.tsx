import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import {
	createFeriasEdition,
	deleteFeriasPoster,
	fetchAdminFeriasEdition,
	fetchFeriasHolidays,
	updateFeriasEdition,
	uploadFeriasPoster,
} from "@/api/adminFeriasDesportivas";
import {
	FERIAS_TYPE_LABELS,
	FERIAS_TYPES,
	type FeriasDesportivasEdition,
	type FeriasDesportivasType,
	type Holiday,
} from "@/api/feriasDesportivas";
import { fetchSeasons } from "@/api/seasons";
import { CheckboxField, Field, FileField, FormSection, SelectField } from "@/components/form";
import { PercentToggle } from "@/components/form/PercentToggle";
import { Button, LoadError, LoadingState } from "@/components/ui";
import { InfoTip } from "@/components/ui/InfoTip";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { useFormPersistence } from "@/hooks/useFormPersistence";
import { t } from "@/i18n";
import { formatDayLabel, getWeekdaysInRange } from "@/utils/dateUtils";
import { type EditionValues, EMPTY_EDITION, editionToForm, toEditionRequest } from "./editionForm";

const DRAFT_KEY = "adcca:ferias-edition-draft";

const PRICES = [
	"pricePerDayAthlete",
	"pricePerDayNonAthlete",
	"pricePerWeekAthlete",
	"pricePerWeekNonAthlete",
	"pricePerEditionAthlete",
	"pricePerEditionNonAthlete",
] as const;

/** The page that creates an edition, or edits the one in its address. */
export function FeriasEditionForm() {
	const { id } = useParams<{ id: string }>();
	const saved = useAsync(() => fetchAdminFeriasEdition(id as string), [id], Boolean(id));

	if (id && saved.status !== "ready") {
		return (
			<div className="max-w-4xl">
				{saved.status === "error" ? <LoadError onRetry={saved.reload} /> : <LoadingState />}
			</div>
		);
	}
	return <EditionForm key={id} edition={saved.data} />;
}

function EditionForm({ edition }: Readonly<{ edition: FeriasDesportivasEdition | null }>) {
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const isEdit = edition !== null;
	const [values, setValues] = useState<EditionValues>(() =>
		edition
			? editionToForm(edition)
			: {
					...EMPTY_EDITION,
					type: searchParams.get("type") ?? EMPTY_EDITION.type,
					season: searchParams.get("season") ?? "",
				},
	);
	const change = (patch: Partial<EditionValues>) => setValues((now) => ({ ...now, ...patch }));
	const { season, startDate, endDate, dailyPrograms, closedDays } = values;

	// A new edition is kept as a draft in this browser tab, so a failed save, a reload or a step
	// back doesn't cost what was typed.
	const [draftRestored, setDraftRestored] = useState(false);
	const applyDraft = useCallback((draft: EditionValues) => {
		setValues({
			...EMPTY_EDITION,
			...draft,
			// A discount ticked but still blank comes back unticked.
			siblingDiscountPercent: draft.siblingDiscountPercent || null,
			educatorDiscountPercent: draft.educatorDiscountPercent || null,
		});
		// Only worth announcing when something was actually typed (the season is pre-filled).
		setDraftRestored(
			[
				draft.startDate,
				draft.endDate,
				draft.maxCapacity,
				draft.observations,
				draft.pricePerDayAthlete,
			].some(Boolean),
		);
	}, []);
	const { clearPersistedState } = useFormPersistence(DRAFT_KEY, values, applyDraft, {
		enabled: !isEdit,
	});

	function discardDraft() {
		clearPersistedState();
		window.location.reload();
	}

	// Poster (Cartaz): the file picked, and whether the one the edition already has was removed.
	const [posterFile, setPosterFile] = useState<File | null>(null);
	const [posterRemoved, setPosterRemoved] = useState(false);
	const posterUrl = posterRemoved ? null : edition?.posterUrl;
	const [createdEditionId, setCreatedEditionId] = useState<string | null>(null);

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

	const weekdays = useMemo(() => getWeekdaysInRange(startDate, endDate), [startDate, endDate]);

	// The national holidays in the dates: shown in the day list, never bookable.
	const [holidays, setHolidays] = useState<Holiday[]>([]);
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

	const saving = useAction(
		t("common.errorGeneric", {
			action: t(isEdit ? "common.errorActions.save" : "common.errorActions.create"),
		}),
	);

	async function save() {
		// The poster is uploaded to an edition that exists, so a new edition is created first. If
		// the upload then fails, trying again updates that edition instead of creating a second.
		const request = toEditionRequest(values);
		let editionId = edition?.id ?? createdEditionId;
		if (editionId) {
			await updateFeriasEdition(editionId, request);
		} else {
			editionId = (await createFeriasEdition({ ...request, type: values.type })).id;
			setCreatedEditionId(editionId);
		}
		if (posterFile) {
			await uploadFeriasPoster(editionId, posterFile);
		} else if (posterRemoved && edition?.posterUrl) {
			await deleteFeriasPoster(editionId);
		}
		clearPersistedState();
		navigate("/admin/ferias-desportivas");
	}

	const typeOptions = FERIAS_TYPES.map((ft) => ({
		value: ft,
		label: FERIAS_TYPE_LABELS[ft as FeriasDesportivasType],
	}));

	return (
		<AdminEntityForm
			title={
				isEdit
					? t("admin.feriasDesportivas.editionForm.editTitle")
					: t("admin.feriasDesportivas.editionForm.createTitle")
			}
			backLabel={t("admin.feriasDesportivas.editionForm.backLabel")}
			onBack={() => navigate("/admin/ferias-desportivas")}
			onSubmit={(e) => {
				e.preventDefault();
				void saving.run(save);
			}}
			submitLabel={
				isEdit
					? t("admin.feriasDesportivas.editionForm.submitEdit")
					: t("admin.feriasDesportivas.editionForm.submitCreate")
			}
			loading={saving.busy}
			error={saving.error}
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
							value={values.type}
							options={typeOptions}
							onChange={(type) => change({ type })}
							required
						/>
					)}
					<SelectField
						label={t("admin.feriasDesportivas.editionForm.season")}
						value={values.season}
						options={seasonOptions}
						onChange={(season) => change({ season })}
						required
					/>
					<Field
						label={t("admin.feriasDesportivas.editionForm.startDate")}
						value={values.startDate}
						type="date"
						onChange={(startDate) => change({ startDate })}
						required
					/>
					<Field
						label={t("admin.feriasDesportivas.editionForm.endDate")}
						value={values.endDate}
						type="date"
						onChange={(endDate) => change({ endDate })}
						required
					/>
					<div>
						<Field
							label={t("admin.feriasDesportivas.editionForm.maxCapacity")}
							value={values.maxCapacity}
							type="number"
							onChange={(maxCapacity) => change({ maxCapacity })}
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
								checked={values.waitlistEnabled}
								onChange={(waitlistEnabled) => change({ waitlistEnabled })}
							/>
						</div>
					</div>
				</div>
				<div className="mt-4">
					<Field
						label={t("admin.feriasDesportivas.editionForm.observations")}
						value={values.observations}
						onChange={(observations) => change({ observations })}
					/>
				</div>
			</FormSection>

			{/* Pricing */}
			<FormSection
				title={t("admin.feriasDesportivas.editionForm.sectionPricing")}
				info={
					<InfoTip title={t("admin.feriasDesportivas.editionForm.sectionPricing")}>
						{t("admin.feriasDesportivas.editionForm.pricingHint")}
					</InfoTip>
				}
			>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					{PRICES.map((price) => (
						<Field
							key={price}
							label={t(`admin.feriasDesportivas.editionForm.${price}`)}
							value={values[price]}
							type="number"
							step="0.01"
							min="0"
							onChange={(value) => change({ [price]: value })}
							required={price.startsWith("pricePerDay")}
						/>
					))}
				</div>
				<div className="mt-4 space-y-2">
					<PercentToggle
						label={t("admin.feriasDesportivas.editionForm.siblingDiscount")}
						hint={t("admin.feriasDesportivas.editionForm.siblingDiscountHint")}
						value={values.siblingDiscountPercent}
						onChange={(siblingDiscountPercent) => change({ siblingDiscountPercent })}
					/>
					<PercentToggle
						label={t("admin.feriasDesportivas.editionForm.educatorDiscount")}
						hint={t("admin.feriasDesportivas.editionForm.educatorDiscountHint")}
						value={values.educatorDiscountPercent}
						onChange={(educatorDiscountPercent) => change({ educatorDiscountPercent })}
					/>
				</div>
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
												onChange={(e) =>
													change({ dailyPrograms: { ...dailyPrograms, [date]: e.target.value } })
												}
												placeholder={t(
													"admin.feriasDesportivas.editionForm.dailyProgramPlaceholder",
												)}
												aria-label={formatDayLabel(date)}
												className="form-input min-w-0 flex-1"
											/>
											{/* No top padding: the box sits level with the day's input. */}
											<div className="shrink-0 [&>div]:pt-0">
												<CheckboxField
													label={t("admin.feriasDesportivas.editionForm.closedDay")}
													checked={closed}
													onChange={(on) =>
														change({
															closedDays: on
																? [...closedDays, date]
																: closedDays.filter((d) => d !== date),
														})
													}
												/>
											</div>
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
					current={posterUrl ? { url: posterUrl } : null}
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
		</AdminEntityForm>
	);
}
