import { useState } from "react";
import { Dialog } from "@/components/ui";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { t } from "@/i18n";
import { EquipmentItemsTab } from "./config/EquipmentItemsTab";
import { EquipmentKitsTab } from "./config/EquipmentKitsTab";

type Tab = "items" | "kits";

interface EquipmentConfigDialogProps {
	open: boolean;
	onClose: () => void;
	/** The tab to open on; items when left out. */
	initialTab?: Tab;
}

export function EquipmentConfigDialog({
	open,
	onClose,
	initialTab = "items",
}: Readonly<EquipmentConfigDialogProps>) {
	const [tab, setTab] = useState<Tab>(initialTab);

	return (
		<Dialog
			open={open}
			onClose={onClose}
			title={t("admin.equipment.config.title")}
			maxWidth="max-w-3xl"
		>
			<div className="space-y-4">
				<SegmentedControl
					fill={false}
					legend={t("admin.equipment.config.title")}
					name="equipment-config"
					options={[
						{ value: "items", label: t("admin.equipment.config.tabItems") },
						{ value: "kits", label: t("admin.equipment.config.tabKits") },
					]}
					value={tab}
					onChange={setTab}
				/>

				{/* Tab content */}
				{tab === "items" && <EquipmentItemsTab />}
				{tab === "kits" && <EquipmentKitsTab />}
			</div>
		</Dialog>
	);
}
