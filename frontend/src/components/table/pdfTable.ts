/**
 * jsPDF and its table plugin, fetched only when someone makes a PDF. Imported up front they put
 * about 700 KB on every admin and coach screen, for an export few people ever click.
 */
export async function loadPdfTable() {
	const [{ jsPDF }, { default: autoTable }] = await Promise.all([
		import("jspdf"),
		import("jspdf-autotable"),
	]);
	return { jsPDF, autoTable };
}
