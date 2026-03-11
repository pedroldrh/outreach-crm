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
  const existing = await getRepoFile(CURRENT_PATH);
  if (existing.ok) {
    const parsed = JSON.parse(existing.content);
    if (Array.isArray(parsed) && parsed.length) {
      return parsed;
    }
  }

  await writeContacts(SAMPLE_CONTACTS);
  return SAMPLE_CONTACTS;
}

async function writeContacts(contacts) {
  const safeContacts = Array.isArray(contacts) && contacts.length ? contacts : SAMPLE_CONTACTS;
  const body = JSON.stringify(safeContacts, null, 2);
  const timestamp = new Date().toISOString().replaceAll(":", "-").replace(".", "-");

  await putRepoFile(CURRENT_PATH, body, "Update outreach CRM contacts");
  await putRepoFile(`${BACKUP_PREFIX}${timestamp}.json`, body, `Backup outreach CRM contacts ${timestamp}`);
}

async function getRepoFile(path) {
  const response = await fetch(repoUrl(path), {
    headers: githubHeaders()
  });

  if (response.status === 404) {
    return { ok: false };
  }

  if (!response.ok) {
    throw new Error(`GitHub read failed with status ${response.status}.`);
  }

  const payload = await response.json();
  return {
    ok: true,
    sha: payload.sha,
    content: Buffer.from(payload.content, "base64").toString("utf8")
  };
}

async function putRepoFile(path, content, message) {
  const existing = await getRepoFile(path);
  const response = await fetch(repoUrl(path), {
    method: "PUT",
    headers: githubHeaders(),
    body: JSON.stringify({
      message,
      content: Buffer.from(content, "utf8").toString("base64"),
      sha: existing.ok ? existing.sha : undefined
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`GitHub write failed: ${response.status} ${errorText}`);
  }
}

function repoUrl(path) {
  const owner = process.env.DATA_REPO_OWNER;
  const repo = process.env.DATA_REPO;

  if (!owner || !repo) {
    throw new Error("Missing data repo configuration.");
  }

  return `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
}

function githubHeaders() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    throw new Error("Missing GITHUB_TOKEN environment variable.");
  }

  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
    "User-Agent": "outreach-crm"
  };
}
