import { Link } from "react-router-dom";
import "./Footer.css";

export function Footer() {
	return (
		<footer className="footer">
			<div className="footer__inner">
				<div className="footer__brand">
					<img src="/logo-adcca.png" alt="ADCCA" className="footer__logo" />
				</div>

				<div className="footer__social">
					<a
						href="https://www.facebook.com/ADCCA"
						target="_blank"
						rel="noopener noreferrer"
						aria-label="Facebook"
					>
						Facebook
					</a>
					<a
						href="https://www.instagram.com/adcca_oficial/"
						target="_blank"
						rel="noopener noreferrer"
						aria-label="Instagram"
					>
						Instagram
					</a>
					<a
						href="https://www.youtube.com/channel/UC06sguMNY6tsRohMdsuBLCQ"
						target="_blank"
						rel="noopener noreferrer"
						aria-label="YouTube"
					>
						YouTube
					</a>
				</div>

				<div className="footer__links">
					<Link to="/quem-somos">Quem somos</Link>
					<Link to="/horarios">Horários</Link>
					<Link to="/contactos">Contactos</Link>
				</div>
			</div>
		</footer>
	);
}
