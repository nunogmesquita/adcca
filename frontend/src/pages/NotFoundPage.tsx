import { Link } from "react-router-dom";

export function NotFoundPage() {
	return (
		<div className="container" style={{ padding: "80px 20px", textAlign: "center" }}>
			<h1
				style={{
					fontFamily: "var(--font-display)",
					fontSize: "64px",
					color: "var(--color-primary)",
				}}
			>
				404
			</h1>
			<p style={{ fontSize: "18px", marginTop: "12px" }}>Página não encontrada.</p>
			<Link
				to="/"
				style={{
					display: "inline-block",
					marginTop: "24px",
					color: "var(--color-primary)",
					fontWeight: 600,
				}}
			>
				← Voltar à página inicial
			</Link>
		</div>
	);
}
