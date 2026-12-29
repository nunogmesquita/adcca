import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { Field, FormStep, NavButtons } from "@/components/form";
import { YesNoField } from "@/components/form/YesNoField";
import { Button } from "@/components/ui";
import { useAthleteMatchCheck } from "@/hooks/useAthleteMatchCheck";
import { t } from "@/i18n";
import { validateNif, yesterdayIso } from "@/utils/validation";
import { isFeriasAge } from "../feriasAge";
import type { FeriasAnswers } from "../feriasAnswers";

type ChildAnswers = Pick<
	FeriasAnswers,
	"childName" | "childBirthDate" | "childNif" | "educatorChild"
>;

interface StepChildInfoProps {
	value: ChildAnswers;
	onChange: (change: Partial<ChildAnswers>) => void;
	/** The edition chosen: it sets the ages, and whether the educator question is asked. */
	edition: Pick<FeriasDesportivasEdition, "startDate" | "educatorDiscountPercent">;
	/** Back to the start, to sign up as an existing ADCCA athlete. */
	onUseAthlete: () => void;
	onBack: () => void;
	onNext: () => void;
}

export function StepChildInfo({
	value,
	onChange,
	edition,
	onUseAthlete,
	onBack,
	onNext,
}: Readonly<StepChildInfoProps>) {
	const { childName, childBirthDate, childNif, educatorChild } = value;
	// Matched on the NIF, as the submit is: a name and birth date alone never decide that a child is
	// an athlete. The endpoint asks for the birth date too, so a stranger can't probe a NIF.
	const athleteMatch = useAthleteMatchCheck({
		name: "",
		birthDate: childBirthDate,
		nif: childNif,
		cc: "",
	});
	const asksEducator = edition.educatorDiscountPercent != null;
	const ageOk = (birthDate: string) => isFeriasAge(birthDate, edition.startDate);

	// The submit refuses an athlete's NIF on this path, so the parent is stopped here instead.
	const canProceed =
		childName.trim().length > 0 &&
		childBirthDate.length > 0 &&
		ageOk(childBirthDate) &&
		validateNif(childNif) &&
		!athleteMatch &&
		(!asksEducator || educatorChild !== null);

	return (
		<FormStep title={t("shared.childForm.title")}>
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field
					label={t("shared.childForm.fullName")}
					value={childName}
					onChange={(name) => onChange({ childName: name })}
					required
					colSpan={2}
				/>
				<Field
					label={t("shared.childForm.birthDate")}
					value={childBirthDate}
					type="date"
					onChange={(birthDate) => onChange({ childBirthDate: birthDate })}
					max={yesterdayIso()}
					validate={ageOk}
					errorMessage={t("ferias.stepChildInfo.ageOutOfRange")}
					hint={t("ferias.stepChildInfo.birthDateHint")}
					required
				/>
				<Field
					label={t("ferias.stepChildInfo.nif")}
					value={childNif}
					onChange={(nif) => onChange({ childNif: nif })}
					digitsOnly
					maxLength={9}
					validate={validateNif}
					errorMessage={t("enrollment.validation.invalidNif")}
					hint={t("enrollment.hints.nif")}
					required
				/>
			</div>
			{asksEducator && (
				<YesNoField
					question={t("ferias.stepChildInfo.educatorQuestion", {
						percent: String(edition.educatorDiscountPercent),
					})}
					name="ferias-educator-child"
					value={educatorChild}
					onChange={(answer) => onChange({ educatorChild: answer })}
					className="mt-4"
				/>
			)}
			{athleteMatch && (
				<div
					role="status"
					className="flex flex-col gap-3 border-l-4 border-secondary-ink bg-surface-dim p-4 sm:flex-row sm:items-center sm:justify-between"
				>
					<p className="text-body-sm text-on-surface">{t("ferias.stepChildInfo.athleteMatch")}</p>
					<Button type="button" variant="secondary" size="sm" onClick={onUseAthlete}>
						{t("ferias.stepChildInfo.useAthlete")}
					</Button>
				</div>
			)}
			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />
		</FormStep>
	);
}
