import { useState } from "react";
import {
	createKitGroup,
	deleteKitGroup,
	fetchEquipmentItems,
	fetchKitGroups,
	type KitGroupResponse,
	updateKitGroup,
} from "@/api/equipment";
import { Alert, Button, ConfirmDialog, LoadError, LoadingState } from "@/components/ui";
import { CreateButton } from "@/components/ui/CreateButton";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { kitLabel } from "@/utils/kitLabel";
import { money } from "@/utils/money";
import { EquipmentKitForm, type KitFormData } from "./EquipmentKitForm";

export function EquipmentKitsTab() {
	const loaded = useAsync(async () => {
		const [kits, items] = await Promise.all([fetchKitGroups(), fetchEquipmentItems()]);
		return { kits, items };
	}, []);
	const [editing, setEditing] = useState<KitGroupResponse | "new" | null>(null);
	const [deleting, setDeleting] = useState<KitGroupResponse | null>(null);
	const change = useAction();

	if (loaded.status === "loading") return <LoadingState />;
	if (loaded.status === "error") return <LoadError onRetry={loaded.reload} />;
	const { kits, items } = loaded.data;

	const setKits = (next: (kits: KitGroupResponse[]) => KitGroupResponse[]) =>
		loaded.setData((now) => ({ ...now, kits: next(now.kits) }));

	const save = (kit: KitFormData) =>
		change.run(async () => {
			if (editing === "new") {
				const created = await createKitGroup(kit);
				setKits((all) => [...all, created]);
			} else if (editing) {
				const updated = await updateKitGroup(editing.name, kit);
				setKits((all) => all.map((k) => (k.name === editing.name ? updated : k)));
			}
			setEditing(null);
		});

	const remove = async (kit: KitGroupResponse) => {
		await change.run(async () => {
			await deleteKitGroup(kit.name);
			setKits((all) => all.filter((k) => k.name !== kit.name));
		});
		setDeleting(null);
	};

	if (editing) {
		return (
			<EquipmentKitForm
				kit={editing === "new" ? null : editing}
				items={items}
				saving={change.busy}
				error={change.error}
				onSave={save}
				onCancel={() => {
					change.setError(null);
					setEditing(null);
				}}
			/>
		);
	}

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<span className="text-sm text-text-light">
					{t("admin.equipment.config.kitCount", { count: String(kits.length) })}
				</span>
				<CreateButton
					inSection
					label={t("admin.equipment.config.newKit")}
					onClick={() => setEditing("new")}
				/>
			</div>

			{change.error && <Alert>{change.error}</Alert>}

			{/* Kits list */}
			<div className="space-y-2 max-h-[400px] overflow-y-auto">
				{kits.map((kit) => (
					<KitRow
						key={kit.name}
						kit={kit}
						onEdit={() => setEditing(kit)}
						onDelete={() => setDeleting(kit)}
					/>
				))}
				{kits.length === 0 && (
					<p className="text-xs text-text-light text-center py-4">
						{t("admin.equipment.config.kitNoItems")}
					</p>
				)}
			</div>

			{/* Delete confirmation */}
			{deleting && (
				<ConfirmDialog
					open
					title={t("admin.equipment.config.deleteKitTitle")}
					message={t("admin.equipment.config.deleteKitMessage", { name: deleting.name })}
					confirmLabel={t("common.delete")}
					onConfirm={() => remove(deleting)}
					onCancel={() => setDeleting(null)}
					loading={change.busy}
				/>
			)}
		</div>
	);
}

function KitRow({
	kit,
	onEdit,
	onDelete,
}: Readonly<{
	kit: KitGroupResponse;
	onEdit: () => void;
	onDelete: () => void;
}>) {
	return (
		<div className="flex items-center gap-3 rounded-lg border border-border px-4 py-3">
			<div className="flex-1 min-w-0">
				<p className="text-sm font-medium text-on-surface">{kitLabel(kit.name)}</p>
				<p className="text-xs text-text-light">
					{money(kit.price)}
					<span className="ml-2">
						• {t("admin.equipment.itemsCount", { count: String(kitUnits(kit)) })}
					</span>
				</p>
				<p className="text-xs text-text-light">
					{kit.activities.length > 0
						? t("admin.equipment.config.kitUsedIn", {
								list: kit.activities.map((a) => a.label).join(", "),
							})
						: t("admin.equipment.config.kitUnused")}
				</p>
			</div>
			<div className="flex gap-1">
				<Button size="sm" variant="ghost" onClick={onEdit}>
					{t("common.edit")}
				</Button>
				<Button size="sm" variant="danger" onClick={onDelete}>
					{t("common.delete")}
				</Button>
			</div>
		</div>
	);
}

/** How many pieces one kit holds: its items, each counted as many times as the kit holds it. */
function kitUnits(kit: KitGroupResponse): number {
	return kit.itemIds.reduce((sum, id) => sum + (kit.itemQuantities[id] ?? 1), 0);
}
