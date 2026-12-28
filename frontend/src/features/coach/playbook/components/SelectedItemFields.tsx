import type { ReactNode, Ref } from "react";
import type { ArrowStyle, DiagramItem, PlayerSide } from "@/api/coachMoves";
import { t } from "@/i18n";
import { TURNABLE } from "../diagramGeometry";

interface SelectedItemFieldsProps {
	readonly item: DiagramItem;
	readonly onChange: (patch: Partial<DiagramItem>) => void;
	/** What picks a player's colour in an exercise, in place of ours or theirs. */
	readonly colours?: ReactNode;
	/** The field with the item's own text, so typing on the court can go straight into it. */
	readonly textRef?: Ref<HTMLInputElement>;
}

const STYLES: ArrowStyle[] = ["PASS", "RUN", "DRIBBLE", "SHOT", "LINE"];
const SIDES: PlayerSide[] = ["OURS", "THEIRS"];
const input = "form-input";
const label = "flex flex-col gap-1 text-sm font-semibold";

/** What was typed, as a whole number the server takes. */
const within = (min: number, max: number) => (typed: string) =>
	Math.min(max, Math.max(min, Math.round(Number(typed))));

/** The few things to set on the picked item that dragging cannot: letters, number, kind of arrow, curve. */
export function SelectedItemFields({ item, onChange, colours, textRef }: SelectedItemFieldsProps) {
	const fields = (() => {
		switch (item.kind) {
			case "PLAYER":
				return (
					<>
						<label className={label}>
							{t("coach.moves.editor.label")}
							<input
								ref={textRef}
								className={`${input} w-24`}
								maxLength={3}
								value={item.label ?? ""}
								onChange={(e) => onChange({ label: e.target.value.toUpperCase() })}
							/>
						</label>
						<label className={label}>
							{t("coach.moves.editor.number")}
							<input
								className={`${input} w-24`}
								type="number"
								min={1}
								max={99}
								value={item.number ?? ""}
								onChange={(e) =>
									onChange({ number: e.target.value ? within(1, 99)(e.target.value) : null })
								}
							/>
						</label>
						{colours ?? (
							<label className={label}>
								{t("coach.moves.editor.side")}
								<select
									className={input}
									value={item.side ?? "OURS"}
									onChange={(e) => onChange({ side: e.target.value as PlayerSide })}
								>
									{SIDES.map((side) => (
										<option key={side} value={side}>
											{t(
												side === "OURS"
													? "coach.moves.editor.sides.OURS"
													: "coach.moves.editor.sides.THEIRS",
											)}
										</option>
									))}
								</select>
							</label>
						)}
					</>
				);
			case "ARROW":
				return (
					<>
						<label className={label}>
							{t("coach.moves.editor.style")}
							<select
								className={input}
								value={item.style ?? "PASS"}
								onChange={(e) => onChange({ style: e.target.value as ArrowStyle })}
							>
								{STYLES.map((style) => (
									<option key={style} value={style}>
										{t(`coach.moves.editor.tool.${style}`)}
									</option>
								))}
							</select>
						</label>
						<label className={`${label} min-w-48 flex-1`}>
							{t("coach.moves.editor.bend")}
							<input
								type="range"
								min={-6}
								max={6}
								step={0.5}
								value={item.bend ?? 0}
								onChange={(e) => onChange({ bend: Number(e.target.value) })}
								className="min-h-11 accent-navy-fill"
							/>
						</label>
					</>
				);
			case "OBJECT":
				return item.material && TURNABLE.includes(item.material) ? (
					<label className={`${label} min-w-48 flex-1`}>
						{t("coach.moves.editor.angle")}
						<input
							type="range"
							min={-180}
							max={180}
							step={15}
							value={item.angle ?? 0}
							onChange={(e) => onChange({ angle: Number(e.target.value) })}
							className="min-h-11 accent-navy-fill"
						/>
					</label>
				) : null;
			case "BLOCK":
				return (
					<label className={`${label} min-w-48 flex-1`}>
						{t("coach.moves.editor.angle")}
						<input
							type="range"
							min={-90}
							max={90}
							step={15}
							value={item.angle ?? 0}
							onChange={(e) => onChange({ angle: Number(e.target.value) })}
							className="min-h-11 accent-navy-fill"
						/>
					</label>
				);
			case "ZONE":
				return (
					<>
						<label className={label}>
							{t("coach.moves.editor.width")}
							<input
								className={`${input} w-24`}
								type="number"
								min={1}
								max={40}
								value={item.w ?? 4}
								onChange={(e) => onChange({ w: within(1, 40)(e.target.value) })}
							/>
						</label>
						<label className={label}>
							{t("coach.moves.editor.height")}
							<input
								className={`${input} w-24`}
								type="number"
								min={1}
								max={20}
								value={item.h ?? 4}
								onChange={(e) => onChange({ h: within(1, 20)(e.target.value) })}
							/>
						</label>
					</>
				);
			case "TEXT":
				return (
					<label className={`${label} flex-1`}>
						{t("coach.moves.editor.text")}
						<input
							ref={textRef}
							className={input}
							maxLength={60}
							value={item.text ?? ""}
							onChange={(e) => onChange({ text: e.target.value })}
						/>
					</label>
				);
			case "BALL":
				return null;
		}
	})();
	if (!fields) return null;
	return (
		<fieldset className="flex flex-wrap items-end gap-4 rounded-lg border border-outline-variant bg-surface p-4">
			<legend className="px-1 text-sm font-semibold text-navy-ink">
				{t("coach.moves.editor.selected")}
			</legend>
			{fields}
		</fieldset>
	);
}
