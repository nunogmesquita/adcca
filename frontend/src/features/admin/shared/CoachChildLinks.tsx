import { type ReactNode, useState } from "react";
import { type FamilyCoach, unlinkCoachChild } from "@/api/coachFamily";
import { Alert, ConfirmDialog } from "@/components/ui";
import {
	LinkCoachChildDialog,
	type NewCoachChild,
} from "@/features/admin/coaches/components/LinkCoachChildDialog";
import { useAction } from "@/hooks/useAction";
import { t } from "@/i18n";
import { genderKey } from "@/utils/genderKey";
import { type FamilyLink, FamilyLinkList } from "./FamilyLinkList";

/** A coach in the list of someone's family. */
export function coachLink(coach: FamilyCoach): FamilyLink {
	return {
		id: coach.coachId,
		name: coach.name,
		to: `/admin/equipa-tecnica/${coach.coachId}`,
		tags: [
			...(coach.guardian ? [t("admin.coachFamily.guardianTag")] : []),
			...(coach.active ? [] : [t("admin.coachFamily.inactiveTag")]),
		],
		removable: coach.linked,
		avatar: { photoUrl: coach.photoUrl ?? null },
	};
}

interface CoachChild {
	readonly coach: { readonly id: string; readonly name: string };
	readonly athlete: { readonly id: string; readonly name: string; readonly gender: string };
}

interface CoachChildLinksProps {
	readonly links: FamilyLink[];
	readonly emptyText: string;
	/** Whose link this one is. */
	readonly pairOf: (link: FamilyLink) => CoachChild;
	/** The search for who else to link. */
	readonly search: (pick: (pair: NewCoachChild) => void) => ReactNode;
	/** After a link is made or removed. */
	readonly onChanged: () => void;
}

/** Which athletes are children of which coaches, seen from either side: links them and unlinks them. */
export function CoachChildLinks({
	links,
	emptyText,
	pairOf,
	search,
	onChanged,
}: CoachChildLinksProps) {
	const [linking, setLinking] = useState<NewCoachChild | null>(null);
	const [unlinking, setUnlinking] = useState<CoachChild | null>(null);
	const removal = useAction(t("admin.coachFamily.error"));

	async function unlink({ coach, athlete }: CoachChild) {
		if (await removal.run(() => unlinkCoachChild(coach.id, athlete.id))) onChanged();
		setUnlinking(null);
	}

	return (
		<div className="space-y-4">
			{removal.error && <Alert>{removal.error}</Alert>}
			<FamilyLinkList
				links={links}
				emptyText={emptyText}
				onRemove={(link) => setUnlinking(pairOf(link))}
			/>
			{search(setLinking)}
			{linking && (
				<LinkCoachChildDialog
					{...linking}
					onCancel={() => setLinking(null)}
					onLinked={() => {
						setLinking(null);
						onChanged();
					}}
				/>
			)}
			{unlinking && (
				<ConfirmDialog
					open
					title={t("admin.coachFamily.unlinkTitle")}
					message={t(`gendered.${genderKey(unlinking.athlete.gender)}.coachChildUnlinkMessage`, {
						athlete: unlinking.athlete.name,
						coach: unlinking.coach.name,
					})}
					confirmLabel={t("admin.coachFamily.unlinkBtn")}
					loading={removal.busy}
					onConfirm={() => unlink(unlinking)}
					onCancel={() => setUnlinking(null)}
				/>
			)}
		</div>
	);
}
