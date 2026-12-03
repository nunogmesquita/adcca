import { useEffect } from "react";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { Field } from "@/components/form";
import { YesNoField } from "@/components/form/YesNoField";
import { Alert, Button } from "@/components/ui";
import { useAthleteMatchCheck } from "@/hooks/useAthleteMatchCheck";
import { t } from "@/i18n";
import { tomorrowIso } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { validateNif, yesterdayIso } from "@/utils/validation";
import { isFeriasAge } from "../feriasAge";
import { type FeriasSiblingDraft, newSiblingDraft, siblingPricing } from "../siblingDrafts";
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
	return (
		<section className="space-y-4">
			{siblings.map((sibling, index) => (
				<SiblingCard
					key={sibling.key}
					edition={edition}
					sibling={sibling}
					number={index + 2}
					repeated={repeated?.has(sibling.key) === true}
					onChange={(change) =>
						setSiblings(siblings.map((s) => (s.key === sibling.key ? { ...s, ...change } : s)))
					}
					onRemove={() => setSiblings(siblings.filter((s) => s.key !== sibling.key))}
				/>
			))}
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

interface SiblingCardProps {
	edition: FeriasDesportivasEdition;
	sibling: FeriasSiblingDraft;
	/** Their place on the form: the first child is 1. */
	number: number;
	repeated: boolean;
	onChange: (change: Partial<FeriasSiblingDraft>) => void;
	onRemove: () => void;
}

/**
 * One brother or sister. The same athlete check as the first child's (NIF and birth date) tells
 * whether the server will book them as an athlete, so the price shown is the one charged.
 */
function SiblingCard({
	edition,
	sibling,
	number,
	repeated,
	onChange,
	onRemove,
}: Readonly<SiblingCardProps>) {
	const match = useAthleteMatchCheck({
		name: "",
		birthDate: sibling.childBirthDate,
		nif: sibling.childNif,
		cc: "",
	});
	const athlete = match != null;
	useEffect(() => {
		if ((sibling.isAdccaAthlete === true) !== athlete) onChange({ isAdccaAthlete: athlete });
	}, [athlete, sibling.isAdccaAthlete, onChange]);
	const pricing = siblingPricing(edition, { ...sibling, isAdccaAthlete: athlete });

	return (
		<div className="space-y-3 border border-outline bg-surface p-4">
			<div className="flex items-center justify-between gap-2">
				<h3 className="text-sm font-semibold text-on-surface">
					{t("ferias.siblings.title", { number: String(number) })}
				</h3>
				<Button variant="secondary" size="sm" onClick={onRemove}>
					{t("ferias.siblings.remove")}
				</Button>
			</div>
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field
					label={t("ferias.stepChildInfo.fullName")}
					value={sibling.childName}
					onChange={(childName) => onChange({ childName })}
					required
					colSpan={2}
				/>
				<Field
					label={t("ferias.stepChildInfo.birthDate")}
					value={sibling.childBirthDate}
					type="date"
					max={yesterdayIso()}
					onChange={(childBirthDate) => onChange({ childBirthDate })}
					validate={(d) => isFeriasAge(d, edition.startDate)}
					errorMessage={t("ferias.stepChildInfo.ageOutOfRange")}
					required
				/>
				<Field
					label={t("ferias.stepChildInfo.nif")}
					value={sibling.childNif}
					onChange={(childNif) => onChange({ childNif })}
					digitsOnly
					maxLength={9}
					validate={validateNif}
					errorMessage={t("enrollment.validation.invalidNif")}
					required
				/>
			</div>
			{repeated && <Alert>{t("ferias.siblings.repeated")}</Alert>}
			{edition.educatorDiscountPercent != null && !athlete && (
				<YesNoField
					question={t("ferias.stepChildInfo.educatorQuestion", {
						percent: String(edition.educatorDiscountPercent),
					})}
					name={`sibling-educator-${sibling.key}`}
					value={sibling.educatorChild}
					onChange={(educatorChild) => onChange({ educatorChild })}
				/>
			)}
			<FeriasDayPicker
				edition={edition}
				isAdccaAthlete={athlete}
				selectedDays={sibling.selectedDays}
				setSelectedDays={(selectedDays) => onChange({ selectedDays })}
				bookableFrom={tomorrowIso()}
			/>
			{athlete && <Alert>{t("ferias.siblings.athlete")}</Alert>}
			{pricing.total > 0 && (
				<p className="text-sm font-medium text-on-surface">
					{t("ferias.siblings.price", { amount: money(pricing.total) })}
				</p>
			)}
		</div>
	);
}
