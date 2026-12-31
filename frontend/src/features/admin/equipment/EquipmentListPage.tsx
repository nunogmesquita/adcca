import { type ReactNode, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Button } from "@/components/ui";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { t } from "@/i18n";
import { CreateEquipmentOrderForm } from "./CreateEquipmentOrderForm";
import { EquipmentConfigDialog } from "./EquipmentConfigDialog";
import { EquipmentExportDialog } from "./EquipmentExportDialog";
import { EquipmentTabs } from "./EquipmentTabs";
import type { OrderExport } from "./orderExport";

interface EquipmentListPageProps {
	readonly subtitle: string;
	readonly seasonSelector?: ReactNode;
	/** What "Exportar detalhado" exports: the orders the list shows now. */
	readonly orderExport: OrderExport;
	/** The list. */
	readonly children: ReactNode;
}

/**
 * The page around either list of equipment orders, the club's and the Loja's: the tabs between them
 * and the three buttons both have, to set up articles and kits, export in detail and add an order.
 */
export function EquipmentListPage({
	subtitle,
	seasonSelector,
	orderExport,
	children,
}: EquipmentListPageProps) {
	const navigate = useNavigate();
	const [creating, setCreating] = useState(false);
	const [exporting, setExporting] = useState(false);
	// The notification bell links here to put a kit right.
	const [searchParams, setSearchParams] = useSearchParams();
	const configTab = searchParams.get("config") === "kits" ? "kits" : null;
	const [configuring, setConfiguring] = useState(configTab !== null);

	if (creating) {
		return (
			<CreateEquipmentOrderForm
				onSave={(id) => {
					setCreating(false);
					navigate(`/admin/equipamentos/${id}`);
				}}
				onCancel={() => setCreating(false)}
			/>
		);
	}

	return (
		<AdminListPage
			title={t("admin.equipment.title")}
			subtitle={subtitle}
			createLabel={t("admin.equipment.createLabel")}
			onCreate={() => setCreating(true)}
			seasonSelector={seasonSelector}
			menuActions={[
				{
					key: "config",
					label: t("admin.equipment.configBtn"),
					icon: "settings",
					onSelect: () => setConfiguring(true),
				},
				{
					key: "export",
					label: t("admin.equipment.exportAdvanced"),
					icon: "download",
					onSelect: () => setExporting(true),
				},
			]}
			actions={
				<>
					<Button variant="outline" onClick={() => setConfiguring(true)}>
						{t("admin.equipment.configBtn")}
					</Button>
					<Button variant="outline" onClick={() => setExporting(true)}>
						{t("admin.equipment.exportAdvanced")}
					</Button>
				</>
			}
		>
			<EquipmentTabs />
			{children}
			<EquipmentExportDialog
				{...orderExport}
				open={exporting}
				onClose={() => setExporting(false)}
			/>
			<EquipmentConfigDialog
				open={configuring}
				initialTab={configTab ?? "items"}
				onClose={() => {
					setConfiguring(false);
					if (configTab) setSearchParams({}, { replace: true });
				}}
			/>
		</AdminListPage>
	);
}
