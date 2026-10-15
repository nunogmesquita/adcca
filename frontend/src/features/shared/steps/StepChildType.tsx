import { Button, LinkCard } from "@/components/ui";
import { t } from "@/i18n";

interface StepChildTypeTexts {
	title: string;
	subtitle: string;
	existingAthlete: string;
	existingAthleteDesc: string;
	newChild: string;
	newChildDesc: string;
}

interface StepChildTypeProps {
	texts: StepChildTypeTexts;
	backLabel?: string;
	onSelectExisting: () => void;
	onSelectNew: () => void;
	onBack?: () => void;
}

export function StepChildType({
	texts,
	backLabel,
	onSelectExisting,
	onSelectNew,
	onBack,
}: Readonly<StepChildTypeProps>) {
	return (
		<div className="flex flex-col gap-6">
			<header>
				<h2 className="text-headline-lg text-on-surface">{texts.title}</h2>
				<p className="text-body-md mt-2 text-on-surface-variant">{texts.subtitle}</p>
			</header>
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<LinkCard
					onClick={onSelectExisting}
					icon="verified_user"
					title={texts.existingAthlete}
					description={texts.existingAthleteDesc}
					action={t("components.childType.choose")}
				/>
				<LinkCard
					onClick={onSelectNew}
					icon="person_add"
					title={texts.newChild}
					description={texts.newChildDesc}
					action={t("components.childType.choose")}
				/>
			</div>
			{onBack && backLabel && (
				<Button variant="ghost" onClick={onBack} className="self-start">
					{backLabel}
				</Button>
			)}
		</div>
	);
}
