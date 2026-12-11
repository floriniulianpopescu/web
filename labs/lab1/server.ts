// server.ts - an HTTP server from nothing no framework, just Bun.serve
function methodNotAllowed(allowed: string[]) {
	return Response.json(
		{ error: "Method Not Allowed" },
		{
			status: 405,
			headers: { Allow: allowed.join(", ") },
		},
	);
}

const server = Bun.serve({
	// no port here: Bun uses $PORT if it is set, otherwise 3000
	async fetch(req) {
		const url = new URL(req.url);
		console.log(`${req.method} ${url.pathname}${url.search}`);

		if (url.pathname === "/") {
			if (req.method !== "GET") return methodNotAllowed(["GET"]);
			return new Response("Hello from a server I wrote!\n", {
				headers: { "X-Course": "advanced-web" },
			});
		}

		if (url.pathname === "/headers") {
			if (req.method !== "GET") return methodNotAllowed(["GET"]);
			return Response.json(req.headers.toJSON());
		}

		if (url.pathname.startsWith("/status/")) {
			if (req.method !== "GET") return methodNotAllowed(["GET"]);

			const rawCode = url.pathname.slice("/status/".length);
			const code = Number(rawCode);

			if (!/^\d+$/.test(rawCode) || code < 200 || code > 599) {
				return Response.json(
					{ error: "Status code must be an integer between 200 and 599" },
					{ status: 400 },
				);
			}

			// 204, 205, and 304 must not include a response body per HTTP spec
			if (code === 204 || code === 205 || code === 304) {
				return new Response(null, { status: code });
			}

			return Response.json({ status: code }, { status: code });
		}

		if (url.pathname === "/echo") {
			if (req.method === "GET") {
				const name = url.searchParams.get("name") ?? "stranger";
				return Response.json({ hello: name });
			}

			if (req.method === "POST") {
				const body = await req.text();
				return Response.json({
					youSent: body,
					contentType: req.headers.get("content-type"),
					length: body.length,
				});
			}

			return methodNotAllowed(["GET", "POST"]);
		}

		if (url.pathname === "/time") {
			if (req.method !== "GET") return methodNotAllowed(["GET"]);
			return Response.json(
				{ now: new Date().toISOString() },
				{ headers: { "Cache-Control": "no-store" } },
			);
		}

		return Response.json(
			{ error: "Not found", path: url.pathname },
			{ status: 404 },
		);
	},
});

console.log(`Listening on ${server.url}`);
