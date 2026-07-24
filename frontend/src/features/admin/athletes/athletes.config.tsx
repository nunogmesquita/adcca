import type { AthleteListItem } from "@/api/athletes";
import { fetchAthletes } from "@/api/athletes";
import { Badge } from "@/components/ui";
import { formatDate, formatSchoolYear } from "@/utils/schoolYear";
import type { AdminListConfig } from "../shared/useAdminList";

type SortField =
	| "name"
	| "birthDate"
	| "gender"
	| "schoolYear"
	| "phone"
	| "isCaldinhasStudent"
	| "parentName"
	| "parentEmail"
	| "enrollmentCount"
	| "activeSports"
	| "siblingCount"
	| "totalMonthlyFee";
export type AthleteSortField = SortField;

export const ATHLETES_COLUMNS: AdminListConfig<AthleteListItem, SortField>["columns"] = [
	{ key: "name", label: "Atleta", toggleable: false },
	{ key: "birthDate", label: "Nascimento" },
	{ key: "gender", label: "Género", defaultVisible: false },
	{ key: "schoolYear", label: "Ano escolar" },
	{ key: "phone", label: "Contacto", defaultVisible: false },
	{ key: "isCaldinhasStudent", label: "Aluno CC", defaultVisible: false },
	{ key: "parentName", label: "EE" },
	{ key: "parentEmail", label: "Email EE", defaultVisible: false },
	{ key: "activeSports", label: "Modalidades" },
	{ key: "enrollmentCount", label: "Inscrições" },
	{ key: "siblingCount", label: "Irmãos" },
	{ key: "totalMonthlyFee", label: "Mensalidade" },
];

export const athletesConfig: AdminListConfig<AthleteListItem, SortField> = {
	fetchFn: fetchAthletes,
	columns: ATHLETES_COLUMNS,
	defaultSortField: "name",
	searchPlaceholder: "Nome do atleta ou EE...",
	filters: [
		{
			key: "sport",
			label: "Modalidade",
			placeholder: "Todas",
			getOptions: (items) => {
				const sports = new Set<string>();
				for (const a of items as AthleteListItem[]) for (const s of a.activeSports) sports.add(s);
				return [...sports]
					.sort((a, b) => a.localeCompare(b, "pt"))
					.map((v) => ({ value: v, label: v }));
			},
		},
		{
			key: "gender",
			label: "Género",
			placeholder: "Todos",
			id: "filter-gender",
			options: [
				{ value: "M", label: "Masculino" },
				{ value: "F", label: "Feminino" },
			],
		},
		{
			key: "schoolYear",
			label: "Ano escolar",
			placeholder: "Todos",
			getOptions: (items) => {
				const years = new Set<string>();
				for (const a of items as AthleteListItem[]) if (a.schoolYear) years.add(a.schoolYear);
				return [...years]
					.sort((a, b) => a.localeCompare(b, "pt"))
					.map((sy) => ({ value: sy, label: formatSchoolYear(sy) }));
			},
		},
		{
			key: "caldinhas",
			label: "Aluno CC",
			placeholder: "Todos",
			options: [
				{ value: "yes", label: "Sim" },
				{ value: "no", label: "Não" },
			],
		},
	],
	matchesSearch: (a, q) =>
		a.name.toLowerCase().includes(q) ||
		a.parentName.toLowerCase().includes(q) ||
		a.parentEmail.toLowerCase().includes(q),
	matchesFilter: (a, key, value) => {
		switch (key) {
			case "sport":
				return a.activeSports.includes(value);
			case "gender":
				return a.gender === value;
			case "schoolYear":
				return a.schoolYear === value;
			case "caldinhas":
				return value === "yes" ? a.isCaldinhasStudent : !a.isCaldinhasStudent;
			default:
				return true;
		}
	},
	getSortValue: (a, field) => {
		switch (field) {
			case "name":
				return a.name;
			case "birthDate":
				return a.birthDate;
			case "gender":
				return a.gender;
			case "schoolYear":
				return a.schoolYear ?? "";
			case "phone":
				return a.phone ?? "";
			case "isCaldinhasStudent":
				return a.isCaldinhasStudent ? "1" : "0";
			case "parentName":
				return a.parentName;
			case "parentEmail":
				return a.parentEmail;
			case "enrollmentCount":
				return String(a.enrollmentCount).padStart(5, "0");
			case "activeSports":
				return a.activeSports.join(", ");
			case "siblingCount":
				return String(a.siblingCount).padStart(5, "0");
			case "totalMonthlyFee":
				return String(a.totalMonthlyFee ?? 0).padStart(10, "0");
		}
	},
	exportMapper: (a) => ({
		name: a.name,
		birthDate: formatDate(a.birthDate),
		gender: a.gender === "M" ? "Masculino" : "Feminino",
		schoolYear: formatSchoolYear(a.schoolYear),
		phone: a.phone ?? "",
		isCaldinhasStudent: a.isCaldinhasStudent ? "Sim" : "Não",
		parentName: a.parentName,
		parentEmail: a.parentEmail,
		activeSports: a.activeSports.join(", "),
		enrollmentCount: String(a.enrollmentCount),
		siblingCount: String(a.siblingCount),
		totalMonthlyFee: a.totalMonthlyFee != null ? `${a.totalMonthlyFee.toFixed(2)} EUR` : "",
	}),
};

export function renderAthleteCell(a: AthleteListItem, field: SortField) {
	switch (field) {
		case "name":
			return <span className="font-medium text-gray-800">{a.name}</span>;
		case "birthDate":
			return <span className="text-text-light">{formatDate(a.birthDate)}</span>;
		case "gender":
			return a.gender === "M" ? "Masculino" : "Feminino";
		case "schoolYear":
			return a.schoolYear ? (
				formatSchoolYear(a.schoolYear)
			) : (
				<span className="text-text-light">—</span>
			);
		case "phone":
			return a.phone ?? <span className="text-text-light">—</span>;
		case "isCaldinhasStudent":
			return a.isCaldinhasStudent ? "Sim" : "Não";
		case "parentName":
			return a.parentName;
		case "parentEmail":
			return <span className="block truncate text-text-light">{a.parentEmail}</span>;
		case "activeSports":
			return a.activeSports.length > 0 ? (
				<div className="flex flex-wrap gap-1">
					{a.activeSports.map((sport) => (
						<Badge key={sport}>{sport}</Badge>
					))}
				</div>
			) : (
				<span className="text-text-light">—</span>
			);
		case "enrollmentCount":
			return <span className="text-text-light">{a.enrollmentCount}</span>;
		case "siblingCount":
			return a.siblingCount > 0 ? (
				<Badge variant="amber">{a.siblingCount}</Badge>
			) : (
				<span className="text-text-light">—</span>
			);
		case "totalMonthlyFee":
			return a.totalMonthlyFee != null ? (
				<span className="font-medium text-gray-800">{a.totalMonthlyFee.toFixed(2)} EUR</span>
			) : (
				<span className="text-text-light">—</span>
			);
	}
}
