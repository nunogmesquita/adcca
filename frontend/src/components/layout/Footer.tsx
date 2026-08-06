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
					<p className="text-body-md max-w-xs text-white/70">
						Formação desportiva de excelência no Colégio das Caldinhas. Disciplina, superação e
						compromisso.
					</p>
				</div>

				{/* Navigation */}
				<div className="flex flex-col gap-4 md:col-span-4">
					<span className="text-label-caps text-white/50">Navegação</span>
					<nav className="flex flex-col gap-2">
						<FooterLink to="/" label={t("navigation.home")} />
						<FooterLink to="/quem-somos" label={t("navigation.about")} />
						<FooterLink to="/horarios" label={t("navigation.schedules")} />
						<FooterLink to="/inscricoes" label={t("navigation.enrollments")} />
						<FooterLink to="/contactos" label={t("navigation.contacts")} />
					</nav>
				</div>

				{/* Social + Newsletter */}
				<div className="flex flex-col gap-6 md:col-span-4">
					<div className="flex flex-col gap-4">
						<span className="text-label-caps text-white/50">Redes Sociais</span>
						<div className="flex gap-3">
							<SocialLink
								href="https://www.facebook.com/ADCCA"
								label="Facebook"
								icon="public"
							/>
							<SocialLink
								href="https://www.instagram.com/adcca_oficial/"
								label="Instagram"
								icon="photo_camera"
							/>
							<SocialLink
								href="https://www.youtube.com/channel/UC06sguMNY6tsRohMdsuBLCQ"
								label="YouTube"
								icon="play_circle"
							/>
						</div>
					</div>

					<div className="flex flex-col gap-3">
						<span className="text-label-caps text-white/50">Newsletter</span>
						<div className="flex gap-2">
							<input
								type="email"
								placeholder="O seu email"
								className="flex-1 border border-white/20 bg-white/5 px-4 py-2 text-sm text-white placeholder:text-white/40 focus:border-secondary focus:outline-none"
							/>
							<button
								type="button"
								className="text-label-caps bg-secondary px-5 py-2 text-white transition hover:bg-secondary-dark"
							>
								Enviar
							</button>
						</div>
					</div>
				</div>
			</div>

			{/* Copyright */}
			<div className="border-t border-white/10">
				<div className="mx-auto max-w-7xl px-4 py-6 text-center lg:px-16">
					<p className="text-label-caps text-white/40">
						© {new Date().getFullYear()} ADCCA - Associação Desportiva do Colégio das Caldinhas.
						Todos os direitos reservados.
					</p>
				</div>
			</div>
		</footer>
	);
}

function FooterLink({ to, label }: Readonly<{ to: string; label: string }>) {
	return (
		<Link
			to={to}
			className="text-body-md text-white/80 transition hover:text-secondary"
		>
			{label}
		</Link>
	);
}

function SocialLink({
	href,
	label,
	icon,
}: Readonly<{ href: string; label: string; icon: string }>) {
	return (
		<a
			href={href}
			target="_blank"
			rel="noopener noreferrer"
			aria-label={label}
			className="flex h-10 w-10 items-center justify-center border border-white/20 text-white/70 transition hover:border-secondary hover:text-secondary"
		>
			<span className="material-symbols-outlined text-[20px]">{icon}</span>
		</a>
	);
}
