import type { ExerciseDetails } from "@/api/coachLibrary";
import { ChoiceCards } from "@/components/form/ChoiceCards";
import { t } from "@/i18n";

type ForWho = "field" | "goalkeeper";

interface ExerciseForWhoProps {
	readonly details: ExerciseDetails;
	readonly onChange: (details: ExerciseDetails) => void;
}

/**
 * Whether a futsal exercise is for field players or for the goalkeeper: the first thing said, as
 * the two train different things. Switching drops the tags, since none of them carry over.
 */
export function ExerciseForWho({ details, onChange }: ExerciseForWhoProps) {
	const choose = (value: ForWho) => {
		const goalkeeper = value === "goalkeeper";
		if (goalkeeper === details.goalkeeper) return;
		onChange({ ...details, goalkeeper, principles: [], fundamentos: [], actions: [] });
	};

	return (
		<ChoiceCards<ForWho>
			className="sm:col-span-2"
			legend={t("coach.library.forWho.legend")}
			name="exercise-for-who"
			value={details.goalkeeper ? "goalkeeper" : "field"}
			onChange={choose}
			options={[
				{
					value: "field",
					label: t("coach.library.forWho.field"),
					description: t("coach.library.forWho.fieldHint"),
					icon: "groups",
				},
				{
					value: "goalkeeper",
					label: t("coach.library.forWho.goalkeeper"),
					description: t("coach.library.forWho.goalkeeperHint"),
					icon: "sports_handball",
				},
			]}
		/>
	);
}
