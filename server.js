// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readSaved, updateSaved } from "./lib/saved.js";
import { findJob, loadJobs, searchJobs } from "./lib/jobs.js";

const PORT = Number(process.env.PORT ?? 3000);

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function readJobId(req) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > 4096) return null;
    chunks.push(chunk);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    return typeof body?.jobId === "string" && body.jobId.trim() ? body.jobId : null;
  } catch {
    return null;
  }
}

const defaultSavedFile = fileURLToPath(new URL("./saved.json", import.meta.url));

export function createApp(savedFile = defaultSavedFile) {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }
      if (req.method === "GET" && url.pathname === "/api/saved") {
        const jobs = await loadJobs();
        const saved = readSaved(savedFile).map((id) => findJob(jobs, id)).filter(Boolean);
        return sendJson(res, 200, saved);
      }
      const saving = req.method === "POST" && url.pathname === "/api/saved";
      const removing = req.method === "DELETE" && /^\/api\/saved\/[^/]+$/.test(url.pathname);
      if (saving || removing) {
        const id = saving ? await readJobId(req) : url.pathname.slice("/api/saved/".length);
        if (!id) return sendJson(res, 400, { error: "Send a JSON object with a nonempty string jobId (max 4 KiB)." });
        const job = findJob(await loadJobs(), id);
        if (!job) return sendJson(res, 404, { error: "Unknown job ID." });
        const changed = updateSaved(savedFile, id, saving);
        if (saving) return sendJson(res, changed ? 201 : 200, job);
        res.writeHead(204);
        return res.end();
      }
      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/app.js")) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html") ? "text/html" : "text/javascript";
        const body = await readFile(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
        return res.end(body);
      }
      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      console.error(err);
      sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

// Started directly (npm start), not imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, () => console.log(`Job board on http://localhost:${PORT}`));
}
