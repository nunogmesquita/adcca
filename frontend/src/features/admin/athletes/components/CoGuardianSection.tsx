import { useState } from "react";
import {
	type CoGuardian,
	fetchCoGuardians,
	promoteCoGuardian,
	removeCoGuardian,
} from "@/api/coGuardians";
import { Alert, Button, ConfirmDialog, ICONS, Icon, LoadingState } from "@/components/ui";
import { IconButton } from "@/components/ui/IconButton";
import { usePanelBase } from "@/contexts/ReadOnlyContext";
import { relationLabel } from "@/data/constants";
import { type FamilyLink, FamilyLinkList } from "@/features/admin/shared/FamilyLinkList";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { AddCoGuardianDialog } from "./AddCoGuardianDialog";

interface CoGuardianSectionProps {
	athleteId: string;
	athleteName: string;
	mainParentId: string;
	mainParentName: string;
	/** Archived athletes keep their co-guardians but take no new ones. */
	editable: boolean;
	/** After a promotion the athlete has a new main guardian, so the page reloads. */
	onGuardianChanged: () => void;
}

/** Who besides the main guardian follows the athlete in the parent portal. */
export function CoGuardianSection({
	athleteId,
	athleteName,
	mainParentId,
	mainParentName,
	editable,
	onGuardianChanged,
}: Readonly<CoGuardianSectionProps>) {
	const panelBase = usePanelBase();
	const list = useAsync(() => fetchCoGuardians(athleteId), [athleteId, mainParentId]);
	const [adding, setAdding] = useState(false);
	const [removing, setRemoving] = useState<CoGuardian | null>(null);
	const [promoting, setPromoting] = useState<CoGuardian | null>(null);
	const change = useAction(t("admin.athletes.coGuardians.error"));

	const apply = (work: () => Promise<void>, after: () => void) =>
		change.run(async () => {
			await work();
			after();
		});

	if (list.status === "loading") return <LoadingState />;
	if (list.status === "error") {
		return <p className="text-sm text-text-light">{t("common.panel.loadError")}</p>;
	}

	const byId = new Map(list.data.map((c) => [c.parentId, c]));
	const links: FamilyLink[] = list.data.map((c) => ({
		id: c.parentId,
		name: c.name,
		to: `${panelBase}/encarregados-educacao/${c.parentId}`,
		tags: [relationLabel(c.relation)],
		removable: editable,
	}));

	return (
		<div className="space-y-4">
			<p className="text-sm text-text-light">
				{t("admin.athletes.coGuardians.intro", { athlete: athleteName })}
			</p>
			{change.error && <Alert>{change.error}</Alert>}
			<FamilyLinkList
				links={links}
				emptyText={t("admin.athletes.coGuardians.empty")}
				onRemove={(link) => setRemoving(byId.get(link.id) ?? null)}
				renderActions={(link) =>
					editable && (
						<IconButton
							icon={ICONS.guardian}
							label={t("admin.athletes.coGuardians.promoteLabel", { name: link.name })}
							title={t("admin.athletes.coGuardians.promote")}
							tone="primary"
							className="ml-1"
							onClick={() => setPromoting(byId.get(link.id) ?? null)}
						/>
					)
				}
			/>
			{editable && (
				<Button variant="outline" onClick={() => setAdding(true)}>
					<Icon name={ICONS.add} size={18} />
					{t("admin.athletes.coGuardians.add")}
				</Button>
			)}
			{adding && (
				<AddCoGuardianDialog
					athleteId={athleteId}
					mainParentId={mainParentId}
					onClose={() => setAdding(false)}
					onAdded={() => {
						setAdding(false);
						list.reload();
					}}
				/>
			)}
			<ConfirmDialog
				open={removing !== null}
				title={t("admin.athletes.coGuardians.removeTitle")}
				message={t("admin.athletes.coGuardians.removeMessage", {
					name: removing?.name ?? "",
					athlete: athleteName,
				})}
				confirmLabel={t("admin.athletes.coGuardians.removeBtn")}
				onConfirm={() => {
					const target = removing;
					setRemoving(null);
					if (target) apply(() => removeCoGuardian(athleteId, target.parentId), list.reload);
				}}
				onCancel={() => setRemoving(null)}
			/>
			<ConfirmDialog
				open={promoting !== null}
				title={t("admin.athletes.coGuardians.promoteTitle")}
				message={t("admin.athletes.coGuardians.promoteMessage", {
					co: promoting?.name ?? "",
					main: mainParentName,
					athlete: athleteName,
				})}
				confirmLabel={t("admin.athletes.coGuardians.promote")}
				onConfirm={() => {
					const target = promoting;
					setPromoting(null);
					if (target) apply(() => promoteCoGuardian(athleteId, target.parentId), onGuardianChanged);
				}}
				onCancel={() => setPromoting(null)}
			/>
		</div>
	);
}
