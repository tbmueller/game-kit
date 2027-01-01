// From game-kit, packages/testing. For shot.mjs and phone.mjs: a folder, shown to a browser.
//   const { address } = await serveFiles(".", 8811)    until the script ends
//     the address ends in a word that nobody can guess. Without it there is nothing to see, because
//     a repo may hold what the other users of this computer shouldn't read
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".avif": "image/avif",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
};
export const typeOf = (path) => TYPES[extname(path)] || "application/octet-stream";

export const pathOf = (request) => decodeURIComponent(new URL(request.url, "http://x").pathname);

export async function serveFiles(folder, port) {
  const secret = `/${randomBytes(12).toString("hex")}/`;
  const server = createServer(async (request, answer) => {
    try {
      const path = pathOf(request);
      if (!path.startsWith(secret)) throw new Error("not for everybody");
      const file = normalize("/" + path.slice(secret.length)); // never above the folder
      const body = await readFile(join(folder, file.endsWith("/") ? file + "index.html" : file));
      answer.writeHead(200, { "content-type": typeOf(file.endsWith("/") ? ".html" : file) });
      answer.end(body);
    } catch {
      answer.writeHead(404).end();
    }
  });
  await new Promise((done, fail) => server.once("error", fail).listen(port, "127.0.0.1", done));
  server.unref();
  return { address: `http://127.0.0.1:${port}${secret}` };
}
