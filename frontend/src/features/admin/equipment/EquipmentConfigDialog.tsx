import { useState } from "react";
import { Button, Dialog } from "@/components/ui";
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
				{/* Tab switcher */}
				<div className="flex gap-2 border-b border-border pb-2">
					<Button
						size="sm"
						variant={tab === "items" ? "primary" : "outline"}
						onClick={() => setTab("items")}
					>
						{t("admin.equipment.config.tabItems")}
					</Button>
					<Button
						size="sm"
						variant={tab === "kits" ? "primary" : "outline"}
						onClick={() => setTab("kits")}
					>
						{t("admin.equipment.config.tabKits")}
					</Button>
				</div>

				{/* Tab content */}
				{tab === "items" && <EquipmentItemsTab />}
				{tab === "kits" && <EquipmentKitsTab />}
			</div>
		</Dialog>
	);
}
