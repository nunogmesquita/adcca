import { useState } from "react";
import type { FunctionColumn, FunctionDoc } from "@/api/coachTeams";
import { BulletListField } from "@/components/form/BulletListField";
import { Badge } from "@/components/ui/Badge";
import { t } from "@/i18n";
import {
	addMoment,
	addVacantColumn,
	cellTasks,
	moveMoment,
	removeMoment,
	removeVacantColumn,
	renameMoment,
	renameVacantColumn,
	setNotes,
	setTasks,
} from "../functions/functionDoc";
import { staffFunctionLabel } from "../functions/staffFunctionLabel";

const NOTES_MAX = 2000;
const NAME_MAX = 40;
const LABEL_MAX = 60;

interface FunctionsEditorProps {
	readonly doc: FunctionDoc;
	readonly onChange: (doc: FunctionDoc) => void;
}

/**
 * The document as one card per moment, each with a block per person (or vacant role). Blocks sit
 * side by side on a laptop and stack on a phone, so the same inputs work at every width.
 */
export function FunctionsEditor({ doc, onChange }: FunctionsEditorProps) {
	return (
		<div className="space-y-5">
			{doc.columns.length === 0 && (
				<p className="rounded-lg border border-dashed border-border p-4 text-sm text-text-light">
					{t("coach.functions.noStaff")}
				</p>
			)}

			{doc.moments.map((moment, index) => (
				<section
					key={moment.id}
					aria-label={moment.name || t("coach.functions.moment")}
					className="rounded-xl border border-border bg-surface"
				>
					<header className="flex items-center gap-2 border-b border-border px-4 py-3">
						<input
							type="text"
							value={moment.name}
							maxLength={NAME_MAX}
							onChange={(e) => onChange(renameMoment(doc, moment.id, e.target.value))}
							aria-label={t("coach.functions.momentName")}
							className="min-h-10 min-w-0 flex-1 rounded border border-transparent bg-transparent px-2 text-base font-semibold text-on-surface hover:border-border focus:border-on-surface focus:outline-none"
						/>
						<IconButton
							icon="arrow_upward"
							label={`${t("coach.functions.moveUp")}: ${moment.name}`}
							disabled={index === 0}
							onClick={() => onChange(moveMoment(doc, moment.id, -1))}
						/>
						<IconButton
							icon="arrow_downward"
							label={`${t("coach.functions.moveDown")}: ${moment.name}`}
							disabled={index === doc.moments.length - 1}
							onClick={() => onChange(moveMoment(doc, moment.id, 1))}
						/>
						<IconButton
							icon="delete"
							label={`${t("coach.functions.removeMoment")}: ${moment.name}`}
							disabled={doc.moments.length === 1}
							onClick={() => onChange(removeMoment(doc, moment.id))}
						/>
					</header>
					<div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2 xl:grid-cols-3">
						{doc.columns.map((column) => (
							<div key={column.id} className="min-w-0">
								<ColumnLabel doc={doc} column={column} onChange={onChange} editable={index === 0} />
								<BulletListField
									label={t("coach.functions.tasksOf", { person: column.name, moment: moment.name })}
									value={cellTasks(doc, moment.id, column.id)}
									onChange={(tasks) => onChange(setTasks(doc, moment.id, column.id, tasks))}
								/>
							</div>
						))}
					</div>
				</section>
			))}

			<div className="flex flex-wrap gap-3">
				<AddByName
					buttonLabel={t("coach.functions.addMoment")}
					inputLabel={t("coach.functions.momentName")}
					maxLength={NAME_MAX}
					onAdd={(name) => onChange(addMoment(doc, name))}
				/>
				<AddByName
					buttonLabel={t("coach.functions.addVacant")}
					inputLabel={t("coach.functions.vacantPrompt")}
					maxLength={LABEL_MAX}
					onAdd={(name) => onChange(addVacantColumn(doc, name))}
				/>
			</div>

			<label className="block">
				<span className="text-label mb-1 block text-on-surface">{t("coach.functions.notes")}</span>
				<textarea
					value={doc.notes}
					maxLength={NOTES_MAX}
					rows={4}
					onChange={(e) => onChange(setNotes(doc, e.target.value))}
					placeholder={t("coach.functions.notesPlaceholder")}
					className="form-input resize-y"
				/>
			</label>
		</div>
	);
}

/** Who a block is for: a person with their functions, or an editable vacant role. */
function ColumnLabel({
	doc,
	column,
	onChange,
	editable,
}: Readonly<{
	doc: FunctionDoc;
	column: FunctionColumn;
	onChange: (doc: FunctionDoc) => void;
	/** Vacant roles can be renamed or removed from one place only: the first moment's blocks. */
	editable: boolean;
}>) {
	if (column.vacant) {
		return (
			<div className="mb-2 flex flex-wrap items-center gap-1">
				{editable ? (
					<>
						<input
							type="text"
							value={column.name}
							maxLength={LABEL_MAX}
							onChange={(e) => onChange(renameVacantColumn(doc, column.id, e.target.value))}
							aria-label={t("coach.functions.vacantName")}
							className="min-h-10 min-w-[9rem] flex-1 rounded border border-border bg-surface px-2 text-sm font-medium text-on-surface focus:border-on-surface focus:outline-none"
						/>
						<IconButton
							icon="close"
							label={`${t("coach.functions.removeColumn")}: ${column.name}`}
							onClick={() => onChange(removeVacantColumn(doc, column.id))}
						/>
					</>
				) : (
					<p className="text-sm font-medium text-on-surface">{column.name}</p>
				)}
				<Badge variant="amber" className="shrink-0">
					{t("coach.functions.vacant")}
				</Badge>
			</div>
		);
	}
	return (
		<div className="mb-2">
			<p className="text-sm font-medium text-on-surface">{column.name}</p>
			<p className="text-xs text-text-light">
				{column.functions.map((f) => staffFunctionLabel(f)).join(" · ")}
			</p>
		</div>
	);
}

function IconButton({
	icon,
	label,
	onClick,
	disabled = false,
}: Readonly<{ icon: string; label: string; onClick: () => void; disabled?: boolean }>) {
	return (
		<button
			type="button"
			onClick={onClick}
			disabled={disabled}
			aria-label={label}
			title={label}
			className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted transition hover:text-primary disabled:cursor-not-allowed disabled:opacity-30"
		>
			<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
				{icon}
			</span>
		</button>
	);
}

/** A button that turns into a one-line name field, then adds what was typed. */
function AddByName({
	buttonLabel,
	inputLabel,
	maxLength,
	onAdd,
}: Readonly<{
	buttonLabel: string;
	inputLabel: string;
	maxLength: number;
	onAdd: (name: string) => void;
}>) {
	const [open, setOpen] = useState(false);
	const [name, setName] = useState("");

	const submit = () => {
		const trimmed = name.trim();
		if (!trimmed) return;
		onAdd(trimmed);
		setName("");
		setOpen(false);
	};

	if (!open) {
		return (
			<button
				type="button"
				onClick={() => setOpen(true)}
				className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-on-surface transition hover:bg-surface-dim"
			>
				<span className="material-symbols-outlined text-[18px]" aria-hidden="true">
					add
				</span>
				{buttonLabel}
			</button>
		);
	}
	return (
		<div className="flex items-center gap-2">
			<input
				type="text"
				value={name}
				maxLength={maxLength}
				onChange={(e) => setName(e.target.value)}
				onKeyDown={(e) => {
					if (e.key === "Enter") {
						e.preventDefault();
						submit();
					}
					if (e.key === "Escape") setOpen(false);
				}}
				aria-label={inputLabel}
				placeholder={inputLabel}
				// biome-ignore lint/a11y/noAutofocus: the field appears because the user asked for it
				autoFocus
				className="min-h-11 rounded-lg border border-border bg-surface px-3 text-sm text-on-surface focus:border-on-surface focus:outline-none"
			/>
			<button
				type="button"
				onClick={submit}
				disabled={name.trim() === ""}
				className="min-h-11 cursor-pointer rounded-lg bg-primary px-3 text-sm font-medium text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
			>
				{buttonLabel}
			</button>
		</div>
	);
}
