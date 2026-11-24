import { t } from "@/i18n";
import { Alert } from "./Alert";

export interface NoImageConsentPerson {
	id: string;
	name: string;
	activities?: string[];
}

interface NoImageConsentNoticeProps {
	people: readonly NoImageConsentPerson[];
	className?: string;
}

/**
 * Shown wherever photos are published: who must not appear, because their guardian refused images
 * or never answered. Nothing renders when everyone authorised.
 */
export function NoImageConsentNotice({ people, className }: Readonly<NoImageConsentNoticeProps>) {
	if (people.length === 0) return null;
	return (
		<Alert tone="warning" className={className}>
			<p className="font-medium">{t("imageConsent.title", { count: String(people.length) })}</p>
			<p className="mt-1">{t("imageConsent.text")}</p>
			<ul className="mt-2 max-h-40 list-disc space-y-0.5 overflow-y-auto pl-5">
				{people.map((person) => (
					<li key={person.id}>
						{person.name}
						{person.activities && person.activities.length > 0 && (
							<span className="text-text-light"> ({person.activities.join(", ")})</span>
						)}
					</li>
				))}
			</ul>
		</Alert>
	);
}
