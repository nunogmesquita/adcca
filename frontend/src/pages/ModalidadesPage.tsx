import { useState } from "react";
import { ImageLightbox, NextStep, PageHero, Section } from "@/components/ui";
import { conquistaSummary } from "@/features/conquistas/conquistaSummary";
import { ModalidadeCard } from "@/features/modalidades/ModalidadeCard";
import { MODALIDADES } from "@/features/modalidades/modalidades";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { usePageMeta } from "@/hooks/usePageMeta";
import { pt, t } from "@/i18n";

export function ModalidadesPage() {
	usePageMeta({
		title: t("pages.modalidades.heroTitle"),
		description: t("pages.modalidades.heroDescription"),
	});
	const { season } = useActiveSeason();
	const [lightbox, setLightbox] = useState<string | null>(null);

	return (
		<div>
			<PageHero
				image="/images/adcca/adcca9.jpg"
				title={t("pages.modalidades.heroTitle")}
				subtitle={t("pages.modalidades.heroDescription")}
			/>

			<Section>
				<ul className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-y-0">
					{MODALIDADES.map(({ key, image, icon }) => {
						const content = pt.pages.modalidades[key];
						return (
							<li
								key={key}
								id={key}
								className="scroll-mt-28 md:row-span-6 md:mb-6 md:grid md:grid-rows-subgrid"
							>
								<ModalidadeCard
									content={content}
									image={image}
									icon={icon}
									schedulesTo={`/horarios?modalidade=${encodeURIComponent(content.title)}`}
									conquistas={conquistaSummary(key)}
									onImageClick={image ? () => setLightbox(image) : undefined}
								/>
							</li>
						);
					})}
				</ul>
			</Section>

			<ImageLightbox
				open={lightbox !== null}
				src={lightbox ?? ""}
				alt=""
				onClose={() => setLightbox(null)}
			/>

			<NextStep
				title={t("pages.modalidades.ctaTitle", { season: season ?? "" }).trim()}
				description={t("pages.modalidades.ctaDescription")}
				actions={[
					{ label: t("pages.modalidades.ctaEnroll"), to: "/inscricoes" },
					{ label: t("pages.modalidades.ctaSchedules"), to: "/horarios" },
				]}
			/>
		</div>
	);
}
