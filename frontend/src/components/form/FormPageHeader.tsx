import { PageHero } from "@/components/ui";

interface FormPageHeaderProps {
	readonly title: string;
	/** Context under the title, e.g. the season; hidden while not yet known. */
	readonly subtitle?: string | null;
}

/** The slim navy title bar every form page opens with. */
export function FormPageHeader({ title, subtitle }: FormPageHeaderProps) {
	return <PageHero height="compact" title={title} subtitle={subtitle || undefined} />;
}
