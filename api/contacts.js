const { get, put } = require("@vercel/blob");

const CURRENT_PATH = "contacts/current.json";
const BACKUP_PREFIX = "contacts/backups/";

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

module.exports = async function handler(req, res) {
  try {
    if (req.method === "GET") {
      const contacts = await readContacts();
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json(contacts);
    }

    if (req.method === "POST") {
      const contacts = Array.isArray(req.body) && req.body.length ? req.body : SAMPLE_CONTACTS;
      await writeContacts(contacts);
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ ok: false, error: "Method not allowed." });
  } catch (error) {
    return res.status(500).json({
      ok: false,
      error: error instanceof Error ? error.message : "Unexpected server error."
    });
  }
};

async function readContacts() {
  const existing = await get(CURRENT_PATH, { access: "private" });
  if (existing.statusCode === 200 && existing.url) {
    const response = await fetch(existing.url, {
      headers: {
        Authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}`
      },
      cache: "no-store"
    });

    if (response.ok) {
      const parsed = await response.json();
      if (Array.isArray(parsed) && parsed.length) {
        return parsed;
      }
    }
  }

  await writeContacts(SAMPLE_CONTACTS);
  return SAMPLE_CONTACTS;
}

async function writeContacts(contacts) {
  const safeContacts = Array.isArray(contacts) && contacts.length ? contacts : SAMPLE_CONTACTS;
  const body = JSON.stringify(safeContacts, null, 2);
  const timestamp = new Date().toISOString().replaceAll(":", "-").replace(".", "-");

  await put(CURRENT_PATH, body, {
    access: "private",
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 60
  });

  await put(`${BACKUP_PREFIX}${timestamp}.json`, body, {
    access: "private",
    addRandomSuffix: false,
    contentType: "application/json",
    cacheControlMaxAge: 60
  });
}
