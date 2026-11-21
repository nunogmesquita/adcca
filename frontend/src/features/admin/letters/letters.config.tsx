import { fetchLetters, type LetterSummary } from "@/api/letters";
import { StatusBadge, statusLabel } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { matchesSearch as matchesWords } from "@/utils/nameSearch";
import type { AdminListConfig } from "../shared/useAdminList";

export type LetterSortField = "subject" | "recipient" | "date" | "templateName" | "status";

export function formatLetterDate(date: string) {
	return formatDate(date);
}

const subjectOf = (letter: LetterSummary) => letter.subject || t("admin.letters.noSubject");

export const lettersConfig: AdminListConfig<LetterSummary, LetterSortField> = {
	fetchFn: fetchLetters,
	columns: [
		{ key: "subject", card: "title", label: t("admin.letters.columns.subject"), toggleable: false },
		{ key: "recipient", card: "subtitle", label: t("admin.letters.columns.recipient") },
		{ key: "date", card: "meta", label: t("admin.letters.columns.date") },
		{ key: "templateName", card: "hidden", label: t("admin.letters.columns.template") },
		{ key: "status", card: "badge", label: t("admin.letters.columns.status") },
	],
	grouping: {
		of: (letter) => letter.status,
		column: "status",
		groups: [
			{ key: "DRAFT", label: statusLabel("letter", "DRAFT"), tone: "warning" },
			{ key: "ISSUED", label: statusLabel("letter", "ISSUED"), tone: "success" },
		],
	},
	defaultSortField: "date",
	defaultSortDir: "desc",
	searchPlaceholder: t("admin.letters.searchPlaceholder"),
	filters: [
		{
			key: "status",
			label: t("admin.letters.filterStatus"),
			placeholder: t("admin.letters.filterStatusAll"),
			options: [
				{ value: "DRAFT", label: statusLabel("letter", "DRAFT") },
				{ value: "ISSUED", label: statusLabel("letter", "ISSUED") },
			],
		},
	],
	matchesSearch: (letter, query) => matchesWords(query, letter.subject, letter.recipient),
	matchesFilter: (letter, key, value) => key !== "status" || letter.status === value,
	getSortValue: (letter, field) => {
		switch (field) {
			case "subject":
				return subjectOf(letter);
			case "recipient":
				return letter.recipient ?? "";
			case "date":
				return letter.date;
			case "templateName":
				return letter.templateName ?? "";
			case "status":
				return letter.status;
		}
	},
	exportMapper: (letter) => ({
		subject: subjectOf(letter),
		recipient: letter.recipient ?? "",
		date: formatLetterDate(letter.date),
		templateName: letter.templateName ?? "",
		status: statusLabel("letter", letter.status),
	}),
};

export function renderLetterCell(letter: LetterSummary, field: LetterSortField) {
	switch (field) {
		case "subject":
			return <span className="font-medium text-on-surface">{subjectOf(letter)}</span>;
		case "recipient":
			return letter.recipient ?? "—";
		case "date":
			return formatLetterDate(letter.date);
		case "templateName":
			return letter.templateName ?? "—";
		case "status":
			return <StatusBadge kind="letter" status={letter.status} />;
	}
}
