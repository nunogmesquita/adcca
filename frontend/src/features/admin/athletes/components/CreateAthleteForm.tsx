import { useState } from "react";
import { createAthlete } from "@/api/athletes";
import type { Coach } from "@/api/coaches";
import type { ParentSearchAthlete, ParentSearchResult } from "@/api/parents";
import { CoachChildField, FileField, FormSection, ParentTypeahead } from "@/components/form";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { AdminEntityForm, type SavedWithout } from "@/features/admin/shared/AdminEntityForm";
import { AthleteFields } from "@/features/admin/shared/AthleteFields";
import { GuardianFields } from "@/features/admin/shared/GuardianFields";
import {
	type AthleteValues,
	athleteProblem,
	athleteRequest,
	EMPTY_ATHLETE,
	EMPTY_GUARDIAN,
	guardianProblem,
	guardianRequest,
} from "@/features/admin/shared/personValues";
import { uploadStagedDocuments } from "@/features/admin/shared/uploadStagedDocuments";
import { t } from "@/i18n";
import { genderKey } from "@/utils/genderKey";
import { LinkedGuardianCard } from "./LinkedGuardianCard";
import { SiblingsPicker } from "./SiblingsPicker";

/** Whether the guardian is created with the athlete, or is one already on file. */
type GuardianMode = "create" | "link";

interface CreateAthleteFormProps {
	onSave: (id: string) => void;
	onCancel: () => void;
}

export function CreateAthleteForm({ onSave, onCancel }: Readonly<CreateAthleteFormProps>) {
	const [athlete, setAthlete] = useState<AthleteValues>({ ...EMPTY_ATHLETE, imageConsent: false });
	const [mode, setMode] = useState<GuardianMode>("create");
	const [guardian, setGuardian] = useState({ ...EMPTY_GUARDIAN, relation: "PAI" });
	const [linked, setLinked] = useState<ParentSearchResult | null>(null);
	const [coach, setCoach] = useState<Coach | null>(null);
	const [siblings, setSiblings] = useState<ParentSearchAthlete[]>([]);

	// Documents, sent once the records exist
	const [athleteFile, setAthleteFile] = useState<File | undefined>();
	const [guardianFile, setGuardianFile] = useState<File | undefined>();
	const [savedWithout, setSavedWithout] = useState<SavedWithout | null>(null);

	function problem(): string | null {
		const inAthlete = athleteProblem(athlete);
		if (inAthlete) return inAthlete;
		if (mode === "create") return guardianProblem(guardian);
		return linked ? null : t("admin.athletes.form.parentRequired");
	}

	async function create() {
		const created = await createAthlete({
			...athleteRequest(athlete),
			// Unticked is "not answered yet", not a refusal.
			imageConsent: athlete.imageConsent || undefined,
			parentId: mode === "link" ? linked?.id : undefined,
			parent: mode === "create" ? guardianRequest(guardian) : undefined,
			siblingIds: siblings.length > 0 ? siblings.map((s) => s.id) : undefined,
			coachId: coach?.id,
		});
		const failed = await uploadDocuments(created.id, created.parent.id);
		if (failed.length === 0) onSave(created.id);
		else setSavedWithout({ files: failed, open: () => onSave(created.id) });
	}

	/** Returns the labels of the documents that did not go through. */
	async function uploadDocuments(athleteId: string, guardianId: string): Promise<string[]> {
		const failed: string[] = [];
		if (athleteFile) {
			const problems = await uploadStagedDocuments("ATHLETE", athleteId, {
				CITIZEN_CARD: athleteFile,
			});
			if (problems.length > 0) failed.push(t("admin.shared.stagedCc.athlete"));
		}
		if (guardianFile) {
			const problems = await uploadStagedDocuments("PARENT", guardianId, {
				CITIZEN_CARD: guardianFile,
			});
			if (problems.length > 0) failed.push(t("admin.shared.stagedCc.parent"));
		}
		return failed;
	}

	function changeMode(next: GuardianMode) {
		setMode(next);
		// An upload would replace the document of a guardian already on file.
		if (next === "link") setGuardianFile(undefined);
		else unlink();
	}

	function link(parent: ParentSearchResult) {
		setLinked(parent);
		// Their athletes are likely the new one's siblings.
		if (parent.athletes.length > 0) setSiblings(parent.athletes);
	}

	function unlink() {
		setLinked(null);
		setSiblings([]);
	}

	return (
		<AdminEntityForm
			title={t("admin.athletes.form.title")}
			backLabel={t("admin.athletes.backToList")}
			onBack={onCancel}
			check={problem}
			onSubmit={create}
			submitLabel={t("admin.athletes.form.createBtn")}
			submitError={t("common.errorGeneric", { action: t("common.errorActions.create") })}
			savedWithout={savedWithout}
		>
			<FormSection title={t("admin.shared.sectionLabels.athlete")}>
				<AthleteFields value={athlete} onChange={setAthlete} />
			</FormSection>

			<FormSection title={t("admin.shared.sectionLabels.parent")}>
				<ChipGroup
					legend={t("admin.shared.sectionLabels.parent")}
					hideLegend
					name="parent-mode"
					fill
					className="mb-4"
					options={[
						{ value: "create", label: t("admin.athletes.form.parentCreate") },
						{ value: "link", label: t("admin.athletes.form.parentLink") },
					]}
					value={mode}
					onChange={changeMode}
				/>
				{mode === "create" ? (
					<GuardianFields value={guardian} onChange={setGuardian} />
				) : (
					<div className="space-y-4">
						<ParentTypeahead value={linked} onSelect={link} onClear={unlink} />
						{linked && <LinkedGuardianCard guardian={linked} />}
					</div>
				)}
			</FormSection>

			<FormSection title={t("admin.shared.sectionLabels.documents")}>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<FileField
						compact
						kind="document"
						label={t("admin.shared.stagedCc.athlete")}
						file={athleteFile}
						disabled={savedWithout !== null}
						onPick={setAthleteFile}
						onRemove={() => setAthleteFile(undefined)}
					/>
					{mode === "create" && (
						<FileField
							compact
							kind="document"
							label={t("admin.shared.stagedCc.parent")}
							file={guardianFile}
							disabled={savedWithout !== null}
							onPick={setGuardianFile}
							onRemove={() => setGuardianFile(undefined)}
						/>
					)}
				</div>
			</FormSection>

			<FormSection title={t(`gendered.${genderKey(athlete.gender)}.coachChildLabel`)}>
				<CoachChildField gender={athlete.gender} coach={coach} onChange={setCoach} hideLabel />
			</FormSection>

			<FormSection title={t("admin.athletes.form.siblingsTitle")}>
				<SiblingsPicker value={siblings} onChange={setSiblings} />
			</FormSection>
		</AdminEntityForm>
	);
}
