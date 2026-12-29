const API_URL = "/comptes";

const accountList = document.querySelector("#accounts-list");
const emptyState = document.querySelector("#empty-state");
const tableFooter = document.querySelector("#table-footer");
const accountForm = document.querySelector("#account-form");
const accountIdInput = document.querySelector("#account-id");
const toast = document.querySelector("#toast");
const detailsDialog = document.querySelector("#details-dialog");
const balanceDialog = document.querySelector("#balance-dialog");

let visibleAccounts = [];
let toastTimeout;

function formatMoney(amount) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function formatDate(value) {
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(
    new Date(`${value}T00:00:00`),
  );
}

function showToast(message, isError = false) {
  window.clearTimeout(toastTimeout);
  toast.textContent = message;
  toast.classList.toggle("error", isError);
  toast.classList.add("visible");
  toastTimeout = window.setTimeout(() => toast.classList.remove("visible"), 3600);
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  if (!response.ok) {
    let message = `Erreur ${response.status}`;
    try {
      const body = await response.json();
      const detail = body.detail;
      message = Array.isArray(detail)
        ? detail.map((error) => `${error.loc?.join(".")}: ${error.msg}`).join(", ")
        : detail || message;
    } catch {
      message = `${message} — ${response.statusText || "requête refusée"}`;
    }
    throw new Error(message);
  }

  return response.status === 204 ? null : response.json();
}

function makeAction(label, symbol, className, handler) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `icon-button ${className || ""}`.trim();
  button.textContent = symbol;
  button.setAttribute("aria-label", label);
  button.title = label;
  button.addEventListener("click", handler);
  return button;
}

function renderAccounts(accounts) {
  visibleAccounts = accounts;
  accountList.replaceChildren();
  emptyState.hidden = accounts.length !== 0;
  tableFooter.textContent = `${accounts.length} compte${accounts.length > 1 ? "s" : ""} affiché${accounts.length > 1 ? "s" : ""}`;
  document.querySelector("#account-count").textContent = accounts.length;
  document.querySelector("#balance-total").textContent = formatMoney(
    accounts.reduce((total, account) => total + Number(account.Solde), 0),
  );
  document.querySelector("#last-updated").textContent = new Intl.DateTimeFormat(
    "fr-FR",
    { hour: "2-digit", minute: "2-digit" },
  ).format(new Date());

  for (const account of accounts) {
    const row = document.createElement("tr");
    const accountCell = document.createElement("td");
    const accountIdentity = document.createElement("div");
    const avatar = document.createElement("span");
    const accountNumber = document.createElement("span");
    accountIdentity.className = "account-cell";
    avatar.className = "account-avatar";
    avatar.textContent = String(account.Propriétaire || "?").trim().charAt(0);
    accountNumber.className = "account-number";
    accountNumber.textContent = `#${account.id}`;
    accountIdentity.append(avatar, accountNumber);
    accountCell.append(accountIdentity);

    const ownerCell = document.createElement("td");
    ownerCell.className = "owner-name";
    ownerCell.textContent = account.Propriétaire;

    const ribCell = document.createElement("td");
    ribCell.textContent = account.RIB;

    const dateCell = document.createElement("td");
    dateCell.textContent = formatDate(account["Date_création"]);

    const balanceCell = document.createElement("td");
    balanceCell.className = "balance-cell";
    balanceCell.textContent = formatMoney(account.Solde);

    const actionsCell = document.createElement("td");
    const actions = document.createElement("div");
    actions.className = "actions-cell";
    actions.append(
      makeAction("Voir les détails", "↗", "", () => showDetails(account.id)),
      makeAction("Modifier le compte (PUT)", "✎", "", () => startEdit(account)),
      makeAction("Modifier le solde (PATCH)", "€", "", () => openBalanceDialog(account)),
      makeAction("Supprimer le compte", "×", "delete-button", () => deleteAccount(account)),
    );
    actionsCell.append(actions);
    row.append(accountCell, ownerCell, ribCell, dateCell, balanceCell, actionsCell);
    accountList.append(row);
  }
}

async function loadAccounts() {
  tableFooter.textContent = "Chargement des comptes…";
  try {
    const accounts = await request(API_URL);
    renderAccounts(accounts);
  } catch (error) {
    tableFooter.textContent = `Impossible de charger les comptes : ${error.message}`;
    document.querySelector("#account-count").textContent = "—";
    document.querySelector("#balance-total").textContent = "—";
    showToast(error.message, true);
  }
}

function resetForm() {
  accountForm.reset();
  accountIdInput.value = "";
  document.querySelector("#form-eyebrow").textContent = "NOUVEAU COMPTE";
  document.querySelector("#form-heading").textContent = "Créer un compte";
  document.querySelector("#form-description").textContent =
    "Renseignez les informations du titulaire pour commencer.";
  document.querySelector("#form-step").textContent = "01";
  document.querySelector("#save-button").innerHTML =
    'Créer le compte <span aria-hidden="true">→</span>';
  document.querySelector("#cancel-edit").hidden = true;
}

function startEdit(account) {
  accountIdInput.value = account.id;
  accountForm.elements.RIB.value = account.RIB;
  accountForm.elements["Propriétaire"].value = account.Propriétaire;
  accountForm.elements["Date_création"].value = account["Date_création"];
  accountForm.elements.Solde.value = account.Solde;
  document.querySelector("#form-eyebrow").textContent = `MODIFICATION · #${account.id}`;
  document.querySelector("#form-heading").textContent = "Modifier le compte";
  document.querySelector("#form-description").textContent =
    "Mettez à jour les informations du compte (requête PUT).";
  document.querySelector("#form-step").textContent = "02";
  document.querySelector("#save-button").innerHTML =
    'Enregistrer les modifications <span aria-hidden="true">→</span>';
  document.querySelector("#cancel-edit").hidden = false;
  document.querySelector("#rib").focus();
  document.querySelector(".form-panel").scrollIntoView({ behavior: "smooth", block: "center" });
}

accountForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(accountForm);
  const accountData = {
    RIB: Number(formData.get("RIB")),
    Solde: Number(formData.get("Solde")),
    Propriétaire: String(formData.get("Propriétaire")).trim(),
    "Date_création": formData.get("Date_création"),
  };
  const id = accountIdInput.value;

  try {
    await request(id ? `${API_URL}/${id}` : API_URL, {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(accountData),
    });
    showToast(id ? "Compte modifié avec succès." : "Compte créé avec succès.");
    resetForm();
    await loadAccounts();
  } catch (error) {
    showToast(error.message, true);
  }
});

document.querySelector("#cancel-edit").addEventListener("click", resetForm);
document.querySelector("#refresh-button").addEventListener("click", loadAccounts);
document.querySelector("#clear-search").addEventListener("click", () => {
  document.querySelector("#lookup-id").value = "";
  loadAccounts();
});

document.querySelector("#lookup-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = document.querySelector("#lookup-id").value;
  try {
    const account = await request(`${API_URL}/${encodeURIComponent(id)}`);
    renderAccounts([account]);
    showToast(`Compte #${account.id} trouvé.`);
  } catch (error) {
    renderAccounts([]);
    tableFooter.textContent = error.message;
    showToast(error.message, true);
  }
});

async function showDetails(id) {
  try {
    const account = await request(`${API_URL}/${id}`);
    document.querySelector("#details-title").textContent = `Compte #${account.id}`;
    const fields = [
      ["Propriétaire", account.Propriétaire],
      ["RIB", account.RIB],
      ["Date de création", formatDate(account["Date_création"])],
      ["Solde", formatMoney(account.Solde)],
    ];
    const detailsList = document.querySelector("#details-list");
    detailsList.replaceChildren();
    for (const [label, value] of fields) {
      const item = document.createElement("div");
      const term = document.createElement("dt");
      const description = document.createElement("dd");
      term.textContent = label;
      description.textContent = value;
      item.append(term, description);
      detailsList.append(item);
    }
    detailsDialog.showModal();
  } catch (error) {
    showToast(error.message, true);
  }
}

function openBalanceDialog(account) {
  document.querySelector("#balance-account-id").value = account.id;
  document.querySelector("#balance-title").textContent = `Compte #${account.id}`;
  document.querySelector("#new-balance").value = account.Solde;
  balanceDialog.showModal();
}

document.querySelector("#balance-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = document.querySelector("#balance-account-id").value;
  const Solde = Number(document.querySelector("#new-balance").value);
  try {
    await request(`${API_URL}/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ Solde }),
    });
    balanceDialog.close();
    showToast("Solde mis à jour avec succès.");
    await loadAccounts();
  } catch (error) {
    showToast(error.message, true);
  }
});

document.querySelector("#close-details").addEventListener("click", () => detailsDialog.close());
document.querySelector("#close-balance").addEventListener("click", () => balanceDialog.close());

async function deleteAccount(account) {
  if (!window.confirm(`Supprimer définitivement le compte #${account.id} de ${account.Propriétaire} ?`)) {
    return;
  }
  try {
    await request(`${API_URL}/${account.id}`, { method: "DELETE" });
    showToast(`Compte #${account.id} supprimé.`);
    if (accountIdInput.value === String(account.id)) resetForm();
    await loadAccounts();
  } catch (error) {
    showToast(error.message, true);
  }
}

renderAccounts([]);
loadAccounts();
