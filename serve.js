// A tiny static server for playing locally: npm start
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, normalize } from "node:path";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png" };
const port = Number(process.env.PORT ?? 3000);

createServer(async (req, res) => {
  const path = normalize(new URL(req.url, "http://localhost").pathname).replaceAll("\\", "/");
  const file = path === "/" ? "/index.html" : path;
  try {
    if (!TYPES[extname(file)]) throw new Error("not served");
    const data = await readFile(new URL(`.${file}`, import.meta.url));
    res.writeHead(200, { "Content-Type": `${TYPES[extname(file)]}; charset=utf-8` }).end(data);
  } catch {
    res.writeHead(404).end("Not found");
  }
}).listen(port, "127.0.0.1", () => console.log(`Teamtotter: http://localhost:${port}`));
