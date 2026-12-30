import { useEffect, useState } from "react";
import { changeGuardian, type GuardianTarget } from "@/api/athleteLifecycle";
import type { Coach } from "@/api/coaches";
import { fetchParentById, type ParentSearchResult } from "@/api/parents";
import { CoachTypeahead, ParentTypeahead, RelationField } from "@/components/form";
import { Alert, ChipGroup, FormDialog } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { GuardianFields } from "@/features/admin/shared/GuardianFields";
import {
	EMPTY_GUARDIAN,
	guardianProblem,
	guardianRequest,
} from "@/features/admin/shared/personValues";
import { t } from "@/i18n";

interface ChangeGuardianDialogProps {
	athleteId: string;
	currentParentId: string;
	currentParentName: string;
	onClose: () => void;
	onChanged: () => void;
}

type Mode = "existing" | "create" | "coach";

/** Moves the athlete to another guardian: an existing one, a new one, or a coach. */
export function ChangeGuardianDialog({
	athleteId,
	currentParentId,
	currentParentName,
	onClose,
	onChanged,
}: Readonly<ChangeGuardianDialogProps>) {
	const [mode, setMode] = useState<Mode>("existing");
	const [picked, setPicked] = useState<ParentSearchResult | null>(null);
	const [coach, setCoach] = useState<Coach | null>(null);
	const [draft, setDraft] = useState(EMPTY_GUARDIAN);
	// The relation of a coach who becomes the guardian.
	const [relation, setRelation] = useState("");
	// Whether the current parent keeps another active athlete (else it is archived after the change).
	const [currentKeepsAthletes, setCurrentKeepsAthletes] = useState(true);

	useEffect(() => {
		fetchParentById(currentParentId, true)
			.then((p) => setCurrentKeepsAthletes(p.athletes.some((a) => a.id !== athleteId)))
			.catch(reportRequestFailure);
	}, [currentParentId, athleteId]);

	const ready = {
		existing: picked !== null && picked.id !== currentParentId,
		create: guardianProblem(draft) === null,
		coach: coach !== null && relation !== "",
	}[mode];

	function target(): GuardianTarget {
		if (mode === "existing" && picked) return { parentId: picked.id };
		if (mode === "coach" && coach) return { coachId: coach.id, relation };
		return { newParent: guardianRequest(draft) };
	}

	return (
		<FormDialog
			title={t("admin.athletes.guardian.title")}
			submitLabel={t("admin.athletes.guardian.confirm")}
			submitDisabled={!ready}
			onSubmit={async () => {
				await changeGuardian(athleteId, target());
				onChanged();
			}}
			onClose={onClose}
		>
			<p className="text-sm text-text-light">
				{t("admin.athletes.guardian.current", { name: currentParentName })}
			</p>
			<ChipGroup
				legend={t("admin.athletes.guardian.title")}
				hideLegend
				name="guardian-mode"
				fill
				options={[
					{ value: "existing", label: t("admin.athletes.guardian.existing") },
					{ value: "create", label: t("admin.athletes.guardian.create") },
					{ value: "coach", label: t("admin.athletes.guardian.coach") },
				]}
				value={mode}
				onChange={setMode}
			/>
			{mode === "existing" && (
				<ParentTypeahead value={picked} onSelect={setPicked} onClear={() => setPicked(null)} />
			)}
			{mode === "coach" && (
				<div className="space-y-3">
					<CoachTypeahead value={coach} onSelect={setCoach} onClear={() => setCoach(null)} />
					<RelationField value={relation} onChange={setRelation} />
				</div>
			)}
			{mode === "create" && (
				<GuardianFields value={draft} onChange={setDraft} contactOnly inDialog />
			)}
			<p className="text-sm text-text-light">
				{t("admin.athletes.guardian.explain", { from: currentParentName })}
			</p>
			{!currentKeepsAthletes && (
				<Alert tone="info">
					{t("admin.athletes.guardian.leftWithout", { from: currentParentName })}
				</Alert>
			)}
		</FormDialog>
	);
}
