const form = document.getElementById("contactForm");
const tableBody = document.getElementById("contactsTableBody");
const statusFilter = document.getElementById("statusFilter");
const searchInput = document.getElementById("searchInput");
const followUpFilter = document.getElementById("followUpFilter");
const tableCount = document.getElementById("tableCount");
const formTitle = document.getElementById("formTitle");
const deleteButton = document.getElementById("deleteButton");

let contacts = loadContacts();
let activeId = null;

populateStatusOptions();
initialize();

form.addEventListener("submit", handleSubmit);
document.getElementById("clearFormButton").addEventListener("click", clearForm);
document.getElementById("newContactButton").addEventListener("click", focusForm);
document.getElementById("resetFiltersButton").addEventListener("click", resetFilters);
document.getElementById("seedButton").addEventListener("click", seedSampleData);
document.getElementById("exportButton").addEventListener("click", exportCsv);
document.getElementById("importInput").addEventListener("change", importCsv);
deleteButton.addEventListener("click", deleteActiveContact);
statusFilter.addEventListener("change", render);
searchInput.addEventListener("input", render);
followUpFilter.addEventListener("change", render);

function loadContacts() {
  return window.crm.loadContacts();
}

function saveContacts() {
  window.crm.saveContacts(contacts);
}

async function initialize() {
  try {
    contacts = await window.crm.fetchContacts();
  } catch {
    contacts = loadContacts();
  }
  render();
  initializeEditState();
}

function populateStatusOptions() {
  const selects = [statusFilter, document.getElementById("status")];

  selects.forEach((select, index) => {
    if (index === 0) {
      select.innerHTML = '<option value="">All</option>';
    } else {
      select.innerHTML = "";
    }

    STATUSES.forEach((status) => {
      const option = document.createElement("option");
      option.value = status;
      option.textContent = status;
      select.appendChild(option);
    });
  });

  document.getElementById("status").value = "Not Contacted";
}

function render() {
  const filtered = getFilteredContacts();
  renderTable(filtered);
  renderStats();
  tableCount.textContent = `${filtered.length} contact${filtered.length === 1 ? "" : "s"}`;
}

function getFilteredContacts() {
  const query = searchInput.value.trim().toLowerCase();
  const statusValue = statusFilter.value;
  const followUpValue = followUpFilter.value;

  return [...contacts]
    .sort(sortContacts)
    .filter((contact) => {
      const matchesStatus = !statusValue || contact.status === statusValue;
      const matchesSearch = !query || Object.values(contact).some((value) =>
        String(value).toLowerCase().includes(query)
      );
      const followUpState = window.crm.getFollowUpState(contact.followUpDue);
      const matchesFollowUp = !followUpValue ||
        (followUpValue === "none" && !contact.followUpDue) ||
        followUpState === followUpValue;

      return matchesStatus && matchesSearch && matchesFollowUp;
    });
}

function renderTable(filteredContacts) {
  tableBody.innerHTML = "";

  if (!filteredContacts.length) {
    const row = document.createElement("tr");
    row.innerHTML = '<td colspan="6">No contacts match the current filters.</td>';
    tableBody.appendChild(row);
    return;
  }

  const template = document.getElementById("rowTemplate");

  filteredContacts.forEach((contact) => {
    const row = template.content.firstElementChild.cloneNode(true);
    const followUpState = getFollowUpState(contact.followUpDue);

    row.querySelector(".firm-cell").innerHTML =
      `<span class="firm-name">${window.crm.escapeHtml(contact.firmName)}</span><span class="subtle">${window.crm.escapeHtml(contact.city || "")}${contact.city && contact.state ? ", " : ""}${window.crm.escapeHtml(contact.state || "")}</span>`;
    row.querySelector(".contact-cell").innerHTML =
      `${window.crm.escapeHtml(contact.contactName)}<span class="subtle">${window.crm.escapeHtml(contact.title || "")}</span>`;
    row.querySelector(".status-cell").innerHTML =
      `<span class="pill ${window.crm.slugify(contact.status)}">${window.crm.escapeHtml(contact.status)}</span>`;
    row.querySelector(".date-first-sent").textContent = window.crm.formatDate(contact.dateFirstSent);
    row.querySelector(".follow-up-cell").innerHTML =
      `<span class="follow-up ${followUpState}">${window.crm.escapeHtml(window.crm.formatFollowUp(contact.followUpDue, followUpState))}</span>`;
    row.querySelector(".connection-cell").textContent = contact.sharedConnection || "None";

    row.addEventListener("click", () => {
      window.location.href = `detail.html?id=${encodeURIComponent(contact.id)}`;
    });
    tableBody.appendChild(row);
  });
}

function renderStats() {
  const dueCount = contacts.filter((contact) => window.crm.getFollowUpState(contact.followUpDue) === "due").length;

  document.getElementById("statTotal").textContent = contacts.length;
  document.getElementById("statSent").textContent = contacts.filter((contact) =>
    ["Sent", "Follow-Up 1 Due", "Follow-Up 2 Due", "Replied", "Call Scheduled", "Closed"].includes(contact.status)
  ).length;
  document.getElementById("statReplies").textContent = contacts.filter((contact) =>
    ["Replied", "Call Scheduled"].includes(contact.status)
  ).length;
  document.getElementById("statDue").textContent = dueCount;
}

async function handleSubmit(event) {
  event.preventDefault();
  const data = new FormData(form);
  const contact = Object.fromEntries(data.entries());
  contact.id = activeId || crypto.randomUUID();

  if (activeId) {
    contacts = contacts.map((item) => item.id === activeId ? contact : item);
  } else {
    contacts.push(contact);
  }

  await persistContacts();
  clearForm();
  render();
}

function populateForm(contact) {
  activeId = contact.id;
  formTitle.textContent = "Edit Contact";
  deleteButton.hidden = false;

  Object.entries(contact).forEach(([key, value]) => {
    const field = document.getElementById(key);
    if (field) {
      field.value = value;
    }
  });

  focusForm();
}

function clearForm() {
  activeId = null;
  form.reset();
  formTitle.textContent = "Add Contact";
  document.getElementById("state").value = "VA";
  document.getElementById("status").value = "Not Contacted";
  deleteButton.hidden = true;
}

async function deleteActiveContact() {
  if (!activeId) {
    return;
  }

  contacts = contacts.filter((contact) => contact.id !== activeId);
  await persistContacts();
  clearForm();
  render();
}

function focusForm() {
  document.querySelector(".form-panel").scrollIntoView({ block: "start" });
  document.getElementById("firmName").focus();
}

function resetFilters() {
  statusFilter.value = "";
  searchInput.value = "";
  followUpFilter.value = "";
  render();
}

function seedSampleData() {
  contacts = window.crm.buildSampleContacts();
  persistContacts().then(() => {
    clearForm();
    render();
  });
}

function exportCsv() {
  const rows = contacts.map((contact) => ({
    firmName: contact.firmName,
    contactName: contact.contactName,
    title: contact.title,
    email: contact.email,
    city: contact.city,
    state: contact.state,
    status: contact.status,
    sharedConnection: contact.sharedConnection,
    dateFirstSent: contact.dateFirstSent,
    lastContactDate: contact.lastContactDate,
    followUpDue: contact.followUpDue,
    callDate: contact.callDate,
    sourceLink: contact.sourceLink,
    whyThisFirm: contact.whyThisFirm,
    notes: contact.notes
  }));

  const headers = Object.keys(rows[0] || {
    firmName: "",
    contactName: "",
    title: "",
    email: "",
    city: "",
    state: "",
    status: "",
    sharedConnection: "",
    dateFirstSent: "",
    lastContactDate: "",
    followUpDue: "",
    callDate: "",
    sourceLink: "",
    whyThisFirm: "",
    notes: ""
  });

  const csv = [
    headers.join(","),
    ...rows.map((row) => headers.map((header) => window.crm.csvEscape(row[header] || "")).join(","))
  ].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "outreach-crm-export.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function importCsv(event) {
  const [file] = event.target.files;
  if (!file) {
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    const imported = window.crm.parseCsv(String(reader.result))
      .map((row) => normalizeImportedRow(row))
      .filter((row) => row.firmName && row.contactName);

    if (imported.length) {
      contacts = imported;
      persistContacts().then(() => {
        clearForm();
        render();
      });
    }
  };

  reader.readAsText(file);
  event.target.value = "";
}

function normalizeImportedRow(row) {
    return {
      id: crypto.randomUUID(),
    firmName: row.firmName || "",
    contactName: row.contactName || "",
    title: row.title || "",
    email: row.email || "",
    city: row.city || "",
    state: row.state || "VA",
    status: STATUSES.includes(row.status) ? row.status : "Not Contacted",
    sharedConnection: row.sharedConnection || "",
    dateFirstSent: row.dateFirstSent || "",
    lastContactDate: row.lastContactDate || "",
    followUpDue: row.followUpDue || "",
    callDate: row.callDate || "",
    sourceLink: row.sourceLink || "",
    whyThisFirm: row.whyThisFirm || "",
      notes: row.notes || ""
    };
}

async function persistContacts() {
  try {
    await window.crm.persistContacts(contacts);
  } catch {
    saveContacts();
    throw new Error("Failed to persist contacts.");
  }
}

function sortContacts(a, b) {
  const aDue = a.followUpDue || "9999-12-31";
  const bDue = b.followUpDue || "9999-12-31";
  return aDue.localeCompare(bDue) || a.firmName.localeCompare(b.firmName);
}


initializeEditState();

function initializeEditState() {
  const params = new URLSearchParams(window.location.search);
  const editId = params.get("edit");
  if (!editId) {
    return;
  }

  const contact = contacts.find((item) => item.id === editId);
  if (!contact) {
    return;
  }

  populateForm(contact);
}
