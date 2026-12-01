import { useMemo } from "react";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { ConsentCheckbox, FieldGroup, FormStep, NavButtons } from "@/components/form";
import { t } from "@/i18n";
import { formatDate, formatDayShort } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { FeriasSiblingsEditor } from "../components/FeriasSiblingsEditor";
import { feriasPricing } from "../feriasPricing";
import {
	bestDiscount,
	type FeriasSiblingDraft,
	repeatedSiblings,
	siblingReady,
} from "../siblingDrafts";

const NO_SIBLINGS: FeriasSiblingDraft[] = [];

interface StepFeriasSummaryProps {
	childName: string;
	childBirthDate: string;
	/** Empty for an existing athlete, whose NIF is on their record. */
	childNif: string;
	isAdccaAthlete: boolean;
	parentName: string;
	parentEmail: string;
	edition: FeriasDesportivasEdition | null;
	selectedDays: string[];
	observations: string;
	setObservations: (v: string) => void;
	healthFit: boolean;
	setHealthFit: (v: boolean) => void;
	healthNoContraindication: boolean;
	setHealthNoContraindication: (v: boolean) => void;
	/** The family has another child booked in the edition (only when it offers a sibling discount). */
	siblingDiscount?: boolean;
	setSiblingDiscount?: (v: boolean) => void;
	/** A new child said to be an educator's: the bigger of that and the sibling discount applies. */
	educatorChild?: boolean;
	/** Brothers and sisters signed up on the same form. */
	siblings?: FeriasSiblingDraft[];
	setSiblings?: (siblings: FeriasSiblingDraft[]) => void;
	submitting: boolean;
	submitError: string | null;
	onBack: () => void;
	onSubmit: () => void;
}

export function StepFeriasSummary({
	childName,
	childBirthDate,
	childNif,
	isAdccaAthlete,
	parentName,
	parentEmail,
	edition,
	selectedDays,
	observations,
	setObservations,
	healthFit,
	setHealthFit,
	healthNoContraindication,
	setHealthNoContraindication,
	siblingDiscount = false,
	setSiblingDiscount,
	educatorChild = false,
	siblings = NO_SIBLINGS,
	setSiblings,
	submitting,
	submitError,
	onBack,
	onSubmit,
}: Readonly<StepFeriasSummaryProps>) {
	const siblingPercent = edition?.siblingDiscountPercent ?? null;
	const repeated = useMemo(
		() => repeatedSiblings({ childName, childBirthDate, childNif }, siblings),
		[childName, childBirthDate, childNif, siblings],
	);
	const educatorPercent = educatorChild ? (edition?.educatorDiscountPercent ?? null) : null;
	// Siblings on the form count as siblings: the first child gets the sibling discount too.
	const withSibling = siblingDiscount || siblings.length > 0;
	const appliedPercent =
		Math.max(withSibling ? (siblingPercent ?? 0) : 0, educatorPercent ?? 0) || null;
	const appliedIsEducator = appliedPercent != null && appliedPercent === educatorPercent;
	const pricing = useMemo(
		() =>
			edition
				? feriasPricing(edition, selectedDays, isAdccaAthlete, appliedPercent)
				: {
						total: 0,
						fullWeeks: 0,
						individualDays: 0,
						dayPrice: 0,
						weekPrice: 0,
						fullEdition: false,
						discount: 0,
					},
		[edition, selectedDays, isAdccaAthlete, appliedPercent],
	);

	return (
		<FormStep title={t("ferias.stepSummary.title")}>
			<div className="space-y-3 border border-outline bg-surface p-4">
				<SummaryRow label={t("ferias.stepSummary.child")} value={childName} />
				<SummaryRow label={t("ferias.stepSummary.birthDate")} value={formatDate(childBirthDate)} />
				{childNif && <SummaryRow label={t("ferias.stepSummary.nif")} value={childNif} />}
				<SummaryRow
					label={t("ferias.stepSummary.adccaAthlete")}
					value={isAdccaAthlete ? t("common.yes") : t("common.no")}
				/>
				<SummaryRow
					label={t("ferias.stepSummary.guardian")}
					value={parentName ? `${parentName} (${parentEmail})` : "-"}
				/>
				<SummaryRow label={t("ferias.stepSummary.edition")} value={edition?.name ?? ""} />

				<div className="border-t border-outline pt-3">
					<p className="text-xs font-semibold text-on-surface-variant uppercase mb-2">
						{t("ferias.stepSummary.selectedDays")} ({selectedDays.length})
					</p>
					<div className="flex flex-wrap gap-1.5 mb-3">
						{selectedDays.map((day) => (
							<span
								key={day}
								className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
							>
								{formatDayShort(day)}
							</span>
						))}
					</div>

					{pricing.fullEdition && (
						<div className="flex justify-between text-sm">
							<span>{t("ferias.stepDaySelect.fullEdition")}</span>
							<span>{money(pricing.total)}</span>
						</div>
					)}
					{pricing.fullWeeks > 0 && (
						<div className="flex justify-between text-sm">
							<span>
								{t("ferias.stepDaySelect.fullWeeks", { count: String(pricing.fullWeeks) })}
							</span>
							<span>{money(pricing.fullWeeks * (pricing.weekPrice ?? 0))}</span>
						</div>
					)}
					{pricing.individualDays > 0 && (
						<div className="flex justify-between text-sm">
							<span>
								{t("ferias.stepDaySelect.individualDays", {
									count: String(pricing.individualDays),
								})}
							</span>
							<span>{money(pricing.individualDays * pricing.dayPrice)}</span>
						</div>
					)}
				</div>

				{pricing.discount > 0 && (
					<div className="flex justify-between text-sm">
						<span>
							{appliedIsEducator
								? t("ferias.stepSummary.educatorDiscountLine", { percent: String(appliedPercent) })
								: t("ferias.stepSummary.siblingDiscountLine", { percent: String(appliedPercent) })}
						</span>
						<span>−{money(pricing.discount)}</span>
					</div>
				)}

				<div className="border-t border-outline pt-3 flex justify-between text-base font-semibold">
					<span>{t("ferias.stepSummary.totalLabel")}</span>
					<span>{money(pricing.total)}</span>
				</div>
			</div>

			{edition && setSiblings && (
				<FeriasSiblingsEditor
					edition={edition}
					siblings={siblings}
					setSiblings={setSiblings}
					defaultDays={selectedDays}
					repeated={repeated}
				/>
			)}

			{edition && siblings.length > 0 && (
				<div className="flex justify-between border-t border-outline pt-3 text-base font-semibold">
					<span>{t("ferias.siblings.familyTotal")}</span>
					<span>
						{money(
							pricing.total +
								siblings.reduce(
									(sum, s) =>
										sum +
										feriasPricing(
											edition,
											s.selectedDays,
											false,
											bestDiscount(edition, true, s.educatorChild === true),
										).total,
									0,
								),
						)}
					</span>
				</div>
			)}

			{siblingPercent != null && setSiblingDiscount && siblings.length === 0 && (
				<ConsentCheckbox checked={siblingDiscount} onChange={setSiblingDiscount}>
					{t("ferias.stepSummary.siblingDiscount", { percent: String(siblingPercent) })}
				</ConsentCheckbox>
			)}

			<FieldGroup legend={t("ferias.stepSummary.declarations")}>
				{siblings.length > 0 && (
					<p className="text-xs text-text-muted">{t("ferias.siblings.declarationsAll")}</p>
				)}
				<ConsentCheckbox checked={healthFit} onChange={setHealthFit}>
					{t("ferias.stepSummary.healthFit")}
				</ConsentCheckbox>
				<ConsentCheckbox checked={healthNoContraindication} onChange={setHealthNoContraindication}>
					{t("ferias.stepSummary.healthNoContraindication")}
				</ConsentCheckbox>
			</FieldGroup>

			<div>
				<label className="text-xs font-medium text-text-muted block mb-1">
					<span>
						{t("common.observations")} ({t("common.optional")})
					</span>
					<textarea
						maxLength={2000}
						value={observations}
						onChange={(e) => setObservations(e.target.value)}
						rows={3}
						className="form-input mt-1 resize-y font-normal"
					/>
				</label>
			</div>

			{submitError && (
				<p role="alert" className="text-body-sm text-status-danger-text">
					{submitError}
				</p>
			)}

			<NavButtons
				onBack={onBack}
				onNext={onSubmit}
				loading={submitting}
				loadingText={t("ferias.stepSummary.submitting")}
				canProceed={
					healthFit &&
					healthNoContraindication &&
					(edition == null || siblings.every((s) => siblingReady(s, edition))) &&
					repeated.size === 0
				}
				nextLabel={t("ferias.stepSummary.submitButton")}
			/>
		</FormStep>
	);
}

function SummaryRow({ label, value }: Readonly<{ label: string; value: string }>) {
	return (
		<div className="flex justify-between text-sm">
			<span className="text-text-muted">{label}</span>
			<span className="text-on-surface font-medium">{value}</span>
		</div>
	);
}
