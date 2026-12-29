import { useEffect, useState } from "react";
import { changeGuardian, type GuardianTarget } from "@/api/athleteLifecycle";
import type { Coach } from "@/api/coaches";
import { fetchParentById, type ParentSearchResult } from "@/api/parents";
import { CoachTypeahead, ParentTypeahead, SelectField } from "@/components/form";
import { Alert, Button, ChipGroup, Dialog, DialogFooter } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { RELATIONS } from "@/data/constants";
import {
	EMPTY_NEW_PARENT,
	isNewParentValid,
	type NewParentDraft,
	NewParentFields,
	toCreateParent,
} from "@/features/admin/shared/NewParentFields";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";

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
	const [draft, setDraft] = useState<NewParentDraft>(EMPTY_NEW_PARENT);
	// The relation of a coach who becomes the guardian.
	const [relation, setRelation] = useState("");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	// Whether the current parent keeps another active athlete (else it is archived after the change).
	const [currentKeepsAthletes, setCurrentKeepsAthletes] = useState(true);

	useEffect(() => {
		fetchParentById(currentParentId, true)
			.then((p) => setCurrentKeepsAthletes(p.athletes.some((a) => a.id !== athleteId)))
			.catch(reportRequestFailure);
	}, [currentParentId, athleteId]);

	const ready = {
		existing: picked !== null && picked.id !== currentParentId,
		create: isNewParentValid(draft),
		coach: coach !== null && relation !== "",
	}[mode];

	function target(): GuardianTarget {
		if (mode === "existing" && picked) return { parentId: picked.id };
		if (mode === "coach" && coach) return { coachId: coach.id, relation };
		return { newParent: toCreateParent(draft) };
	}

	async function handleConfirm() {
		setSaving(true);
		setError(null);
		try {
			await changeGuardian(athleteId, target());
			onChanged();
		} catch (e) {
			setError(errorMessage(e, t("admin.athletes.guardian.error")));
			setSaving(false);
		}
	}

	return (
		<Dialog open onClose={onClose} title={t("admin.athletes.guardian.title")}>
			<div className="space-y-4 text-sm text-text-light">
				<p>{t("admin.athletes.guardian.current", { name: currentParentName })}</p>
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
						<SelectField
							label={t("admin.parents.form.relationLabel")}
							value={relation}
							options={RELATIONS.map((r) => ({ value: r.key, label: r.label }))}
							onChange={setRelation}
							placeholder={t("admin.parents.form.relationPlaceholder")}
							required
						/>
					</div>
				)}
				{mode === "create" && <NewParentFields value={draft} onChange={setDraft} />}
				<p>{t("admin.athletes.guardian.explain", { from: currentParentName })}</p>
				{!currentKeepsAthletes && (
					<Alert tone="info">
						{t("admin.athletes.guardian.leftWithout", { from: currentParentName })}
					</Alert>
				)}
				{error && <Alert>{error}</Alert>}
			</div>
			<DialogFooter>
				<Button variant="outline" onClick={onClose} disabled={saving}>
					{t("common.cancel")}
				</Button>
				<Button
					onClick={handleConfirm}
					loading={saving}
					loadingText={t("common.saving")}
					disabled={!ready}
				>
					{t("admin.athletes.guardian.confirm")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
