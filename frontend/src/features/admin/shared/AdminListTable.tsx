import { DataTable, type DataTableProps } from "@/components/table/DataTable";
import type { AdminListResult } from "./useAdminList";

/** What the page may still choose, e.g. columns a coach is not shown. */
type FromListOrPage = "columns" | "exportColumns" | "exportData";
type FromList = "grouping" | "rows" | "sortField" | "sortDir" | "onSort" | "totalCount";

type AdminListTableProps<T extends { id: string }, SortField extends string> = {
	list: AdminListResult<T, SortField>;
} & Omit<DataTableProps<SortField, T>, FromList | FromListOrPage> &
	Partial<Pick<DataTableProps<SortField, T>, FromListOrPage>>;

/** The table of an admin list: rows, sort and export come from [list], the rest from the page. */
export function AdminListTable<T extends { id: string }, SortField extends string>({
	list,
	columns = list.config.columns,
	exportColumns = list.exportColumns,
	exportData = list.exportData,
	...table
}: Readonly<AdminListTableProps<T, SortField>>) {
	return (
		<DataTable
			columns={columns}
			grouping={list.config.grouping}
			rows={list.sorted}
			sortField={list.sortField}
			sortDir={list.sortDir}
			onSort={list.handleSort}
			exportColumns={exportColumns}
			exportData={exportData}
			totalCount={list.items.length}
			{...table}
		/>
	);
}
