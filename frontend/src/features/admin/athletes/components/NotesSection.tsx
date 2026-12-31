import { type AthleteDetail, updateAthleteNotes } from "@/api/athletes";
import { TextAreaField } from "@/components/form";
import {
	DetailSection,
	EmptyState,
	editTitle,
	SectionEditDialog,
	useSectionEdit,
} from "@/components/ui";
import { t } from "@/i18n";

const MAX_LENGTH = 5000;

interface NotesSectionProps {
	readonly athlete: Pick<AthleteDetail, "id" | "notes">;
	readonly onSaved: (athlete: AthleteDetail) => void;
}

/** What the club writes for itself about an athlete, which only admins see. */
export function NotesSection({ athlete, onSaved }: NotesSectionProps) {
	const title = t("admin.athletes.notes.title");
	const edit = useSectionEdit(athlete.notes ?? "");

	return (
		<DetailSection title={title} onEdit={edit.open}>
			{athlete.notes ? (
				<p className="whitespace-pre-line text-[0.9375rem] text-on-surface">{athlete.notes}</p>
			) : (
				<EmptyState variant="section" message={t("admin.athletes.notes.empty")} />
			)}
			<p className="mt-2 text-xs text-text-light">{t("admin.athletes.notes.adminsOnly")}</p>
			<SectionEditDialog
				edit={edit}
				title={editTitle(title)}
				onSave={async (draft) => onSaved(await updateAthleteNotes(athlete.id, draft))}
			>
				{(draft, setDraft) => (
					<TextAreaField
						label={title}
						value={draft}
						onChange={setDraft}
						rows={6}
						maxLength={MAX_LENGTH}
					/>
				)}
			</SectionEditDialog>
		</DetailSection>
	);
}
