import { CTABlock, PageHero } from "@/components/ui";
import { pt, t } from "@/i18n";

export function ChessPage() {
	return (
		<div>
			<PageHero
				title={t("pages.chess.title")}
				subtitle={t("pages.chess.subtitle")}
				overlay="navy"
			/>

			<section className="py-12">
				<div className="container">
					<div className="mx-auto max-w-3xl space-y-4">
						{pt.pages.chess.description.map((paragraph) => (
							<p key={paragraph} className="text-sm leading-relaxed text-text">
								{paragraph}
							</p>
						))}
					</div>
				</div>
			</section>

			<section className="pb-16">
				<div className="container max-w-xl">
					<CTABlock
						title={t("pages.chess.ctaTitle")}
						description={t("pages.chess.ctaDescription")}
						primaryAction={{ label: t("pages.chess.ctaBtn"), to: "/horarios" }}
					/>
				</div>
			</section>
		</div>
	);
}
