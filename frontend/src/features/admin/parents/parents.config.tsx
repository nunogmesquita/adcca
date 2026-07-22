import type { ParentListItem } from "@/api/parents";
import { RELATIONS } from "@/data/constants";
import { fetchParents } from "@/api/parents";
import type { AdminListConfig } from "../shared/useAdminList";

type SortField =
	| "name"
	| "email"
	| "phone"
	| "relation"
	| "athleteCount"
	| "athleteNames"
	| "totalMonthlyFee";
export type ParentSortField = SortField;

const relationLabel = (key: string) => RELATIONS.find((r) => r.key === key)?.label ?? key;

export const PARENTS_COLUMNS: AdminListConfig<ParentListItem, SortField>["columns"] = [
	{ key: "name", label: "Nome", toggleable: false },
	{ key: "email", label: "Email" },
	{ key: "phone", label: "Contacto" },
	{ key: "relation", label: "Parentesco" },
	{ key: "athleteCount", label: "Atletas" },
	{ key: "athleteNames", label: "Nomes dos atletas" },
	{ key: "totalMonthlyFee", label: "Mensalidade" },
];

export const parentsConfig: AdminListConfig<ParentListItem, SortField> = {
	fetchFn: fetchParents,
	columns: PARENTS_COLUMNS,
	defaultSortField: "name",
	searchPlaceholder: "Pesquisar por nome, email ou atleta...",
	matchesSearch: (p, q) =>
		p.name.toLowerCase().includes(q) ||
		p.email.toLowerCase().includes(q) ||
		p.athleteNames.some((n) => n.toLowerCase().includes(q)),
	getSortValue: (item, field) => {
		switch (field) {
			case "name":
				return item.name;
			case "email":
				return item.email;
			case "phone":
				return item.phone ?? "";
			case "relation":
				return item.relation;
			case "athleteCount":
				return String(item.athleteCount).padStart(3, "0");
			case "athleteNames":
				return item.athleteNames.join(", ");
			case "totalMonthlyFee":
				return String(item.totalMonthlyFee ?? 0).padStart(10, "0");
		}
	},
	exportMapper: (p) => ({
		name: p.name,
		email: p.email,
		phone: p.phone ?? "",
		relation: relationLabel(p.relation),
		athleteCount: String(p.athleteCount),
		athleteNames: p.athleteNames.join(", "),
		totalMonthlyFee: p.totalMonthlyFee != null ? `${p.totalMonthlyFee.toFixed(2)} EUR` : "",
	}),
};

export function renderParentCell(row: ParentListItem, key: SortField) {
	switch (key) {
		case "name":
			return <span className="font-medium text-gray-800">{row.name}</span>;
		case "email":
			return row.email;
		case "phone":
			return row.phone ?? "—";
		case "relation":
			return relationLabel(row.relation);
		case "athleteCount":
			return row.athleteCount;
		case "athleteNames":
			return row.athleteNames.length > 0 ? (
				<div className="flex flex-col min-w-0">
					{row.athleteNames.map((name) => (
						<span key={name} className="truncate">
							{name}
						</span>
					))}
				</div>
			) : (
				"—"
			);
		case "totalMonthlyFee":
			return row.totalMonthlyFee != null ? (
				<span className="font-medium text-gray-800">{row.totalMonthlyFee.toFixed(2)} EUR</span>
			) : (
				<span className="text-text-light">—</span>
			);
	}
}
