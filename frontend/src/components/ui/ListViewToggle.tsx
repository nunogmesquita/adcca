import { ViewToggle } from "@/components/ui";
import type { ListView } from "@/hooks/useListView";
import { t } from "@/i18n";

interface ListViewToggleProps {
	/** Radio group name, unique on the page. */
	readonly name: string;
	readonly value: ListView;
	readonly onChange: (view: ListView) => void;
}

/** The switch between the table and the photo grid on the lists of people, in admin and coach. */
export function ListViewToggle({ name, value, onChange }: ListViewToggleProps) {
	return (
		<ViewToggle
			legend={t("listView.legend")}
			name={name}
			options={[
				{ value: "table", label: t("listView.table"), icon: "view_list" },
				{ value: "photos", label: t("listView.photos"), icon: "grid_view" },
			]}
			value={value}
			onChange={onChange}
		/>
	);
}
