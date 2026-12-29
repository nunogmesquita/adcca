import { useCallback, useRef, useState } from "react";
import { type AthleteListItem, fetchAthletes } from "@/api/athletes";
import type { Coach } from "@/api/coaches";
import { type CoachFamily, fetchCoachFamily, unlinkCoachChild } from "@/api/coachFamily";
import { Alert, ConfirmDialog, EntityLink, LoadingState } from "@/components/ui";
import { Typeahead, type TypeaheadItem } from "@/components/ui/Typeahead";
import { type FamilyLink, FamilyLinkList } from "@/features/admin/shared/FamilyLinkList";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { genderKey } from "@/utils/genderKey";
import { matchesSearch as matchesWords } from "@/utils/nameSearch";
import { LinkCoachChildDialog } from "./LinkCoachChildDialog";

function toLinks(family: CoachFamily): FamilyLink[] {
	return family.children.map((child) => ({
		id: child.athleteId,
		name: child.name,
		to: `/admin/atletas/${child.athleteId}`,
		tags: [
			...(child.guardian ? [t("admin.coachFamily.guardianTag")] : []),
			...(child.archived ? [t(`gendered.${genderKey(child.gender)}.archived`)] : []),
		],
		removable: child.linked,
		avatar: { photoUrl: child.photoUrl },
	}));
}

/** A coach's children, and their guardian record if they are also an encarregado de educação. */
export function CoachFamilySection({ coach }: Readonly<{ coach: Coach }>) {
	const family = useAsync(() => fetchCoachFamily(coach.id), [coach.id]);
	const [picked, setPicked] = useState<AthleteListItem | null>(null);
	const [removing, setRemoving] = useState<FamilyLink | null>(null);
	const [error, setError] = useState<string | null>(null);
	const athletes = useRef<Promise<AthleteListItem[]> | null>(null);

	const handleSearch = useCallback(async (query: string): Promise<TypeaheadItem[]> => {
		athletes.current ??= fetchAthletes();
		return (await athletes.current)
			.filter((a) => matchesWords(query, a.name))
			.slice(0, 10)
			.map((a) => ({ id: a.id, label: a.name, sublabel: a.parentName, data: a }));
	}, []);

	async function handleRemove() {
		if (!removing) return;
		const { id } = removing;
		setRemoving(null);
		setError(null);
		try {
			await unlinkCoachChild(coach.id, id);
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
			{family.data.guardianRecords.length > 0 && (
				<p className="text-sm text-on-surface">
					{t("admin.coachFamily.alsoGuardian")}{" "}
					{family.data.guardianRecords.map((record, i) => (
						<span key={record.parentId}>
							{i > 0 && ", "}
							<EntityLink
								to={`/admin/encarregados-educacao/${record.parentId}`}
								className="font-medium"
							>
								{record.name}
							</EntityLink>
						</span>
					))}
				</p>
			)}
			<FamilyLinkList
				links={toLinks(family.data)}
				emptyText={t("admin.coachFamily.noChildren")}
				onRemove={setRemoving}
			/>
			{coach.active && (
				<Typeahead
					placeholder={t("admin.coachFamily.addChild")}
					onSearch={handleSearch}
					onSelect={(item) => setPicked(item.data as AthleteListItem)}
					minChars={2}
				/>
			)}
			{picked && (
				<LinkCoachChildDialog
					coach={coach}
					athlete={picked}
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
				message={t(
					`gendered.${genderKey(family.data.children.find((c) => c.athleteId === removing?.id)?.gender)}.coachChildUnlinkMessage`,
					{
						athlete: removing?.name ?? "",
						coach: coach.name,
					},
				)}
				confirmLabel={t("admin.coachFamily.unlinkBtn")}
				onConfirm={handleRemove}
				onCancel={() => setRemoving(null)}
			/>
		</div>
	);
}
