import { Hono } from "hono";
import { logger } from "hono/logger";
import type { ContentfulStatusCode } from "hono/utils/http-status";

const app = new Hono();
app.use(logger());

// 1. Define allowed routes
app.get("/", (c) => {
	c.header("X-Course", "advanced-web");
	return c.text("Hello from Hono!\n");
});

app.get("/headers", (c) => {
	return c.json(c.req.header());
});

app.get("/status/:code", (c) => {
	const rawCode = c.req.param("code");
	const code = Number(rawCode);

	if (!/^\d+$/.test(rawCode) || code < 200 || code > 599) {
		return c.json(
			{ error: "Status code must be an integer between 200 and 599" },
			400,
		);
	}

	if (code === 204 || code === 205 || code === 304) {
		return c.body(null, code);
	}

	return c.json({ status: code }, code as ContentfulStatusCode);
});

app.get("/echo", (c) => c.json({ hello: c.req.query("name") ?? "stranger" }));
app.post("/echo", async (c) => {
	const body = await c.req.text();
	return c.json({ youSent: body, contentType: c.req.header("content-type") });
});

app.get("/time", (c) => {
	c.header("Cache-Control", "no-store");
	return c.json({ now: new Date().toISOString() });
});

// 2. Return 405 with accurate Allow header for unsupported methods on existing paths
const allowedMethodsByPath: Record<string, string> = {
	"/": "GET",
	"/headers": "GET",
	"/status/:code": "GET",
	"/echo": "GET, POST",
	"/time": "GET",
};

for (const [path, allow] of Object.entries(allowedMethodsByPath)) {
	app.all(path, (c) => {
		c.header("Allow", allow);
		return c.json({ error: "Method Not Allowed" }, 405);
	});
}

// 3. Fallback for paths that do not exist
app.notFound((c) => c.json({ error: "Not found", path: c.req.path }, 404));

export default app;
