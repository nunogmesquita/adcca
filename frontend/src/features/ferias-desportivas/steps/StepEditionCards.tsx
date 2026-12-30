import {
	FERIAS_TYPE_LABELS,
	FERIAS_TYPES,
	type FeriasDesportivasEdition,
} from "@/api/feriasDesportivas";
import { FormStep } from "@/components/form";
import { BackButton, Icon } from "@/components/ui";
import { FERIAS_TYPE_ICONS } from "@/features/programs/feriasTypeIcons";
import { ProgramEnrollment } from "@/features/programs/ProgramEnrollment";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { FeriasPosterStrip } from "../components/FeriasPosterStrip";
import { featuredEdition } from "../posterContent";

interface StepEditionCardsProps {
	/** The season's editions, open or not. */
	editions: FeriasDesportivasEdition[];
	onSelect: (edition: FeriasDesportivasEdition) => void;
}

/** One card per time of the year (Natal, Páscoa...); only an open edition can be chosen. */
export function StepEditionCards({ editions, onSelect }: Readonly<StepEditionCardsProps>) {
	const closedBanner = (
		<ProgramEnrollment
			open={false}
			bare
			enrollTo="/inscricoes/ferias-desportivas"
			backTo="/inscricoes"
			closedTitle={t("pages.feriasDesportivas.ctaClosedTitle")}
			closedDescription={t("pages.feriasDesportivas.ctaClosedDescription")}
			whatsAppMessage={t("pages.feriasDesportivas.whatsAppMessage")}
		/>
	);

	if (editions.length === 0) return closedBanner;

	const editionsByType = new Map(editions.map((e) => [e.type, e]));
	const hasOpenEdition = editions.some((e) => e.isOpen);
	const featuredPoster = featuredEdition(editions);

	return (
		<FormStep
			title={hasOpenEdition ? t("ferias.editionCards.title") : t("ferias.editionCards.closedTitle")}
			subtitle={hasOpenEdition ? t("ferias.editionCards.subtitle") : undefined}
		>
			{!hasOpenEdition && closedBanner}
			{featuredPoster && <FeriasPosterStrip edition={featuredPoster} />}
			<ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				{FERIAS_TYPES.map((type) => {
					const edition = editionsByType.get(type);
					const isOpen = edition?.isOpen ?? false;
					return (
						<li key={type}>
							<button
								type="button"
								disabled={!isOpen}
								onClick={() => edition && isOpen && onSelect(edition)}
								className={`flex h-full w-full gap-4 border-2 p-5 text-start transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
									isOpen
										? "cursor-pointer border-outline bg-surface hover:border-primary"
										: "cursor-not-allowed border-outline bg-surface-dim opacity-70"
								}`}
							>
								<span
									className={`flex h-11 w-11 shrink-0 items-center justify-center ${isOpen ? "bg-primary/10 text-primary" : "bg-outline/40 text-text-muted"}`}
									aria-hidden="true"
								>
									<Icon name={FERIAS_TYPE_ICONS[type]} size={24} />
								</span>
								<span className="flex flex-col gap-1">
									<span className="text-headline-sm text-on-surface">
										{FERIAS_TYPE_LABELS[type]}
									</span>
									{edition && (
										<span className="text-body-sm text-text-muted">
											{formatDate(edition.startDate)} – {formatDate(edition.endDate)}
										</span>
									)}
									<span
										className={`text-label ${isOpen ? "text-status-success-text" : "text-text-muted"}`}
									>
										{isOpen ? t("ferias.editionCards.open") : t("ferias.editionCards.closed")}
									</span>
									{isOpen && edition?.observations && (
										<span className="text-body-sm text-prose mt-1 block whitespace-pre-line text-on-surface-variant">
											{edition.observations}
										</span>
									)}
								</span>
							</button>
						</li>
					);
				})}
			</ul>
			{hasOpenEdition && <BackButton to="/inscricoes" />}
		</FormStep>
	);
}
