import {
	FERIAS_TYPE_LABELS,
	FERIAS_TYPES,
	fetchOpenFeriasDesportivasEditions,
} from "@/api/feriasDesportivas";
import { Icon, PageHero, PhotoGallery, Section } from "@/components/ui";
import { FeriasPosters } from "@/features/ferias-desportivas/components/FeriasPosters";
import { useOpenFeriasEditions } from "@/features/ferias-desportivas/useOpenFeriasEditions";
import { FERIAS_TYPE_ICONS } from "@/features/programs/feriasTypeIcons";
import { ProgramEnrollment } from "@/features/programs/ProgramEnrollment";
import { ProgramOverview } from "@/features/programs/ProgramOverview";
import { useEditionsOpen } from "@/features/programs/useEditionsOpen";
import { usePageMeta } from "@/hooks/usePageMeta";
import { pt, t } from "@/i18n";

const galleryImages = [1, 2].map((n) => ({
	src: `/images/ferias-desportivas/ferias_desportivas${n}.jpeg`,
	alt: t("pages.feriasDesportivas.galleryAlt"),
}));

export function FeriasDesportivasPage() {
	usePageMeta({
		title: t("pages.feriasDesportivas.title"),
		description: t("pages.feriasDesportivas.subtitle"),
	});
	const open = useEditionsOpen(fetchOpenFeriasDesportivasEditions);
	const openEditions = useOpenFeriasEditions();

	return (
		<div>
			<PageHero
				image="/images/ferias-desportivas/ferias_desportivas2.jpeg"
				title={t("pages.feriasDesportivas.title")}
				subtitle={t("pages.feriasDesportivas.subtitle")}
			/>
			{openEditions.some((e) => e.posterUrl) && (
				<Section tone="dim">
					<FeriasPosters editions={openEditions} linkTo="/inscricoes/ferias-desportivas" />
				</Section>
			)}
			<ProgramOverview
				paragraphs={pt.pages.feriasDesportivas.description}
				highlights={{
					title: t("pages.feriasDesportivas.highlightsTitle"),
					items: pt.pages.feriasDesportivas.highlights,
				}}
				outro={pt.pages.feriasDesportivas.outro}
			/>

			<Section title={t("pages.feriasDesportivas.typesTitle")} tone="dim" titleStyle="plain">
				<ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
					{FERIAS_TYPES.map((type) => (
						<li key={type} className="flex gap-4 border border-outline bg-surface p-5">
							<span
								className="flex h-11 w-11 shrink-0 items-center justify-center bg-primary/10 text-primary"
								aria-hidden="true"
							>
								<Icon name={FERIAS_TYPE_ICONS[type]} size={24} />
							</span>
							<span>
								<span className="text-headline-sm block text-on-surface">
									{FERIAS_TYPE_LABELS[type]}
								</span>
								<span className="text-body-sm mt-1 block text-on-surface-variant">
									{pt.pages.feriasDesportivas.typeDescriptions[type]}
								</span>
							</span>
						</li>
					))}
				</ul>
			</Section>

			<ProgramEnrollment
				open={open}
				enrollTo="/inscricoes/ferias-desportivas"
				openTitle={t("pages.feriasDesportivas.ctaTitle")}
				openDescription={t("pages.feriasDesportivas.ctaDescription")}
				closedTitle={t("pages.feriasDesportivas.ctaClosedTitle")}
				closedDescription={t("pages.feriasDesportivas.ctaClosedDescription")}
				whatsAppMessage={t("pages.feriasDesportivas.whatsAppMessage")}
			/>
			<PhotoGallery
				title={t("pages.feriasDesportivas.galleryTitle")}
				subtitle={t("pages.feriasDesportivas.gallerySubtitle")}
				images={galleryImages}
				columns={2}
			/>
		</div>
	);
}
