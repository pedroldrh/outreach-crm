const STORAGE_KEY = "outreach-crm-contacts-v1";
const STATUSES = [
  "Not Contacted",
  "Drafted",
  "Sent",
  "Follow-Up 1 Due",
  "Follow-Up 2 Due",
  "Replied",
  "Call Scheduled",
  "Closed"
];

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

function buildSampleContacts() {
  return SAMPLE_CONTACTS.map((contact) => ({ ...contact }));
}

function normalizeContact(contact) {
  return {
    id: contact.id || crypto.randomUUID(),
    firmName: contact.firmName || "",
    contactName: contact.contactName || "",
    title: contact.title || "",
    email: contact.email || "",
    city: contact.city || "",
    state: contact.state || "VA",
    status: STATUSES.includes(contact.status) ? contact.status : "Not Contacted",
    sharedConnection: contact.sharedConnection || "",
    dateFirstSent: contact.dateFirstSent || "",
    lastContactDate: contact.lastContactDate || "",
    followUpDue: contact.followUpDue || "",
    callDate: contact.callDate || "",
    sourceLink: contact.sourceLink || "",
    whyThisFirm: contact.whyThisFirm || "",
    notes: contact.notes || ""
  };
}

function loadContacts() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) {
    return buildSampleContacts();
  }

  try {
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return buildSampleContacts();
    }
    return parsed.map(normalizeContact);
  } catch {
    return buildSampleContacts();
  }
}

function saveContacts(contacts) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(contacts));
}

function getContactById(id) {
  return loadContacts().find((contact) => contact.id === id) || null;
}

function formatDate(dateString) {
  if (!dateString) {
    return "—";
  }

  const date = new Date(`${dateString}T00:00:00`);
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function getFollowUpState(dateString) {
  if (!dateString) {
    return "none";
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dueDate = new Date(`${dateString}T00:00:00`);
  const difference = Math.round((dueDate - today) / 86400000);

  if (difference <= 0) {
    return "due";
  }

  if (difference <= 3) {
    return "upcoming";
  }

  return "scheduled";
}

function formatFollowUp(dateString, state) {
  if (!dateString) {
    return "Not set";
  }

  const formatted = formatDate(dateString);
  if (state === "due") {
    return `Due now • ${formatted}`;
  }

  if (state === "upcoming") {
    return `Soon • ${formatted}`;
  }

  return formatted;
}

function csvEscape(value) {
  const escaped = String(value).replaceAll('"', '""');
  return `"${escaped}"`;
}

function parseCsv(content) {
  const rows = [];
  let current = "";
  let row = [];
  let inQuotes = false;

  for (let index = 0; index < content.length; index += 1) {
    const char = content[index];
    const next = content[index + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      row.push(current);
      current = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") {
        index += 1;
      }
      row.push(current);
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      current = "";
    } else {
      current += char;
    }
  }

  if (current || row.length) {
    row.push(current);
    rows.push(row);
  }

  const [headerRow, ...dataRows] = rows;
  if (!headerRow) {
    return [];
  }

  return dataRows.map((dataRow) =>
    Object.fromEntries(headerRow.map((header, index) => [header, dataRow[index] || ""]))
  );
}

function slugify(value) {
  return value.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

window.crm = {
  STATUSES,
  buildSampleContacts,
  loadContacts,
  saveContacts,
  getContactById,
  formatDate,
  getFollowUpState,
  formatFollowUp,
  csvEscape,
  parseCsv,
  slugify,
  escapeHtml,
  async fetchContacts() {
    const response = await fetch("/api/contacts", { cache: "no-store" });
    if (!response.ok) {
      throw new Error("Failed to load contacts.");
    }
    const contacts = await response.json();
    const normalized = contacts.map(normalizeContact);
    saveContacts(normalized);
    return normalized;
  },
  async persistContacts(contacts) {
    const normalized = contacts.map(normalizeContact);
    const response = await fetch("/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(normalized)
    });
    if (!response.ok) {
      throw new Error("Failed to save contacts.");
    }
    saveContacts(normalized);
  }
};
