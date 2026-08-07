import type { ReactNode } from "react";
import { FaFacebook, FaInstagram, FaYoutube } from "react-icons/fa";
import { Link } from "react-router";
import { t } from "@/i18n";

export function Footer() {
	return (
		<footer className="border-t border-outline bg-navy">
			<div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-20 md:grid-cols-12 lg:px-16">
				{/* Logo + description */}
				<div className="flex flex-col gap-6 md:col-span-4">
					<div className="flex items-center gap-3">
						<img
							src="/images/logo-adcca.png"
							alt="ADCCA Logo"
							className="h-12 w-auto object-contain"
						/>
					</div>
				</div>

				{/* Navigation */}
				<div className="flex flex-col gap-4 md:col-span-4">
					<span className="text-label-caps text-white/50">{t("footer.navigation")}</span>
					<nav className="flex flex-col gap-2">
						<FooterLink to="/" label={t("navigation.home")} />
						<FooterLink to="/quem-somos" label={t("navigation.about")} />
						<FooterLink to="/horarios" label={t("navigation.schedules")} />
						<FooterLink to="/inscricoes" label={t("navigation.enrollments")} />
						<FooterLink to="/contactos" label={t("navigation.contacts")} />
					</nav>
				</div>

				{/* Social */}
				<div className="flex flex-col gap-6 md:col-span-4">
					<div className="flex flex-col gap-4">
						<span className="text-label-caps text-white/50">{t("footer.socialMedia")}</span>
						<div className="flex gap-3">
							<SocialLink
								href="https://www.facebook.com/ADCCA"
								label="Facebook"
								icon={<FaFacebook />}
							/>
							<SocialLink
								href="https://www.instagram.com/adcca_oficial/"
								label="Instagram"
								icon={<FaInstagram />}
							/>
							<SocialLink
								href="https://www.youtube.com/channel/UC06sguMNY6tsRohMdsuBLCQ"
								label="YouTube"
								icon={<FaYoutube />}
							/>
						</div>
					</div>
				</div>
			</div>

			{/* Copyright */}
			<div className="border-t border-white/10">
				<div className="mx-auto max-w-7xl px-4 py-6 text-center lg:px-16">
					<p className="text-label-caps text-white/40">
						{t("footer.copyright", { year: new Date().getFullYear() })}
					</p>
				</div>
			</div>
		</footer>
	);
}

function FooterLink({ to, label }: Readonly<{ to: string; label: string }>) {
	return (
		<Link to={to} className="text-body-md text-white/80 transition hover:text-secondary">
			{label}
		</Link>
	);
}

function SocialLink({
	href,
	label,
	icon,
}: Readonly<{ href: string; label: string; icon: ReactNode }>) {
	return (
		<a
			href={href}
			target="_blank"
			rel="noopener noreferrer"
			aria-label={label}
			className="flex h-10 w-10 items-center justify-center border border-white/20 text-[20px] text-white/70 transition hover:border-secondary hover:text-secondary"
		>
			{icon}
		</a>
	);
}
