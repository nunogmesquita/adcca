import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { Field } from "@/components/form";
import { YesNoField } from "@/components/form/YesNoField";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { tomorrowIso } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { validateNif, yesterdayIso } from "@/utils/validation";
import { isFeriasAge } from "../feriasAge";
import { feriasPricing } from "../feriasPricing";
import { bestDiscount, type FeriasSiblingDraft, newSiblingDraft } from "../siblingDrafts";
import { FeriasDayPicker } from "./FeriasDayPicker";

interface FeriasSiblingsEditorProps {
	edition: FeriasDesportivasEdition;
	siblings: FeriasSiblingDraft[];
	setSiblings: (siblings: FeriasSiblingDraft[]) => void;
	/** The first child's days, which a new sibling starts with. */
	defaultDays: string[];
	/** Siblings that repeat a child of the form (same NIF, or same name and birth date). */
	repeated?: Set<string>;
}

/**
 * Brothers and sisters signed up on the same form: each with their own data and days. They are
 * linked as siblings (with the edition's sibling discount, if any) and paid on one payment note.
 */
export function FeriasSiblingsEditor({
	edition,
	siblings,
	setSiblings,
	defaultDays,
	repeated,
}: Readonly<FeriasSiblingsEditorProps>) {
	function update(key: string, change: Partial<FeriasSiblingDraft>) {
		setSiblings(siblings.map((s) => (s.key === key ? { ...s, ...change } : s)));
	}

	return (
		<section className="space-y-4">
			{siblings.map((sibling, index) => {
				const pricing = feriasPricing(
					edition,
					sibling.selectedDays,
					false,
					bestDiscount(edition, true, sibling.educatorChild === true),
				);
				return (
					<div key={sibling.key} className="space-y-3 border border-outline bg-surface p-4">
						<div className="flex items-center justify-between gap-2">
							<h3 className="text-sm font-semibold text-on-surface">
								{t("ferias.siblings.title", { number: String(index + 2) })}
							</h3>
							<Button
								variant="secondary"
								size="sm"
								onClick={() => setSiblings(siblings.filter((s) => s.key !== sibling.key))}
							>
								{t("ferias.siblings.remove")}
							</Button>
						</div>
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<Field
								label={t("ferias.stepChildInfo.fullName")}
								value={sibling.childName}
								onChange={(childName) => update(sibling.key, { childName })}
								required
								colSpan={2}
							/>
							<Field
								label={t("ferias.stepChildInfo.birthDate")}
								value={sibling.childBirthDate}
								type="date"
								max={yesterdayIso()}
								onChange={(childBirthDate) => update(sibling.key, { childBirthDate })}
								validate={(d) => isFeriasAge(d, edition.startDate)}
								errorMessage={t("ferias.stepChildInfo.ageOutOfRange")}
								required
							/>
							<Field
								label={t("ferias.stepChildInfo.nif")}
								value={sibling.childNif}
								onChange={(childNif) => update(sibling.key, { childNif })}
								digitsOnly
								maxLength={9}
								validate={validateNif}
								errorMessage={t("enrollment.validation.invalidNif")}
								required
							/>
						</div>
						{repeated?.has(sibling.key) && (
							<p role="alert" className="text-sm text-status-danger-text">
								{t("ferias.siblings.repeated")}
							</p>
						)}
						{edition.educatorDiscountPercent != null && (
							<YesNoField
								question={t("ferias.stepChildInfo.educatorQuestion", {
									percent: String(edition.educatorDiscountPercent),
								})}
								name={`sibling-educator-${sibling.key}`}
								value={sibling.educatorChild}
								onChange={(educatorChild) => update(sibling.key, { educatorChild })}
							/>
						)}
						<FeriasDayPicker
							edition={edition}
							isAdccaAthlete={false}
							selectedDays={sibling.selectedDays}
							setSelectedDays={(selectedDays) => update(sibling.key, { selectedDays })}
							bookableFrom={tomorrowIso()}
						/>
						{pricing.total > 0 && (
							<p className="text-sm font-medium text-on-surface">
								{t("ferias.siblings.price", { amount: money(pricing.total) })}
							</p>
						)}
					</div>
				);
			})}
			<Button
				variant="outline"
				onClick={() => setSiblings([...siblings, newSiblingDraft(defaultDays)])}
			>
				{t("ferias.siblings.add")}
			</Button>
			<p className="text-xs text-text-muted">
				{edition.siblingDiscountPercent != null
					? t("ferias.siblings.hintDiscount", { percent: String(edition.siblingDiscountPercent) })
					: t("ferias.siblings.hint")}
			</p>
		</section>
	);
}
