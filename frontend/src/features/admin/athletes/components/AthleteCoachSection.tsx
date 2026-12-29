import { useState } from "react";
import type { Coach } from "@/api/coaches";
import {
	type AthleteCoachFamily,
	fetchAthleteCoachFamily,
	unlinkCoachChild,
} from "@/api/coachFamily";
import { CoachTypeahead } from "@/components/form";
import { Alert, ConfirmDialog, LoadingState } from "@/components/ui";
import { LinkCoachChildDialog } from "@/features/admin/coaches/components/LinkCoachChildDialog";
import { type FamilyLink, FamilyLinkList } from "@/features/admin/shared/FamilyLinkList";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { genderKey } from "@/utils/genderKey";

function toLinks(family: AthleteCoachFamily): FamilyLink[] {
	return family.coaches.map((coach) => ({
		id: coach.coachId,
		name: coach.name,
		to: `/admin/equipa-tecnica/${coach.coachId}`,
		tags: [
			...(coach.guardian ? [t("admin.coachFamily.guardianTag")] : []),
			...(coach.active ? [] : [t("admin.coachFamily.inactiveTag")]),
		],
		removable: coach.linked,
		avatar: { photoUrl: coach.photoUrl ?? null },
	}));
}

/** The coaches who are this athlete's parents, whether or not they are the guardian. */
export function AthleteCoachSection({
	athleteId,
	athleteName,
	athleteGender,
}: Readonly<{ athleteId: string; athleteName: string; athleteGender: string }>) {
	const family = useAsync(() => fetchAthleteCoachFamily(athleteId), [athleteId]);
	const [picked, setPicked] = useState<Coach | null>(null);
	const [removing, setRemoving] = useState<FamilyLink | null>(null);
	const [error, setError] = useState<string | null>(null);

	async function handleRemove() {
		if (!removing) return;
		const { id } = removing;
		setRemoving(null);
		setError(null);
		try {
			await unlinkCoachChild(id, athleteId);
			family.reload();
		} catch (e) {
			setError(errorMessage(e, t("admin.coachFamily.error")));
		}
	}

	if (family.status === "loading") {
		return <LoadingState />;
	}
	if (family.status === "error") {
		return <p className="text-sm text-text-light">{t("common.panel.loadError")}</p>;
	}

	return (
		<div className="space-y-4">
			{error && <Alert>{error}</Alert>}
			<FamilyLinkList
				links={toLinks(family.data)}
				emptyText={t("admin.coachFamily.noCoach")}
				onRemove={setRemoving}
			/>
			<CoachTypeahead onSelect={setPicked} />
			{picked && (
				<LinkCoachChildDialog
					coach={picked}
					athlete={{ id: athleteId, name: athleteName, gender: athleteGender }}
					onCancel={() => setPicked(null)}
					onLinked={() => {
						setPicked(null);
						family.reload();
					}}
				/>
			)}
			<ConfirmDialog
				open={removing !== null}
				title={t("admin.coachFamily.unlinkTitle")}
				message={t(`gendered.${genderKey(athleteGender)}.coachChildUnlinkMessage`, {
					athlete: athleteName,
					coach: removing?.name ?? "",
				})}
				confirmLabel={t("admin.coachFamily.unlinkBtn")}
				onConfirm={handleRemove}
				onCancel={() => setRemoving(null)}
			/>
		</div>
	);
}
