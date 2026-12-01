import { DetailSection } from "@/components/ui";
import { DetailField } from "@/components/ui/DetailField";

interface ParentDetailSectionProps {
	title: string;
	nameLabel: string;
	emailLabel: string;
	name: string;
	email: string;
}

/** The EE of a camp booking or place: name and email, read only (edited on the EE's page). */
export function ParentDetailSection({
	title,
	nameLabel,
	emailLabel,
	name,
	email,
}: Readonly<ParentDetailSectionProps>) {
	return (
		<DetailSection title={title}>
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<DetailField label={nameLabel} value={name} />
				<DetailField label={emailLabel} value={email} />
			</div>
		</DetailSection>
	);
}
