const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 3000;
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const DATA_FILE = path.join(DATA_DIR, "contacts.json");
const BACKUP_DIR = path.join(DATA_DIR, "backups");

const SAMPLE_CONTACTS = [
  {
    id: "sample-wacona-contact",
    firmName: "Wacona Capital",
    contactName: "Joel Carter",
    title: "Managing Partner",
    email: "admin@waconacapital.com",
    city: "Charlottesville",
    state: "VA",
    status: "Not Contacted",
    sharedConnection: "W&L alumni",
    dateFirstSent: "",
    lastContactDate: "",
    followUpDue: "",
    callDate: "",
    sourceLink: "https://www.waconacapital.com/",
    whyThisFirm: "Lower middle market focus and direct Washington and Lee connection.",
    notes: "Lead with the W&L connection, note your buy-side interest, and ask for a brief conversation."
  }
];

ensureDataFile();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === "/api/contacts") {
    if (req.method === "GET") {
      return sendJson(res, 200, readContacts());
    }

    if (req.method === "POST") {
      try {
        const body = await readBody(req);
        const contacts = JSON.parse(body);
        writeContacts(Array.isArray(contacts) && contacts.length ? contacts : SAMPLE_CONTACTS);
        return sendJson(res, 200, { ok: true });
      } catch {
        return sendJson(res, 400, { ok: false, error: "Invalid contact payload." });
      }
    }

    return sendJson(res, 405, { ok: false, error: "Method not allowed." });
  }

  const filePath = resolveFilePath(url.pathname);
  if (!filePath) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.writeHead(500);
      res.end("Server error");
      return;
    }

    res.writeHead(200, { "Content-Type": getContentType(filePath) });
    res.end(content);
  });
});

server.listen(PORT, () => {
  console.log(`Outreach CRM running at http://localhost:${PORT}`);
});

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(SAMPLE_CONTACTS, null, 2));
  }
}

function readContacts() {
  ensureDataFile();
  try {
    const content = fs.readFileSync(DATA_FILE, "utf8");
    const parsed = JSON.parse(content);
    if (Array.isArray(parsed) && parsed.length) {
      return parsed;
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(SAMPLE_CONTACTS, null, 2));
    createBackup(SAMPLE_CONTACTS);
    return SAMPLE_CONTACTS;
  } catch {
    fs.writeFileSync(DATA_FILE, JSON.stringify(SAMPLE_CONTACTS, null, 2));
    createBackup(SAMPLE_CONTACTS);
    return SAMPLE_CONTACTS;
  }
}

function writeContacts(contacts) {
  ensureDataFile();
  const safeContacts = Array.isArray(contacts) && contacts.length ? contacts : SAMPLE_CONTACTS;
  fs.writeFileSync(DATA_FILE, JSON.stringify(safeContacts, null, 2));
  createBackup(safeContacts);
}

function resolveFilePath(pathname) {
  const normalized = pathname === "/" ? "/index.html" : pathname;
  const safePath = path.normalize(normalized).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(ROOT, safePath);

  if (!filePath.startsWith(ROOT)) {
    return null;
  }

  return filePath;
}

function getContentType(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  if (extension === ".html") {
    return "text/html; charset=utf-8";
  }
  if (extension === ".css") {
    return "text/css; charset=utf-8";
  }
  if (extension === ".js") {
    return "application/javascript; charset=utf-8";
  }
  if (extension === ".json") {
    return "application/json; charset=utf-8";
  }
  return "text/plain; charset=utf-8";
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function createBackup(contacts) {
  ensureDataFile();
  const timestamp = new Date().toISOString().replaceAll(":", "-").replace(".", "-");
  const backupFile = path.join(BACKUP_DIR, `contacts-${timestamp}.json`);
  fs.writeFileSync(backupFile, JSON.stringify(contacts, null, 2));
  trimBackups();
}

function trimBackups() {
  const files = fs.readdirSync(BACKUP_DIR)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .reverse();

  files.slice(25).forEach((file) => {
    fs.unlinkSync(path.join(BACKUP_DIR, file));
  });
}
