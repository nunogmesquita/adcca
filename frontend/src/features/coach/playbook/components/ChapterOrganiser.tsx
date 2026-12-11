import { useState } from "react";
import type { PlaybookChapter } from "@/api/coachPlaybook";
import { Button, ConfirmDialog, ICONS, Icon } from "@/components/ui";
import { t } from "@/i18n";

interface ChapterOrganiserProps {
	readonly chapters: PlaybookChapter[];
	readonly onChange: (chapters: PlaybookChapter[]) => void;
	readonly onDone: () => void;
	readonly disabled?: boolean;
}

/** Puts the chapters in order, adds one, or deletes one; its moves stay in the library. */
export function ChapterOrganiser({ chapters, onChange, onDone, disabled }: ChapterOrganiserProps) {
	const [removing, setRemoving] = useState<PlaybookChapter | null>(null);
	const swap = (index: number, by: number) => {
		const next = [...chapters];
		const [moved] = next.splice(index, 1);
		if (!moved) return;
		next.splice(index + by, 0, moved);
		onChange(next);
	};
	return (
		<div className="rounded-xl border border-outline-variant bg-surface p-2">
			<ol className="flex flex-col gap-0.5">
				{chapters.map((chapter, index) => (
					<li key={chapter.id} className="flex items-center gap-1 rounded-lg px-2 py-1">
						<span className="min-w-5 font-display text-xl font-extrabold leading-none text-on-surface-variant">
							{index + 1}
						</span>
						<span className="flex-1 text-[0.95rem] font-medium leading-snug">{chapter.title}</span>
						<OrganiserButton
							label={t("coach.playbook.moveUp", { name: chapter.title })}
							disabled={disabled || index === 0}
							onClick={() => swap(index, -1)}
							icon={ICONS.moveUp}
						/>
						<OrganiserButton
							label={t("coach.playbook.moveDown", { name: chapter.title })}
							disabled={disabled || index === chapters.length - 1}
							onClick={() => swap(index, 1)}
							icon={ICONS.moveDown}
						/>
						<OrganiserButton
							label={t("coach.playbook.removeChapter")}
							disabled={disabled}
							onClick={() => setRemoving(chapter)}
							icon={ICONS.delete}
						/>
					</li>
				))}
			</ol>
			<div className="flex flex-wrap gap-2 p-2">
				<Button
					size="sm"
					variant="outline"
					disabled={disabled || chapters.length >= 16}
					onClick={() =>
						onChange([
							...chapters,
							{
								id: crypto.randomUUID(),
								title: t("coach.playbook.newChapter"),
								subtitle: null,
								principles: [],
								body: null,
								moves: [],
							},
						])
					}
				>
					{t("coach.playbook.addChapter")}
				</Button>
				<Button size="sm" onClick={onDone}>
					{t("coach.playbook.doneChapter")}
				</Button>
			</div>
			<ConfirmDialog
				open={removing != null}
				title={t("coach.playbook.removeChapter")}
				message={t("coach.playbook.removeChapterConfirm", { title: removing?.title ?? "" })}
				variant="danger"
				onCancel={() => setRemoving(null)}
				onConfirm={() => {
					onChange(chapters.filter((c) => c.id !== removing?.id));
					setRemoving(null);
				}}
			/>
		</div>
	);
}

function OrganiserButton({
	label,
	disabled,
	onClick,
	icon,
}: {
	readonly label: string;
	readonly disabled?: boolean;
	readonly onClick: () => void;
	readonly icon: string;
}) {
	return (
		<button
			type="button"
			aria-label={label}
			title={label}
			disabled={disabled}
			onClick={onClick}
			className="inline-flex size-10 pointer-coarse:size-11 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container disabled:opacity-30"
		>
			<Icon name={icon} />
		</button>
	);
}
