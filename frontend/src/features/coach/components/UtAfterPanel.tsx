import { Link } from "react-router";
import { Field } from "@/components/form/Field";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";

interface UtAfterPanelProps {
	readonly eventId: string;
	readonly actualMinutes: string;
	readonly onChange: (actualMinutes: string) => void;
}

/** After the session: the attendance and how long it really was. */
export function UtAfterPanel({ eventId, actualMinutes, onChange }: UtAfterPanelProps) {
	const readOnly = useReadOnly();
	return (
		<section className="space-y-3 border border-border bg-surface p-3.5">
			<h2 className="text-base font-semibold text-on-surface">{t("coach.plan.after")}</h2>
			<Link
				to={`../presencas/${eventId}`}
				className="inline-flex min-h-11 items-center bg-primary px-4 text-sm font-semibold text-white"
			>
				{t("coach.plan.attendanceRpe")}
			</Link>
			<Field
				label={t("coach.plan.actualMinutes")}
				type="number"
				min="1"
				max="300"
				value={actualMinutes}
				editing={!readOnly}
				onChange={onChange}
			/>
		</section>
	);
}
