import { Field, FormStep, NavButtons } from "@/components/form";
import { Button } from "@/components/ui";
import { useAthleteMatchCheck } from "@/hooks/useAthleteMatchCheck";
import { t } from "@/i18n";
import { validateNif, yesterdayIso } from "@/utils/validation";

interface StepChildInfoProps {
	childName: string;
	setChildName: (v: string) => void;
	childBirthDate: string;
	setChildBirthDate: (v: string) => void;
	childNif: string;
	setChildNif: (v: string) => void;
	onBack: () => void;
	onNext: () => void;
	/** Back to the start, to sign up as an existing ADCCA athlete. */
	onUseAthlete: () => void;
}

export function StepChildInfo({
	childName,
	setChildName,
	childBirthDate,
	setChildBirthDate,
	childNif,
	setChildNif,
	onBack,
	onNext,
	onUseAthlete,
}: Readonly<StepChildInfoProps>) {
	// Matched on the NIF, as the submit is: a name and birth date alone never decide that a child is
	// an athlete. The endpoint asks for the birth date too, so a stranger can't probe a NIF.
	const athleteMatch = useAthleteMatchCheck({
		name: "",
		birthDate: childBirthDate,
		nif: childNif,
		cc: "",
	});

	// The submit refuses an athlete's NIF on this path, so the parent is stopped here instead.
	const canProceed =
		childName.trim().length > 0 &&
		childBirthDate.length > 0 &&
		validateNif(childNif) &&
		!athleteMatch;

	return (
		<FormStep title={t("ferias.stepChildInfo.title")}>
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field
					label={t("ferias.stepChildInfo.fullName")}
					value={childName}
					onChange={setChildName}
					required
					colSpan={2}
				/>
				<Field
					label={t("ferias.stepChildInfo.birthDate")}
					value={childBirthDate}
					type="date"
					onChange={setChildBirthDate}
					max={yesterdayIso()}
					hint={t("ferias.stepChildInfo.birthDateHint")}
					required
				/>
				<Field
					label={t("ferias.stepChildInfo.nif")}
					value={childNif}
					onChange={setChildNif}
					digitsOnly
					maxLength={9}
					validate={validateNif}
					errorMessage={t("enrollment.validation.invalidNif")}
					hint={t("enrollment.hints.nif")}
					required
				/>
			</div>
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
