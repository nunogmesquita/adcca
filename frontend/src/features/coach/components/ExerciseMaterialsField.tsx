import { MATERIAL_ITEMS, type MaterialItem } from "@/api/coachLibrary";
import { Field } from "@/components/form/Field";
import { MultiSelectChips } from "@/components/ui/MultiSelectChips";
import { t } from "@/i18n";
import type { ExerciseForm } from "../library/exerciseForm";

type Materials = ExerciseForm["materials"];

interface ExerciseMaterialsFieldProps {
	readonly value: Materials;
	readonly onChange: (materials: Materials) => void;
	readonly disabled?: boolean;
}

const nameOf = (item: string) => t(`coach.library.material.item.${item as MaterialItem}`);

/** What an exercise needs: items picked from the club's list, then how many of each. */
export function ExerciseMaterialsField({ value, onChange, disabled }: ExerciseMaterialsFieldProps) {
	const pick = (items: string[]) =>
		onChange(
			MATERIAL_ITEMS.filter((item) => items.includes(item)).map(
				(item) => value.find((m) => m.item === item) ?? { item, quantity: "1" },
			),
		);

	return (
		<div className="space-y-3 sm:col-span-2">
			<MultiSelectChips
				label={t("coach.library.material.label")}
				options={[...MATERIAL_ITEMS]}
				labelOf={nameOf}
				selected={value.map((m) => m.item)}
				onChange={pick}
				disabled={disabled}
			/>
			{value.length > 0 && (
				<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
					{value.map((m) => (
						<Field
							key={m.item}
							label={nameOf(m.item)}
							value={m.quantity}
							digitsOnly
							maxLength={2}
							inputMode="numeric"
							onChange={(quantity) =>
								onChange(value.map((other) => (other.item === m.item ? { ...m, quantity } : other)))
							}
							validate={(v) => Number(v) >= 1 && Number(v) <= 99}
							errorMessage={t("coach.library.problem.materials")}
						/>
					))}
				</div>
			)}
		</div>
	);
}
