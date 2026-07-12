import { Link } from "react-router-dom";

export function NotFoundPage() {
	return (
		<div className="container py-20 text-center">
			<h1 className="font-display text-7xl text-primary">404</h1>
			<p className="mt-3 text-lg text-text">Página não encontrada.</p>
			<Link
				to="/"
				className="mt-6 inline-block font-semibold text-primary hover:opacity-70"
			>
				← Voltar à página inicial
			</Link>
		</div>
	);
}
