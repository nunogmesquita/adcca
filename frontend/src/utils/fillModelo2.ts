import { zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";

export interface Modelo2Data {
	athleteName: string;
	birthDate: string; // ISO: YYYY-MM-DD
	gender: string; // "M" | "F"
	nif?: string | null;
	cc?: string | null;
	niss?: string | null;
	healthNumber?: string | null;
	address?: string | null;
	zipCode?: string | null;
	city?: string | null;
	phone?: string | null;
	parentName: string;
	parentPhone?: string | null;
	parentEmail: string;
	parentRelation: string;
	jerseyNumber?: number | null;
	season?: string | null; // e.g. "2026/2027"
	level?: string | null; // e.g. "Petizes", "Traquinas", "Benjamins", "Infantis", "Iniciados", "Juvenis", "Juniores"
}

export async function fillModelo2(data: Modelo2Data): Promise<Uint8Array> {
	const response = await fetch("/modelo2.pdf");
	const pdfBytes = await response.arrayBuffer();
	const pdfDoc = await PDFDocument.load(pdfBytes);
	const form = pdfDoc.getForm();

	const setText = (name: string, value: string | null | undefined) => {
		if (!value) return;
		try {
			form.getTextField(name).setText(value);
		} catch {
			// field not found — ignore
		}
	};

	const setCheckBox = (name: string, checked: boolean) => {
		try {
			const cb = form.getCheckBox(name);
			if (checked) cb.check();
			else cb.uncheck();
		} catch {
			// ignore
		}
	};

	const [year, month, day] = data.birthDate.split("-");

	// ─── HEADER (top of page) ───────────────────────────────────────────
	// Época Desportiva — year1 / year2 (y≈795)
	if (data.season) {
		const [year1, year2] = data.season.split("/");
		setText("1", year1);
		setText("2", year2);
	}

	// Gender: checkbox "6" = Masculino, "7" = Feminino (y≈735)
	setCheckBox("6", data.gender === "M");
	setCheckBox("7", data.gender === "F");

	// ─── IDENTIFICAÇÃO DO(A) JOGADOR(A) ─────────────────────────────────
	// Athlete full name — split across 2 lines if needed (y≈608, y≈596)
	setText("Text Field 40120", data.athleteName);

	// Birth date — dia / mês / ano (y≈572)
	setText("Text Field 40122", day);
	setText("Text Field 40124", month);
	setText("Text Field 40125", year);

	// Doc. de Identificação — CC number in "Números" field (y≈572)
	setText("Text Field 40127", data.cc ?? "");

	// Check digit do nº de identificação civil (y≈546)
	// setText("Text Field 40123", ...); — we don't have this data

	// Email do jogador (y≈525)
	setText("Text Field 401015", data.parentEmail);

	// Telefone do jogador (y≈525)
	setText("Text Field 401017", data.phone ?? data.parentPhone ?? "");

	// ─── DECLARAÇÃO DO REPRESENTANTE LEGAL (bottom section) ─────────────
	// Parent / guardian name — "Eu, [name]" (y≈132)
	setText("Text Field 4086", data.parentName);

	// Parent email (y≈55)
	setText("Text Field 401067", data.parentEmail);

	// Parent phone (y≈55)
	setText("Text Field 401069", data.parentPhone ?? "");

	// ─── Autorizo FPF — SIM checkbox at the very bottom (y≈33) ──────────
	setCheckBox("Check Box 99", true);

	// ─── CATEGORIA (y≈459) ──────────────────────────────────────────────
	if (data.level) {
		const levelLower = data.level.toLowerCase();
		// Map level names to PDF checkboxes
		const categoryMap: Record<string, string> = {
			juniores: "Check Box 34", // 03 · Júnior A (maps to Juniores)
			juvenis: "Check Box 35", // 05 · Júnior B (maps to Juvenis)
			iniciados: "Check Box 36", // 07 · Júnior C (maps to Iniciados)
			infantis: "Check Box 86", // 09 · Júnior D (maps to Infantis)
			benjamins: "Check Box 87", // 12 · Benjamim
			traquinas: "Check Box 88", // 15 · Traquina
			petizes: "Check Box 89", // 17 · Petiz
		};
		const checkboxName = categoryMap[levelLower];
		if (checkboxName) setCheckBox(checkboxName, true);
	}

	return pdfDoc.save();
}

export async function downloadModelo2(data: Modelo2Data, filename?: string): Promise<void> {
	const pdfBytes = await fillModelo2(data);
	triggerDownload(pdfBytes, filename ?? `modelo2_${safeName(data.athleteName)}.pdf`);
}

export async function printModelo2(data: Modelo2Data): Promise<void> {
	await printModelo2Bulk([data]);
}

export async function printModelo2Bulk(dataList: Modelo2Data[]): Promise<void> {
	const merged = await PDFDocument.create();
	for (const data of dataList) {
		const bytes = await fillModelo2(data);
		const src = await PDFDocument.load(bytes);
		const pages = await merged.copyPages(src, src.getPageIndices());
		for (const page of pages) merged.addPage(page);
	}
	const mergedBytes = await merged.save();
	const blob = new Blob([mergedBytes.buffer as ArrayBuffer], { type: "application/pdf" });
	const url = URL.createObjectURL(blob);
	const iframe = document.createElement("iframe");
	iframe.style.display = "none";
	iframe.src = url;
	document.body.appendChild(iframe);
	iframe.onload = () => {
		iframe.contentWindow?.print();
		setTimeout(() => {
			document.body.removeChild(iframe);
			URL.revokeObjectURL(url);
		}, 2000);
	};
}

export async function downloadModelo2Zip(
	entries: { data: Modelo2Data; filename: string }[],
	zipName = "modelo2.zip",
): Promise<void> {
	const files: Record<string, Uint8Array> = {};
	for (const entry of entries) {
		files[entry.filename] = await fillModelo2(entry.data);
	}
	const zipped = zipSync(files);
	triggerDownload(zipped, zipName);
}

function triggerDownload(bytes: Uint8Array, filename: string) {
	const blob = new Blob([bytes.buffer as ArrayBuffer], {
		type: filename.endsWith(".zip") ? "application/zip" : "application/pdf",
	});
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename;
	a.click();
	URL.revokeObjectURL(url);
}

function safeName(name: string) {
	return name.replace(/\s+/g, "_").replace(/[^a-zA-Z0-9_-]/g, "");
}
