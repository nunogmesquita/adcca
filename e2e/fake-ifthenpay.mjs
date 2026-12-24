// ifthenpay for the e2e stack: takes every request and answers as the real one does. The references
// and requests never end by themselves; fixtures/ifthenpay.ts sends their results.
import { createServer } from "node:http";

async function body(request) {
	const chunks = [];
	for await (const chunk of request) chunks.push(chunk);
	return chunks.length > 0 ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {};
}

/** The answer to a call, or null when the backend is not known to make it. */
function answer(path, sent) {
	if (path === "/multibanco/reference/init") {
		return {
			Status: "0",
			Message: "Success",
			Entity: "12345",
			Reference: sent.orderId.padStart(9, "9"),
			RequestId: `mb-${sent.orderId}`,
		};
	}
	if (path === "/spg/payment/mbway") {
		return { Status: "000", Message: "Pending", RequestId: `mbway-${sent.orderId}` };
	}
	// Any code that isn't a result means the payer has not answered yet.
	if (path === "/spg/payment/mbway/status") return { Status: "123", Message: "Pending" };
	if (path.startsWith("/gateway/pinpay/")) {
		return { PinCode: "0123456789", RedirectUrl: `https://pinpay.example/${sent.id}` };
	}
	return null;
}

createServer(async (request, response) => {
	const { pathname } = new URL(request.url, "http://fake");
	if (pathname === "/health") return response.end("ok");
	const reply = answer(pathname, await body(request));
	response.writeHead(reply ? 200 : 404, { "Content-Type": "application/json" });
	response.end(JSON.stringify(reply ?? {}));
}).listen(8089);
