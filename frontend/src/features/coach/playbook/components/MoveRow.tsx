import { Link } from "react-router";
import type { MoveSummary } from "@/api/coachMoves";
import { ICONS, Icon } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { MoveThumb } from "./MoveThumb";

interface MoveRowProps {
	readonly move: MoveSummary;
	/** Its place in the caderno, as printed: "4.1". */
	readonly number: string;
	readonly to: string;
	readonly first: boolean;
	readonly last: boolean;
	readonly onUp: () => void;
	readonly onDown: () => void;
	readonly onRemove: () => void;
	readonly disabled?: boolean;
}

/** A move in a chapter of the caderno: its drawing, name, key points, and buttons to reorder or take it out. */
export function MoveRow({
	move,
	number,
	to,
	first,
	last,
	onUp,
	onDown,
	onRemove,
	disabled,
}: MoveRowProps) {
	const steps = move.frames.length;
	const readOnly = useReadOnly();
	return (
		<li className="flex flex-wrap items-start gap-5 border-b border-outline-variant py-5">
			<div className="w-full sm:w-56">
				<MoveThumb move={move} />
			</div>
			<div className="min-w-0 flex-1 basis-64">
				<div className="flex flex-wrap items-baseline gap-2">
					<span className="font-display text-xl font-extrabold text-primary">{number}</span>
					<Link to={to} className="text-lg font-bold text-on-surface hover:text-primary">
						{move.title}
					</Link>
				</div>
				{move.keyPoints.length > 0 ? (
					<ul className="mt-2 list-disc pl-5 text-[0.95rem] leading-relaxed">
						{move.keyPoints.map((point) => (
							<li key={point}>{point}</li>
						))}
					</ul>
				) : null}
				<div className="mt-2.5 flex flex-wrap gap-1.5 text-sm">
					{move.tactic ? (
						<span className="rounded bg-surface-container px-2 py-0.5 text-on-surface-variant">
							{move.tactic}
						</span>
					) : null}
					{steps > 0 ? (
						<span className="rounded bg-surface-container px-2 py-0.5 text-on-surface-variant">
							{steps === 1 ? t("coach.moves.oneStep") : t("coach.moves.steps", { count: steps })}
						</span>
					) : null}
					{move.forkedFromId ? (
						<span className="rounded bg-plan-training-bg px-2 py-0.5 text-plan-training-text">
							{t("coach.playbook.ownVersion")}
						</span>
					) : null}
				</div>
			</div>
			{!readOnly && (
				<div className="flex gap-1">
					<RowButton
						label={t("coach.playbook.moveUp", { name: move.title })}
						disabled={disabled || first}
						onClick={onUp}
					>
						<Icon name={ICONS.moveUp} />
					</RowButton>
					<RowButton
						label={t("coach.playbook.moveDown", { name: move.title })}
						disabled={disabled || last}
						onClick={onDown}
					>
						<Icon name={ICONS.moveDown} />
					</RowButton>
					<RowButton
						label={t("coach.playbook.removeMove", { name: move.title })}
						disabled={disabled}
						onClick={onRemove}
					>
						<Icon name={ICONS.remove} />
					</RowButton>
				</div>
			)}
		</li>
	);
}

function RowButton({
	label,
	disabled,
	onClick,
	children,
}: {
	readonly label: string;
	readonly disabled?: boolean;
	readonly onClick: () => void;
	readonly children: React.ReactNode;
}) {
	return (
		<button
			type="button"
			aria-label={label}
			title={label}
			disabled={disabled}
			onClick={onClick}
			className="inline-flex size-11 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container disabled:opacity-30"
		>
			{children}
		</button>
	);
}
