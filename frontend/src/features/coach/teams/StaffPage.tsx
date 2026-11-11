import { useCallback, useEffect, useState } from "react";
import {
	addStaffMember,
	createStaffPerson,
	fetchStaff,
	fetchStaffCandidates,
	removeStaffMember,
	setStaffFunctions,
	type TeamStaffMember,
	teamStaffFunctions,
} from "@/api/coachTeams";
import { Alert, ConfirmDialog, CreateButton, EmptyState } from "@/components/ui";
import { t } from "@/i18n";
import { AddStaffDialog } from "../components/AddStaffDialog";
import { StaffFunctionsDialog } from "../components/StaffFunctionsDialog";
import { StaffMemberCard } from "../components/StaffMemberCard";
import { TeamNivelField } from "../components/TeamNivelField";
import { TeamTacticsField } from "../components/TeamTacticsField";
import { useCoachProfile } from "../profile/CoachProfileContext";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

/** The team's technical staff: who is on it and what each person does. */
export function StaffPage() {
	const { teamId, onStaffChange, nivel, tactics, onNivelChange, onTacticsChange } =
		useTeamContext();
	const features = useTeamFeatures();
	const { profile } = useCoachProfile();
	const [staff, setStaff] = useState<TeamStaffMember[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [adding, setAdding] = useState(false);
	const [editing, setEditing] = useState<TeamStaffMember | null>(null);
	const [removing, setRemoving] = useState<TeamStaffMember | null>(null);
	const [removeBusy, setRemoveBusy] = useState(false);

	useEffect(() => {
		let cancelled = false;
		setLoading(true);
		setError(null);
		fetchStaff(teamId)
			.then((data) => {
				if (!cancelled) setStaff(data);
			})
			.catch((err) => {
				if (!cancelled) {
					setStaff([]);
					setError(err instanceof Error ? err.message : t("coach.staff.errorLoad"));
				}
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [teamId]);

	useEffect(() => {
		if (!loading && !error)
			onStaffChange?.(staff.map((m) => ({ id: m.coachId, name: m.name, photoUrl: m.photoUrl })));
	}, [staff, loading, error, onStaffChange]);

	const search = useCallback((query: string) => fetchStaffCandidates(teamId, query), [teamId]);

	const confirmRemove = async () => {
		if (!removing) return;
		setRemoveBusy(true);
		try {
			setStaff(await removeStaffMember(teamId, removing.coachId));
			setRemoving(null);
		} catch (err) {
			setRemoving(null);
			setError(err instanceof Error ? err.message : t("coach.staff.errorSave"));
		} finally {
			setRemoveBusy(false);
		}
	};

	return (
		<div className="space-y-6">
			{features.tagging && (
				<TeamNivelField
					teamId={teamId}
					nivel={nivel ?? null}
					onChange={(next) => onNivelChange?.(next)}
				/>
			)}
			{features.tactics && (
				<TeamTacticsField
					teamId={teamId}
					tactics={tactics ?? []}
					onChange={(next) => onTacticsChange?.(next)}
				/>
			)}
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div>
					<h2 className="text-lg font-semibold text-on-surface">{t("coach.staff.title")}</h2>
					<p className="mt-1 max-w-xl text-sm text-text-light">{t("coach.staff.subtitle")}</p>
				</div>
				<CreateButton label={t("coach.staff.add")} onClick={() => setAdding(true)} />
			</div>

			{error && <Alert>{error}</Alert>}
			{loading && <p className="text-sm text-text-light">{t("coach.staff.loading")}</p>}
			{!loading && !error && staff.length === 0 && (
				<EmptyState variant="card" message={t("coach.staff.empty")} />
			)}

			{staff.length > 0 && (
				<ul className="space-y-3">
					{staff.map((member) => (
						<StaffMemberCard
							key={member.coachId}
							member={member}
							isSelf={member.coachId === profile?.id}
							onEditFunctions={() => setEditing(member)}
							onRemove={() => setRemoving(member)}
						/>
					))}
				</ul>
			)}

			{adding && (
				<AddStaffDialog
					search={search}
					onAddExisting={async (coachId, functions) => {
						setStaff(await addStaffMember(teamId, coachId, functions));
						setAdding(false);
					}}
					onCreate={async (person) => {
						setStaff(await createStaffPerson(teamId, person));
						setAdding(false);
					}}
					onClose={() => setAdding(false)}
					goalkeeper={features.goalkeeper}
				/>
			)}

			{editing && (
				<StaffFunctionsDialog
					name={editing.name}
					initial={editing.functions}
					options={teamStaffFunctions(
						features.goalkeeper,
						editing.kind === "STAFF" ? editing.roles.map((r) => r.function) : undefined,
					)}
					onSave={async (functions) => {
						setStaff(await setStaffFunctions(teamId, editing.coachId, functions));
						setEditing(null);
					}}
					onClose={() => setEditing(null)}
				/>
			)}

			<ConfirmDialog
				open={removing !== null}
				title={t("coach.staff.removeTitle", { name: removing?.name ?? "" })}
				message={t("coach.staff.removeMessage", { name: removing?.name ?? "" })}
				confirmLabel={t("coach.staff.removeConfirm")}
				loading={removeBusy}
				loadingText={t("common.saving")}
				onConfirm={confirmRemove}
				onCancel={() => setRemoving(null)}
			/>
		</div>
	);
}
