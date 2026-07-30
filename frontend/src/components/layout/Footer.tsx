import { Link } from "react-router-dom";
import { t } from "@/i18n";

export function Footer() {
	return (
		<footer className="mt-16 bg-primary py-8">
			<div className="container flex flex-col items-center justify-between gap-5 md:flex-row">
				<img src="/images/logo-adcca.png" alt="ADCCA" className="h-10 w-auto" />

				<div className="flex gap-4">
					<a
						href="https://www.facebook.com/ADCCA"
						target="_blank"
						rel="noopener noreferrer"
						className="text-xs font-medium text-secondary transition hover:opacity-80"
					>
						Facebook
					</a>
					<a
						href="https://www.instagram.com/adcca_oficial/"
						target="_blank"
						rel="noopener noreferrer"
						className="text-xs font-medium text-secondary transition hover:opacity-80"
					>
						Instagram
					</a>
					<a
						href="https://www.youtube.com/channel/UC06sguMNY6tsRohMdsuBLCQ"
						target="_blank"
						rel="noopener noreferrer"
						className="text-xs font-medium text-secondary transition hover:opacity-80"
					>
						YouTube
					</a>
				</div>

				<div className="flex gap-4">
					<Link to="/quem-somos" className="text-xs text-white/70 transition hover:text-white">
						{t("navigation.about")}
					</Link>
					<Link to="/horarios" className="text-xs text-white/70 transition hover:text-white">
						{t("navigation.schedules")}
					</Link>
					<Link to="/contactos" className="text-xs text-white/70 transition hover:text-white">
						{t("navigation.contacts")}
					</Link>
				</div>
			</div>
		</footer>
	);
}
