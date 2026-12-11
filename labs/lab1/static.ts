// static.ts
import { resolve, extname, sep } from "node:path";
import { stat } from "node:fs/promises";

const PUBLIC_DIR = resolve(import.meta.dir, "public");
const PORT = 3000;

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

const CACHEABLE_EXTS = new Set([".css", ".js"]);

Bun.serve({
  port: PORT,
  async fetch(req) {
    // 1. Method check: only GET and HEAD allowed
    if (req.method !== "GET" && req.method !== "HEAD") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: { Allow: "GET, HEAD" },
      });
    }

    // 2. Decode path and prevent directory traversal
    let decodedPath: string;
    try {
      decodedPath = decodeURIComponent(new URL(req.url).pathname);
    } catch {
      return new Response("Bad Request", { status: 400 });
    }

    if (decodedPath.endsWith("/")) {
      decodedPath += "index.html";
    }

    // Strip leading slashes so path.resolve treats it as relative to PUBLIC_DIR
    const relativePath = decodedPath.replace(/^\/+/, "");
    const filePath = resolve(PUBLIC_DIR, relativePath);

    // Ensure the resolved path stays strictly inside PUBLIC_DIR
    if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + sep)) {
      return new Response("Forbidden", { status: 403 });
    }

    // 3. Check file existence and prevent directory listing
    let fileStat;
    try {
      fileStat = await stat(filePath);
    } catch {
      return new Response("Not Found", { status: 404 });
    }

    if (fileStat.isDirectory()) {
      return new Response("Not Found", { status: 404 });
    }

    // 4. Build metadata headers
    const ext = extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
    const lastModifiedDate = fileStat.mtime;
    // HTTP dates have 1-second resolution; truncate milliseconds for accurate comparison
    lastModifiedDate.setMilliseconds(0);

    const headers = new Headers({
      "Content-Type": contentType,
      "Content-Length": String(fileStat.size),
      "Last-Modified": lastModifiedDate.toUTCString(),
    });

    if (CACHEABLE_EXTS.has(ext)) {
      headers.set("Cache-Control", "max-age=60");
    }

    // 5. Conditional GET/HEAD: If-Modified-Since -> 304 Not Modified
    const ifModifiedSince = req.headers.get("If-Modified-Since");
    if (ifModifiedSince) {
      const clientDate = Date.parse(ifModifiedSince);
      if (!Number.isNaN(clientDate) && lastModifiedDate.getTime() <= clientDate) {
        headers.delete("Content-Length");
        return new Response(null, { status: 304, headers });
      }
    }

    // 6. Serve HEAD (headers only) or GET (headers + file stream)
    if (req.method === "HEAD") {
      return new Response(null, { status: 200, headers });
    }

    return new Response(Bun.file(filePath), { status: 200, headers });
  },
});

console.log(`Serving ${PUBLIC_DIR} at http://localhost:${PORT}`);

