import type { EnrollmentSubmissionAdmin } from "@/api/enrollments";
import { fetchAdminEnrollments } from "@/api/enrollments";
import { Badge } from "@/components/ui";
import { formatDate, formatDateTime, formatSchoolYear } from "@/utils/schoolYear";
import type { AdminListConfig } from "../shared/useAdminList";

export type EnrollmentSortField =
	| "athleteName"
	| "birthDate"
	| "gender"
	| "schoolYear"
	| "phone"
	| "nif"
	| "cc"
	| "niss"
	| "healthNumber"
	| "address"
	| "zipCode"
	| "city"
	| "height"
	| "weight"
	| "isCaldinhasStudent"
	| "parentName"
	| "parentEmail"
	| "selections"
	| "hasSibling"
	| "isCoachChild"
	| "createdAt";

export const ENROLLMENTS_COLUMNS: AdminListConfig<
	EnrollmentSubmissionAdmin,
	EnrollmentSortField
>["columns"] = [
	{ key: "athleteName", label: "Atleta", toggleable: false },
	{ key: "birthDate", label: "Nascimento" },
	{ key: "gender", label: "Género", defaultVisible: false },
	{ key: "schoolYear", label: "Ano escolar" },
	{ key: "phone", label: "Contacto", defaultVisible: false },
	{ key: "nif", label: "NIF", defaultVisible: false },
	{ key: "cc", label: "CC", defaultVisible: false },
	{ key: "niss", label: "NISS", defaultVisible: false },
	{ key: "healthNumber", label: "Utente", defaultVisible: false },
	{ key: "address", label: "Morada", defaultVisible: false },
	{ key: "zipCode", label: "Código Postal", defaultVisible: false },
	{ key: "city", label: "Localidade", defaultVisible: false },
	{ key: "height", label: "Altura", defaultVisible: false },
	{ key: "weight", label: "Peso", defaultVisible: false },
	{ key: "isCaldinhasStudent", label: "Aluno CC", defaultVisible: false },
	{ key: "parentName", label: "EE" },
	{ key: "parentEmail", label: "Email" },
	{ key: "selections", label: "Atividades" },
	{ key: "hasSibling", label: "Irmão Inscrito", defaultVisible: false },
	{ key: "isCoachChild", label: "Filho treinador", defaultVisible: false },
	{ key: "createdAt", label: "Data inscrição" },
];

export const enrollmentsConfig: AdminListConfig<EnrollmentSubmissionAdmin, EnrollmentSortField> = {
	fetchFn: fetchAdminEnrollments,
	columns: ENROLLMENTS_COLUMNS,
	defaultSortField: "createdAt",
	defaultSortDir: "desc",
	searchPlaceholder: "Nome do atleta ou EE...",
	useSeasons: true,
	filters: [
		{
			key: "sport",
			label: "Modalidade",
			placeholder: "Todas",
			getOptions: (items) => {
				const sports = new Set<string>();
				for (const e of items as EnrollmentSubmissionAdmin[])
					for (const s of e.selections) sports.add(s.sport);
				return [...sports]
					.sort((a, b) => a.localeCompare(b, "pt"))
					.map((v) => ({ value: v, label: v }));
			},
		},
		{
			key: "gender",
			label: "Género",
			placeholder: "Todos",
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
				for (const e of items as EnrollmentSubmissionAdmin[])
					if (e.athlete.schoolYear) years.add(e.athlete.schoolYear);
				return [...years]
					.sort((a, b) => a.localeCompare(b, "pt"))
					.map((sy) => ({ value: sy, label: formatSchoolYear(sy) }));
			},
		},
		{
			key: "sibling",
			label: "Irmão",
			placeholder: "Todos",
			options: [
				{ value: "yes", label: "Sim" },
				{ value: "no", label: "Não" },
			],
		},
		{
			key: "coachChild",
			label: "Filho trein.",
			placeholder: "Todos",
			options: [
				{ value: "yes", label: "Sim" },
				{ value: "no", label: "Não" },
			],
		},
	],
	matchesSearch: (e, q) =>
		e.athlete.name.toLowerCase().includes(q) || e.parentName.toLowerCase().includes(q),
	matchesFilter: (e, key, value) => {
		switch (key) {
			case "sport":
				return e.selections.some((s) => s.sport === value);
			case "gender":
				return e.athlete.gender === value;
			case "schoolYear":
				return e.athlete.schoolYear === value;
			case "sibling":
				return value === "yes" ? e.hasSibling : !e.hasSibling;
			case "coachChild":
				return value === "yes" ? e.isCoachChild : !e.isCoachChild;
			default:
				return true;
		}
	},
	getSortValue: (e, field) => {
		switch (field) {
			case "athleteName":
				return e.athlete.name;
			case "birthDate":
				return formatDate(e.athlete.birthDate);
			case "gender":
				return e.athlete.gender;
			case "schoolYear":
				return e.athlete.schoolYear ?? "";
			case "phone":
				return e.athlete.phone ?? "";
			case "nif":
				return e.athlete.nif ?? "";
			case "cc":
				return e.athlete.cc ?? "";
			case "niss":
				return e.athlete.niss ?? "";
			case "healthNumber":
				return e.athlete.healthNumber ?? "";
			case "address":
				return e.athlete.address ?? "";
			case "zipCode":
				return e.athlete.zipCode ?? "";
			case "city":
				return e.athlete.city ?? "";
			case "height":
				return String(e.athlete.height ?? "");
			case "weight":
				return String(e.athlete.weight ?? "");
			case "isCaldinhasStudent":
				return e.athlete.isCaldinhasStudent ? "1" : "0";
			case "parentName":
				return e.parentName;
			case "parentEmail":
				return e.parentEmail;
			case "selections":
				return e.selections.map((s) => s.sport).join(", ");
			case "hasSibling":
				return e.hasSibling ? "1" : "0";
			case "isCoachChild":
				return e.isCoachChild ? "1" : "0";
			case "createdAt":
				return e.createdAt;
		}
	},
	exportMapper: (e) => ({
		athleteName: e.athlete.name,
		birthDate: formatDate(e.athlete.birthDate),
		gender: e.athlete.gender === "M" ? "Masculino" : "Feminino",
		schoolYear: formatSchoolYear(e.athlete.schoolYear),
		phone: e.athlete.phone ?? "",
		nif: e.athlete.nif ?? "",
		cc: e.athlete.cc ?? "",
		niss: e.athlete.niss ?? "",
		healthNumber: e.athlete.healthNumber ?? "",
		address: e.athlete.address ?? "",
		zipCode: e.athlete.zipCode ?? "",
		city: e.athlete.city ?? "",
		height: e.athlete.height ? `${e.athlete.height}` : "",
		weight: e.athlete.weight ? `${e.athlete.weight}` : "",
		isCaldinhasStudent: e.athlete.isCaldinhasStudent ? "Sim" : "Não",
		parentName: e.parentName,
		parentEmail: e.parentEmail,
		selections: e.selections.map((s) => s.sport).join(", "),
		hasSibling: e.hasSibling ? "Sim" : "Não",
		isCoachChild: e.isCoachChild ? "Sim" : "Não",
		createdAt: formatDateTime(e.createdAt),
	}),
};

export function renderEnrollmentCell(e: EnrollmentSubmissionAdmin, field: EnrollmentSortField) {
	switch (field) {
		case "athleteName":
			return <span className="font-medium text-gray-800">{e.athlete.name}</span>;
		case "birthDate":
			return <span className="text-text-light">{formatDate(e.athlete.birthDate)}</span>;
		case "gender":
			return e.athlete.gender === "M" ? "Masculino" : "Feminino";
		case "schoolYear":
			return e.athlete.schoolYear ? (
				formatSchoolYear(e.athlete.schoolYear)
			) : (
				<span className="text-text-light">—</span>
			);
		case "phone":
			return e.athlete.phone ?? <span className="text-text-light">—</span>;
		case "nif":
			return e.athlete.nif ?? <span className="text-text-light">—</span>;
		case "cc":
			return e.athlete.cc ?? <span className="text-text-light">—</span>;
		case "niss":
			return e.athlete.niss ?? <span className="text-text-light">—</span>;
		case "healthNumber":
			return e.athlete.healthNumber ?? <span className="text-text-light">—</span>;
		case "address":
			return e.athlete.address ?? <span className="text-text-light">—</span>;
		case "zipCode":
			return e.athlete.zipCode ?? <span className="text-text-light">—</span>;
		case "city":
			return e.athlete.city ?? <span className="text-text-light">—</span>;
		case "height":
			return e.athlete.height ? (
				`${e.athlete.height} cm`
			) : (
				<span className="text-text-light">—</span>
			);
		case "weight":
			return e.athlete.weight ? (
				`${e.athlete.weight} kg`
			) : (
				<span className="text-text-light">—</span>
			);
		case "isCaldinhasStudent":
			return e.athlete.isCaldinhasStudent ? "Sim" : "Não";
		case "parentName":
			return e.parentName;
		case "parentEmail":
			return (
				<span className="block truncate text-text-light" title={e.parentEmail}>
					{e.parentEmail}
				</span>
			);
		case "selections":
			return (
				<div className="flex flex-wrap gap-1">
					{e.selections.map((s) => (
						<span key={s.enrollmentId} className="group relative cursor-default">
							<Badge>{s.sport}</Badge>
							<span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded bg-gray-800 px-2 py-1 text-xs font-normal text-white opacity-0 transition-opacity group-hover:opacity-100">
								{s.sport} · {s.level}
							</span>
						</span>
					))}
				</div>
			);
		case "hasSibling":
			return e.hasSibling ? "Sim" : "Não";
		case "isCoachChild":
			return e.isCoachChild ? "Sim" : "Não";
		case "createdAt":
			return <span className="text-text-light">{formatDateTime(e.createdAt)}</span>;
	}
}
