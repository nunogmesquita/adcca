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
import { RELATIONS } from "@/data/constants";
import { type FamilyLink, FamilyLinkList } from "@/features/admin/shared/FamilyLinkList";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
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

const relationLabel = (key: string) => RELATIONS.find((r) => r.key === key)?.label ?? key;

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
	const [error, setError] = useState<string | null>(null);

	async function run(action: () => Promise<void>, after: () => void) {
		setError(null);
		try {
			await action();
			after();
		} catch (e) {
			setError(errorMessage(e, t("admin.athletes.coGuardians.error")));
		}
	}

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
			{error && <Alert>{error}</Alert>}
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
					if (target) run(() => removeCoGuardian(athleteId, target.parentId), list.reload);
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
					if (target) run(() => promoteCoGuardian(athleteId, target.parentId), onGuardianChanged);
				}}
				onCancel={() => setPromoting(null)}
			/>
		</div>
	);
}
