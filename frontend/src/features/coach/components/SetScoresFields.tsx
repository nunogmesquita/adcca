import { Field } from "@/components/form/Field";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { MAX_SETS, type SetRow } from "../calendar/gameForm";

interface SetScoresFieldsProps {
	readonly value: SetRow[];
	readonly onChange: (value: SetRow[]) => void;
}

const EMPTY: SetRow = { pointsFor: "", pointsAgainst: "" };

/**
 * A volleyball result typed set by set, ours first. It starts with three rows, the shortest a
 * best-of-five can be, and grows to five; the sets won are counted by the server.
 */
export function SetScoresFields({ value, onChange }: SetScoresFieldsProps) {
	const rows = value.length > 0 ? value : [EMPTY, EMPTY, EMPTY];
	const change = (index: number, key: keyof SetRow, next: string) =>
		onChange(rows.map((row, i) => (i === index ? { ...row, [key]: next } : row)));

	return (
		<div className="space-y-2">
			<p className="text-xs text-text-light">{t("coach.games.setsHint")}</p>
			{rows.map((row, i) => (
				// Sets are numbered by place; they are only added or removed at the end.
				// biome-ignore lint/suspicious/noArrayIndexKey: rows have no identity besides their place
				<div key={i} className="grid grid-cols-2 gap-3">
					<Field
						label={t("coach.games.setFor", { n: i + 1 })}
						value={row.pointsFor}
						onChange={(v) => change(i, "pointsFor", v)}
						digitsOnly
						maxLength={2}
					/>
					<Field
						label={t("coach.games.setAgainst", { n: i + 1 })}
						value={row.pointsAgainst}
						onChange={(v) => change(i, "pointsAgainst", v)}
						digitsOnly
						maxLength={2}
					/>
				</div>
			))}
			<div className="flex flex-wrap gap-2">
				{rows.length < MAX_SETS && (
					<Button variant="outline" onClick={() => onChange([...rows, EMPTY])}>
						{t("coach.games.addSet")}
					</Button>
				)}
				{rows.length > 1 && (
					<Button variant="ghost" onClick={() => onChange(rows.slice(0, -1))}>
						{t("coach.games.removeSet")}
					</Button>
				)}
			</div>
		</div>
	);
}
