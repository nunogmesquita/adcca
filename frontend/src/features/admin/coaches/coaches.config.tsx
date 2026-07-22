import type { Coach } from "@/api/coaches";
import { Badge } from "@/components/ui";
import { formatDate } from "@/utils/schoolYear";
import type { AdminListConfig } from "../shared/useAdminList";

type SortField = "name" | "birthDate" | "phone" | "email" | "specialities";
export type CoachSortField = SortField;

export const COACHES_COLUMNS: AdminListConfig<Coach, SortField>["columns"] = [
	{ key: "name", label: "Nome", toggleable: false },
	{ key: "specialities", label: "Modalidades" },
	{ key: "birthDate", label: "Nascimento" },
	{ key: "phone", label: "Contacto" },
	{ key: "email", label: "Email" },
];

export const coachesConfig: AdminListConfig<Coach, SortField> = {
	fetchFn: async () => {
		const { fetchCoaches } = await import("@/api/coaches");
		return fetchCoaches();
	},
	columns: COACHES_COLUMNS,
	defaultSortField: "name",
	searchPlaceholder: "Nome ou email...",
	filters: [
		{
			key: "speciality",
			label: "Modalidade",
			placeholder: "Todas",
			id: "filter-speciality",
			getOptions: (items) => {
				const s = new Set<string>();
				for (const c of items as Coach[]) for (const sp of c.specialities) s.add(sp);
				return [...s].sort((a, b) => a.localeCompare(b, "pt")).map((v) => ({ value: v, label: v }));
			},
		},
	],
	matchesSearch: (c, q) =>
		c.name.toLowerCase().includes(q) || (c.email ?? "").toLowerCase().includes(q),
	matchesFilter: (c, key, value) => {
		if (key === "speciality") return c.specialities.includes(value);
		return true;
	},
	getSortValue: (c, field) => {
		switch (field) {
			case "name":
				return c.name;
			case "birthDate":
				return c.birthDate ?? "";
			case "phone":
				return c.phone ?? "";
			case "email":
				return c.email ?? "";
			case "specialities":
				return c.specialities.join(", ");
		}
	},
	exportMapper: (c) => ({
		name: c.name,
		specialities: c.specialities.join(", "),
		birthDate: formatDate(c.birthDate),
		phone: c.phone ?? "",
		email: c.email ?? "",
	}),
};

export function renderCoachCell(c: Coach, field: SortField) {
	switch (field) {
		case "name":
			return <span className="font-medium text-gray-800">{c.name}</span>;
		case "birthDate":
			return c.birthDate ? (
				<span className="text-text-light">{formatDate(c.birthDate)}</span>
			) : (
				<span className="text-text-light">—</span>
			);
		case "phone":
			return c.phone ?? <span className="text-text-light">—</span>;
		case "email":
			return c.email ? (
				<span className="text-text-light">{c.email}</span>
			) : (
				<span className="text-text-light">—</span>
			);
		case "specialities":
			return c.specialities.length > 0 ? (
				<div className="flex flex-wrap gap-1">
					{c.specialities.map((s) => (
						<Badge key={s}>{s}</Badge>
					))}
				</div>
			) : (
				<span className="text-text-light">—</span>
			);
	}
}
