const API_URL = "https://script.google.com/macros/s/AKfycbyt3UviMpgrQfPbFtk8dLkrBLNn1IjTpFpLnOa42012GtQWNxp1CuGj4peDbIoc3XGq/exec";
const DEFAULT_WHATSAPP_MESSAGE = `Hello Sir/Ma'am 😊,

We're eagerly waiting to welcome you to **Zenith Fitness**.

Every transformation begins with a single decision. We're here to guide you every step of the way, but **the first step has to be yours.**

Don't wait for the perfect Monday, the perfect month, or the perfect time. **Start today, because the body you want tomorrow depends on the choices you make today.**

Let's begin your fitness journey together. 💪

📍 Zenith Fitness, Hanuman Nagar, Pachgaon Road, Kolhapur
📞 9272112745

-Best Regards Team Zenith`;

const state = {
  leads: [],
  activeFilter: "Today",
  selectedDate: "",
  editingLead: null,
  loading: false
};

const elements = {
  refreshBtn: document.getElementById("refreshBtn"),
  notice: document.getElementById("notice"),
  leadList: document.getElementById("leadList"),
  loadingState: document.getElementById("loadingState"),
  emptyState: document.getElementById("emptyState"),
  filterTitle: document.getElementById("filterTitle"),
  leadCount: document.getElementById("leadCount"),
  filterButtons: document.querySelectorAll(".filter-btn"),
  dateFilterInput: document.getElementById("dateFilterInput"),
  clearDateFilterBtn: document.getElementById("clearDateFilterBtn"),
  updateModal: document.getElementById("updateModal"),
  updateForm: document.getElementById("updateForm"),
  closeModalBtn: document.getElementById("closeModalBtn"),
  cancelModalBtn: document.getElementById("cancelModalBtn"),
  rowNumber: document.getElementById("rowNumber"),
  statusInput: document.getElementById("statusInput"),
  nextFollowUpDateInput: document.getElementById("nextFollowUpDateInput"),
  remarkInput: document.getElementById("remarkInput"),
  saveBtn: document.getElementById("saveBtn"),
  stats: {
    Yesterday: document.getElementById("statYesterday"),
    Today: document.getElementById("statToday"),
    Tomorrow: document.getElementById("statTomorrow"),
    Overdue: document.getElementById("statOverdue"),
    "Admission Done": document.getElementById("statAdmissionDone"),
    "Trial Done": document.getElementById("statTrialDone")
  }
};

document.addEventListener("DOMContentLoaded", () => {
  elements.refreshBtn.addEventListener("click", fetchLeads);
  elements.filterButtons.forEach((button) => {
    button.addEventListener("click", () => setFilter(button.dataset.filter));
  });
  elements.dateFilterInput.addEventListener("change", () => setDateFilter(elements.dateFilterInput.value));
  elements.clearDateFilterBtn.addEventListener("click", clearDateFilter);

  elements.updateForm.addEventListener("submit", saveLeadUpdate);
  elements.closeModalBtn.addEventListener("click", closeModal);
  elements.cancelModalBtn.addEventListener("click", closeModal);
  elements.updateModal.addEventListener("click", (event) => {
    if (event.target === elements.updateModal) closeModal();
  });

  fetchLeads();
});

async function fetchLeads() {
  setLoading(true);
  try {
    const response = await postToApi({ action: "getLeads" });
    if (!response.success) {
      throw new Error(response.message || "Unable to load leads.");
    }

    state.leads = Array.isArray(response.leads) ? response.leads : [];
    render();
  } catch (error) {
    console.error(error);
    state.leads = [];
    render();
    showNotice("Could not load leads. Please check the API deployment and try again.", "error");
  } finally {
    setLoading(false);
  }
}

async function saveLeadUpdate(event) {
  event.preventDefault();

  const payload = {
    action: "updateLead",
    rowNumber: elements.rowNumber.value,
    status: elements.statusInput.value,
    nextFollowUpDate: elements.nextFollowUpDateInput.value,
    remark: elements.remarkInput.value.trim()
  };

  if (!payload.rowNumber) {
    showNotice("Missing row number for this lead.", "error");
    return;
  }

  elements.saveBtn.disabled = true;
  elements.saveBtn.textContent = "Saving...";

  try {
    const response = await postToApi(payload);
    if (!response.success) {
      throw new Error(response.message || "Update failed.");
    }

    closeModal();
    showNotice("Lead updated successfully.");
    await fetchLeads();
  } catch (error) {
    console.error(error);
    showNotice("Could not update the lead. Please try again.", "error");
  } finally {
    elements.saveBtn.disabled = false;
    elements.saveBtn.textContent = "Save";
  }
}

async function postToApi(data) {
  const body = new URLSearchParams();
  Object.entries(data).forEach(([key, value]) => {
    body.append(key, value ?? "");
  });

  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"
    },
    body
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return response.json();
}

function setFilter(filter) {
  state.activeFilter = filter;
  state.selectedDate = "";
  elements.dateFilterInput.value = "";
  elements.filterButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.filter === filter);
  });
  render();
}

function setDateFilter(dateValue) {
  if (!dateValue) {
    setFilter(state.activeFilter || "Today");
    return;
  }

  state.selectedDate = dateValue;
  elements.filterButtons.forEach((button) => {
    button.classList.remove("active");
  });
  render();
}

function clearDateFilter() {
  state.selectedDate = "";
  elements.dateFilterInput.value = "";
  setFilter(state.activeFilter || "Today");
}

function render() {
  renderStats();
  renderLeadList();
}

function renderStats() {
  const stats = {
    Yesterday: countByFilter("Yesterday"),
    Today: countByFilter("Today"),
    Tomorrow: countByFilter("Tomorrow"),
    Overdue: countByFilter("Overdue"),
    "Admission Done": countByStatus("Admission Done"),
    "Trial Done": countByStatus("Trial Done")
  };

  Object.entries(stats).forEach(([key, value]) => {
    elements.stats[key].textContent = value;
  });
}

function renderLeadList() {
  const leads = state.selectedDate ? getLeadsForDate(state.selectedDate) : getFilteredLeads(state.activeFilter);
  elements.filterTitle.textContent = state.selectedDate ? `Follow-up on ${formatDisplayDate(state.selectedDate)}` : state.activeFilter;
  elements.leadCount.textContent = `${leads.length} ${leads.length === 1 ? "lead" : "leads"}`;
  elements.leadList.innerHTML = "";

  if (state.loading) {
    elements.emptyState.classList.add("hidden");
    return;
  }

  elements.emptyState.classList.toggle("hidden", leads.length > 0);

  const fragment = document.createDocumentFragment();
  leads.forEach((lead) => fragment.appendChild(createLeadCard(lead)));
  elements.leadList.appendChild(fragment);
}

function createLeadCard(lead) {
  const card = document.createElement("article");
  card.className = "lead-card";

  const name = safeText(lead.name, "Unnamed Lead");
  const contact = normalizePhone(lead.contact);
  const rawContact = safeText(lead.contact, "No contact");
  const status = safeText(lead.status, "Pending");
  const message = safeText(lead.message || lead.area, "No message added");
  const interestedIn = safeText(lead.interestedIn, "Not specified");
  const source = safeText(lead.source, "Not specified");
  const followUpDate = formatDisplayDate(getLeadFollowUpDate(lead));
  const remark = safeText(lead.remark, "No remark added");
  const whatsappText = DEFAULT_WHATSAPP_MESSAGE;
  const whatsappHref = contact
    ? `https://wa.me/91${contact}?text=${encodeURIComponent(whatsappText)}`
    : "#";

  card.innerHTML = `
    <div class="lead-top">
      <div>
        <h3 class="lead-name">${escapeHtml(name)}</h3>
        <a class="lead-contact" href="${contact ? `tel:${contact}` : "#"}">${escapeHtml(rawContact)}</a>
      </div>
      <span class="badge ${statusClass(status)}">${escapeHtml(status)}</span>
    </div>
    <div class="lead-details">
      ${detailTemplate("Area / Message", message)}
      ${detailTemplate("Interested In", interestedIn)}
      ${detailTemplate("Source", source)}
      ${detailTemplate("Follow-up Date", followUpDate)}
      ${detailTemplate("Remark", remark)}
    </div>
    <div class="card-actions">
      <a class="action-btn call" href="${contact ? `tel:${contact}` : "#"}" aria-label="Call ${escapeHtml(name)}">Call</a>
      <a class="action-btn whatsapp" href="${whatsappHref}" target="_blank" rel="noopener" aria-label="WhatsApp ${escapeHtml(name)}">WhatsApp</a>
      <button class="action-btn update" type="button">Update</button>
    </div>
  `;

  card.querySelector(".update").addEventListener("click", () => openModal(lead));
  return card;
}

function detailTemplate(label, value) {
  return `
    <div class="detail">
      <span class="detail-label">${escapeHtml(label)}</span>
      <span class="detail-value">${escapeHtml(value)}</span>
    </div>
  `;
}

function openModal(lead) {
  state.editingLead = lead;
  elements.rowNumber.value = lead.rowNumber ?? "";
  elements.statusInput.value = safeText(lead.status, "Pending");
  elements.nextFollowUpDateInput.value = toInputDate(lead.nextFollowUpDate || lead.followUpDate);
  elements.remarkInput.value = lead.remark ?? "";
  elements.updateModal.classList.remove("hidden");
  elements.statusInput.focus();
}

function closeModal() {
  state.editingLead = null;
  elements.updateModal.classList.add("hidden");
  elements.updateForm.reset();
}

function setLoading(isLoading) {
  state.loading = isLoading;
  elements.refreshBtn.disabled = isLoading;
  elements.loadingState.classList.toggle("hidden", !isLoading);
  elements.leadList.classList.toggle("hidden", isLoading);
  renderLeadList();
}

function showNotice(message, type = "success") {
  elements.notice.textContent = message;
  elements.notice.className = `notice show ${type === "error" ? "error" : ""}`;

  window.clearTimeout(showNotice.timeout);
  showNotice.timeout = window.setTimeout(() => {
    elements.notice.className = "notice";
    elements.notice.textContent = "";
  }, 3500);
}

function countByFilter(filter) {
  return getFilteredLeads(filter).length;
}

function countByStatus(status) {
  return state.leads.filter((lead) => normalizeStatus(lead.status) === status).length;
}

function getFilteredLeads(filter) {
  return state.leads.filter((lead) => leadMatchesFilter(lead, filter));
}

function getLeadsForDate(dateKey) {
  return state.leads.filter((lead) => {
    const status = normalizeStatus(lead.status);
    const isClosed = status === "Admission Done" || status === "Not Interested";
    const leadDateKey = dateToKey(parseSheetDate(getLeadFollowUpDate(lead)));

    return !isClosed && leadDateKey === dateKey;
  });
}

function leadMatchesFilter(lead, filter) {
  const status = normalizeStatus(lead.status);
  const dateKey = dateToKey(parseSheetDate(getLeadFollowUpDate(lead)));
  const today = dateToKey(new Date());
  const yesterday = dateToKey(addDays(new Date(), -1));
  const tomorrow = dateToKey(addDays(new Date(), 1));
  const isClosed = status === "Admission Done" || status === "Not Interested";

  if (isClosed) return false;
  if (filter === "Yesterday") return dateKey === yesterday;
  if (filter === "Today") return dateKey === today;
  if (filter === "Tomorrow") return dateKey === tomorrow;
  if (filter === "Overdue") return Boolean(dateKey) && dateKey < today && !isClosed;
  if (filter === "All Pending") return !isClosed;
  if (filter === "Trial Done") return status === "Trial Done";
  return true;
}

function getLeadFollowUpDate(lead) {
  return lead.nextFollowUpDate || lead.followUpDate;
}

function parseSheetDate(value) {
  if (!value) return null;

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }

  const text = String(value).trim();
  if (!text) return null;

  const isoMatch = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  }

  const slashMatch = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (slashMatch) {
    return new Date(Number(slashMatch[3]), Number(slashMatch[2]) - 1, Number(slashMatch[1]));
  }

  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function dateToKey(date) {
  if (!date) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(date, days) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() + days);
  return result;
}

function toInputDate(value) {
  return dateToKey(parseSheetDate(value));
}

function formatDisplayDate(value) {
  const date = parseSheetDate(value);
  if (!date) return "No follow-up date";

  return date.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

function normalizeStatus(value) {
  return safeText(value, "Pending").trim();
}

function normalizePhone(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits.slice(-10);
}

function statusClass(status) {
  return normalizeStatus(status).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function safeText(value, fallback = "") {
  const text = String(value ?? "").trim();
  return text || fallback;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
