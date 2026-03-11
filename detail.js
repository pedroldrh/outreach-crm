const params = new URLSearchParams(window.location.search);
const contactId = params.get("id");
const detailGrid = document.getElementById("detailGrid");
const detailName = document.getElementById("detailName");
const detailFirm = document.getElementById("detailFirm");
const editLink = document.getElementById("editLink");

initializeDetail();

async function initializeDetail() {
  let contacts;
  try {
    contacts = await window.crm.fetchContacts();
  } catch {
    contacts = window.crm.loadContacts();
  }

  const contact = contactId ? contacts.find((item) => item.id === contactId) : null;

  if (!contact) {
    detailName.textContent = "Contact not found";
    detailFirm.textContent = "Return to the dashboard and select a valid contact.";
    detailGrid.innerHTML = '<div class="detail-item"><span>Record</span><strong>Missing</strong></div>';
    editLink.hidden = true;
    return;
  }

  detailName.textContent = contact.contactName;
  detailFirm.textContent = `${contact.firmName}${contact.title ? ` • ${contact.title}` : ""}`;
  editLink.href = `index.html?edit=${encodeURIComponent(contact.id)}`;

  const followUpState = window.crm.getFollowUpState(contact.followUpDue);
  const fields = [
    ["Email", contact.email || "—"],
    ["City", [contact.city, contact.state].filter(Boolean).join(", ") || "—"],
    ["Status", contact.status],
    ["Shared Connection", contact.sharedConnection || "—"],
    ["Date First Sent", window.crm.formatDate(contact.dateFirstSent)],
    ["Last Contact Date", window.crm.formatDate(contact.lastContactDate)],
    ["Follow-Up Due", window.crm.formatFollowUp(contact.followUpDue, followUpState)],
    ["Call Date", window.crm.formatDate(contact.callDate)],
    ["Source Link", contact.sourceLink ? `<a href="${window.crm.escapeHtml(contact.sourceLink)}" target="_blank" rel="noreferrer">${window.crm.escapeHtml(contact.sourceLink)}</a>` : "—"],
    ["Why This Firm", contact.whyThisFirm || "—"],
    ["Notes", contact.notes || "—"]
  ];

  detailGrid.innerHTML = fields.map(([label, value]) => `
    <article class="detail-item ${label === "Why This Firm" || label === "Notes" ? "detail-item-wide" : ""}">
      <span>${window.crm.escapeHtml(label)}</span>
      <strong>${value}</strong>
    </article>
  `).join("");
}
