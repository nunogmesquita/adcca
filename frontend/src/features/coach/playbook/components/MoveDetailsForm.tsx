import type { MoveInput } from "@/api/coachMoves";
import type { Referencial } from "@/api/coachReferencial";
import { BulletListField } from "@/components/form/BulletListField";
import { t } from "@/i18n";

/** The systems a move is drawn for. */
const TACTICS = ["3x1", "4x0"];

interface MoveDetailsFormProps {
	readonly value: MoveInput;
	readonly onChange: (value: MoveInput) => void;
	readonly referencial: Referencial | null;
}

const input = "min-h-11 w-full rounded-lg border border-outline bg-surface px-3 text-base";
const labelClass = "flex flex-col gap-1.5 text-sm font-semibold text-on-surface";

/** What a move is about, beside its drawing: name, momento, system and key points. */
export function MoveDetailsForm({ value, onChange, referencial }: MoveDetailsFormProps) {
	const set = (patch: Partial<MoveInput>) => onChange({ ...value, ...patch });
	// A move saved with another system keeps it until the coach picks one of these.
	const tactics =
		value.tactic && !TACTICS.includes(value.tactic) ? [value.tactic, ...TACTICS] : TACTICS;

	return (
		<div className="flex flex-col gap-5">
			<label className={labelClass}>
				{t("coach.moves.fields.title")}
				<input
					className={input}
					required
					maxLength={120}
					value={value.title}
					onChange={(e) => set({ title: e.target.value })}
				/>
			</label>
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-1">
				<label className={labelClass}>
					{t("coach.moves.fields.moment")}
					<select
						className={input}
						required
						value={value.moment}
						onChange={(e) => set({ moment: e.target.value })}
					>
						<option value="">{t("coach.moves.fields.momentPick")}</option>
						{referencial?.moments.map((m) => (
							<option key={m.code} value={m.code}>
								{m.name}
							</option>
						))}
					</select>
				</label>
				<label className={labelClass}>
					{t("coach.moves.fields.tactic")}
					<select
						className={input}
						value={value.tactic ?? ""}
						onChange={(e) => set({ tactic: e.target.value || null })}
					>
						<option value="">{t("coach.moves.fields.noTactic")}</option>
						{tactics.map((tactic) => (
							<option key={tactic} value={tactic}>
								{tactic}
							</option>
						))}
					</select>
				</label>
			</div>

			<BulletListField
				label={t("coach.moves.fields.keyPoints")}
				value={value.keyPoints}
				onChange={(keyPoints) => set({ keyPoints })}
				maxItems={6}
				showLabel
				addLabel={t("coach.moves.fields.addKeyPoint")}
				itemLabel={t("coach.moves.fields.keyPoint")}
			/>
		</div>
	);
}
