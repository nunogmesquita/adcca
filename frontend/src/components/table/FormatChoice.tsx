import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { t } from "@/i18n";

export type ExportFormat = "csv" | "pdf";

interface FormatChoiceProps {
	readonly value: ExportFormat;
	readonly onChange: (format: ExportFormat) => void;
}

/** Which kind of file an export makes. */
export function FormatChoice({ value, onChange }: FormatChoiceProps) {
	return (
		<SegmentedControl
			legend={t("table.exportFormat")}
			name="export-format"
			options={[
				{ value: "csv", label: "CSV" },
				{ value: "pdf", label: "PDF" },
			]}
			value={value}
			onChange={onChange}
		/>
	);
}
