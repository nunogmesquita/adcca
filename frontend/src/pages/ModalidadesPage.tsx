import { NextStep, PageHero, Section } from "@/components/ui";
import { ModalidadeCard } from "@/features/modalidades/ModalidadeCard";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { pt, t } from "@/i18n";

type ModalidadeKey = "futsal" | "volleyball" | "chess" | "dance" | "gymnastics" | "swimming";

interface Modalidade {
	readonly key: ModalidadeKey;
	/** Leave out when there is no photo of the sport yet. */
	readonly image?: string;
	readonly icon: string;
}

const MODALIDADES: readonly Modalidade[] = [
	{ key: "futsal", image: "/images/futsal/futsal6.jpeg", icon: "sports_soccer" },
	{ key: "volleyball", image: "/images/voleibol/voleibol6.jpg", icon: "sports_volleyball" },
	{ key: "dance", icon: "music_note" },
	{ key: "chess", image: "/images/xadrez/xadrez1.jpg", icon: "chess" },
	{ key: "gymnastics", image: "/images/ginastica/ginastica1.jpeg", icon: "sports_gymnastics" },
	{ key: "swimming", icon: "pool" },
];

export function ModalidadesPage() {
	const { season } = useActiveSeason();

	return (
		<div>
			<PageHero
				image="/images/adcca/adcca9.jpg"
				title={t("pages.modalidades.heroTitle")}
				subtitle={t("pages.modalidades.heroDescription")}
			/>

			<Section>
				<ul className="grid grid-cols-1 gap-6 md:grid-cols-2">
					{MODALIDADES.map(({ key, image, icon }) => {
						const content = pt.pages.modalidades[key];
						return (
							<li key={key}>
								<ModalidadeCard
									content={content}
									image={image}
									icon={icon}
									schedulesTo={`/horarios?modalidade=${encodeURIComponent(content.title)}`}
								/>
							</li>
						);
					})}
				</ul>
			</Section>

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
