import { useState } from "react";
import type { PlaybookChapter } from "@/api/coachPlaybook";
import { BulletListField } from "@/components/form/BulletListField";
import { Button, EmptyState } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";

interface ChapterPanelProps {
	readonly chapter: PlaybookChapter;
	readonly number: number;
	readonly onSave: (chapter: PlaybookChapter) => void;
	readonly disabled?: boolean;
}

const input = "min-h-11 w-full rounded-lg border border-outline bg-surface px-3 text-base";

/** A chapter's heading, princípios and text, read as it prints, with an inline form to change them. */
export function ChapterPanel({ chapter, number, onSave, disabled }: ChapterPanelProps) {
	const readOnly = useReadOnly();
	const [draft, setDraft] = useState<PlaybookChapter | null>(null);

	if (draft) {
		return (
			<form
				className="flex flex-col gap-4 border-b border-outline pb-6"
				onSubmit={(e) => {
					e.preventDefault();
					onSave({ ...draft, title: draft.title.trim() || chapter.title });
					setDraft(null);
				}}
			>
				<label className="flex flex-col gap-1.5 text-sm font-semibold">
					{t("coach.playbook.chapterTitle")}
					<input
						className={input}
						maxLength={120}
						required
						value={draft.title}
						onChange={(e) => setDraft({ ...draft, title: e.target.value })}
					/>
				</label>
				<label className="flex flex-col gap-1.5 text-sm font-semibold">
					{t("coach.playbook.chapterSubtitle")}
					<input
						className={input}
						maxLength={160}
						value={draft.subtitle ?? ""}
						onChange={(e) => setDraft({ ...draft, subtitle: e.target.value || null })}
					/>
				</label>
				<BulletListField
					label={t("coach.playbook.principles")}
					value={draft.principles}
					onChange={(principles) => setDraft({ ...draft, principles })}
					maxItems={6}
					showLabel
					addLabel={t("coach.playbook.addPrinciple")}
					itemLabel={t("coach.playbook.principle")}
				/>
				<label className="flex flex-col gap-1.5 text-sm font-semibold">
					{t("coach.playbook.body")}
					<textarea
						className="form-input min-h-28 w-full"
						maxLength={4000}
						value={draft.body ?? ""}
						onChange={(e) => setDraft({ ...draft, body: e.target.value || null })}
					/>
				</label>
				<div className="flex gap-2">
					<Button type="submit" disabled={disabled}>
						{t("coach.playbook.doneChapter")}
					</Button>
					<Button type="button" variant="ghost" onClick={() => setDraft(null)}>
						{t("common.cancel")}
					</Button>
				</div>
			</form>
		);
	}

	return (
		<div className="border-b border-outline pb-6">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="min-w-0">
					<h2 className="font-display text-4xl font-extrabold leading-none text-navy-ink">
						{number}. {chapter.title}
					</h2>
					{chapter.subtitle ? (
						<p className="mt-2 text-base text-on-surface-variant">{chapter.subtitle}</p>
					) : null}
				</div>
				{!readOnly && (
					<Button variant="outline" size="sm" onClick={() => setDraft(chapter)} disabled={disabled}>
						{t("coach.playbook.editChapter")}
					</Button>
				)}
			</div>
			<h3 className="mt-5 text-base font-semibold text-navy-ink">
				{t("coach.playbook.principles")}
			</h3>
			{chapter.principles.length > 0 ? (
				<ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-base leading-relaxed">
					{chapter.principles.map((principle) => (
						<li key={principle}>{principle}</li>
					))}
				</ul>
			) : (
				<EmptyState
					variant="section"
					message={t("coach.playbook.principlesEmpty")}
					className="mt-2"
				/>
			)}
			{chapter.body ? (
				<p className="mt-4 whitespace-pre-line text-base leading-relaxed">{chapter.body}</p>
			) : null}
		</div>
	);
}
