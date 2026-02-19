const API_BASE = "https://clientesglobalis-150241466148.us-central1.run.app";
const DEFAULT_BRAND = "#094E67";

// =========================
// Sessão + guard
// =========================
function loadSession() {
  try {
    const raw = localStorage.getItem("cg_session");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function clearSession() {
  localStorage.removeItem("cg_session");
}

const s = loadSession();
const SESSION = {
  email: s?.email || "",
  senha: s?.senha || "",
  cliente: s?.cliente || ""
};

if (!SESSION.email || !SESSION.senha) window.location.href = "./login.html";
if (String(SESSION.cliente || "").toUpperCase() !== "ADM") window.location.href = "./dashboard_aereo.html";

const adminLabel = document.getElementById("adminLabel");
if (adminLabel) adminLabel.textContent = `Logado: ${SESSION.email}`;

// =========================
// Tema (Escuro/Claro) – simples e persistente
// =========================
const THEME_KEY = "cg_theme";

function getTheme() {
  try {
    const t = String(localStorage.getItem(THEME_KEY) || "").trim();
    return (t === "light" || t === "dark") ? t : "dark";
  } catch {
    return "dark";
  }
}

function applyTheme(theme) {
  // Padrão do projeto: atributo só no tema claro
  if (theme === "light") {
    document.documentElement.setAttribute("data-theme", "light");
  } else {
    document.documentElement.removeAttribute("data-theme");
  }

  const icon = document.getElementById("themeToggleIcon");
  const text = document.getElementById("themeToggleText");
  const isLight = theme === "light";

  if (icon) icon.className = isLight ? "fas fa-sun theme-toggle-icon" : "fas fa-moon theme-toggle-icon";
  if (text) text.textContent = isLight ? "Claro" : "Escuro";
}

function toggleTheme() {
  const cur = getTheme();
  const next = cur === "light" ? "dark" : "light";
  try { localStorage.setItem(THEME_KEY, next); } catch { }
  applyTheme(next);
}

// aplica tema ao carregar
applyTheme(getTheme());

const themeBtn = document.getElementById("themeToggleBtn");
if (themeBtn) themeBtn.addEventListener("click", toggleTheme);


// =========================
// UI helpers
// =========================
const msgEl = document.getElementById("msg");
function showMessage(text, type = "ok") {
  msgEl.className = "msg " + type;
  msgEl.textContent = text;
  msgEl.style.display = "block";

  if (modalMsg && !userModal.classList.contains("hidden")) {
    modalMsg.className = "msg " + type;
    modalMsg.textContent = text;
    modalMsg.style.display = "block";
  }
}
function hideMessage() {
  msgEl.style.display = "none";
  if (modalMsg) modalMsg.style.display = "none";
}

// =========================
// Estado
// =========================
let ALL_USERS = [];      // [{cliente,email,...}]
let FILTERED = [];

const clienteFilter = document.getElementById("clienteFilter"); // input
const emailSearch = document.getElementById("emailSearch");
// ✅ Garantir que o filtro de e-mail fique sempre vazio ao carregar/recarregar
// (Evita autofill do navegador usando o e-mail do login)
if (emailSearch) emailSearch.value = "";

function clearEmailSearchAndRefresh() {
  if (!emailSearch) return;
  const hadValue = Boolean(emailSearch.value);
  emailSearch.value = "";
  // Se já carregou dados, reaplica para mostrar a lista completa
  if (hadValue && Array.isArray(ALL_USERS) && ALL_USERS.length) applyFilters();
}

// Alguns navegadores preenchem depois do JS rodar; limpa de novo
window.addEventListener("load", () => setTimeout(clearEmailSearchAndRefresh, 0));
window.addEventListener("pageshow", () => setTimeout(clearEmailSearchAndRefresh, 0));


// Evitar autofill/restauração do navegador no filtro de e-mail
function clearEmailSearch() {
  if (!emailSearch) return;
  emailSearch.value = "";
}

// Limpa imediatamente e também após load/pageshow (Chrome às vezes preenche depois)
clearEmailSearch();
window.addEventListener("load", () => {
  clearEmailSearch();
  if (Array.isArray(ALL_USERS) && ALL_USERS.length) applyFilters();
});
window.addEventListener("pageshow", () => {
  clearEmailSearch();
  if (Array.isArray(ALL_USERS) && ALL_USERS.length) applyFilters();
});

const countLabel = document.getElementById("countLabel");
const tbody = document.querySelector("#usersTable tbody");
const emptyState = document.getElementById("emptyState");

// Datalists
const clientesDatalist = document.getElementById("clientesDatalist");
const gruposDatalist = document.getElementById("gruposDatalist");

// caches para validação
let CLIENTES_VALIDOS = new Set();
let GRUPOS_VALIDOS = new Set();

// Modais
const userModal = document.getElementById("userModal");
const modalTitle = document.getElementById("modalTitle");
const modalText = document.getElementById("modalText");
const modalMsg = document.getElementById("modalMsg");
const mCliente = document.getElementById("mCliente");
const mGrupoCliente = document.getElementById("mGrupoCliente");
const mEmail = document.getElementById("mEmail");
const mSenha = document.getElementById("mSenha");
const mClienteCor = document.getElementById("mClienteCor");
const mClienteCorHex = document.getElementById("mClienteCorHex");
const mGrupoCor = document.getElementById("mGrupoCor");
const mGrupoCorHex = document.getElementById("mGrupoCorHex");
const modalCancelBtn = document.getElementById("modalCancelBtn");
const modalSaveBtn = document.getElementById("modalSaveBtn");

const toggleSenhaBtn = document.getElementById("toggleSenha");
if (toggleSenhaBtn) {
  toggleSenhaBtn.addEventListener("click", () => {
    const isPass = mSenha.type === "password";
    mSenha.type = isPass ? "text" : "password";
    toggleSenhaBtn.innerHTML = isPass
      ? '<i class="fas fa-eye-slash"></i>'
      : '<i class="fas fa-eye"></i>';
  });
}


function normalizeHexColor(value) {
  const v = String(value || "").trim();
  if (!v) return "";
  const raw = v.startsWith("#") ? v.slice(1) : v;
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return "#" + raw.split("").map((c) => c + c).join("").toUpperCase();
  }
  if (!/^[0-9a-fA-F]{6}$/.test(raw)) return "";
  return "#" + raw.toUpperCase();
}

function setColorInputs(colorInput, hexInput, hex) {
  const norm = normalizeHexColor(hex);
  if (hexInput) hexInput.value = norm || "";
  if (colorInput) colorInput.value = norm || DEFAULT_BRAND;
}

function syncColorInputs(colorInput, hexInput) {
  if (!colorInput || !hexInput) return;

  colorInput.addEventListener("input", () => {
    hexInput.value = String(colorInput.value || "").toUpperCase();
  });

  hexInput.addEventListener("input", () => {
    const norm = normalizeHexColor(hexInput.value);
    if (norm) colorInput.value = norm;
  });

  hexInput.addEventListener("blur", () => {
    const norm = normalizeHexColor(hexInput.value);
    if (hexInput.value && norm) hexInput.value = norm;
  });
}

syncColorInputs(mClienteCor, mClienteCorHex);
syncColorInputs(mGrupoCor, mGrupoCorHex);

let clienteColorTimer = null;
let grupoColorTimer = null;
let clienteColorReq = 0;
let grupoColorReq = 0;

function scheduleClienteColorFetch() {
  if (!mCliente) return;
  clearTimeout(clienteColorTimer);
  clienteColorTimer = setTimeout(() => {
    const cliente = mCliente.value.trim();
    fetchCorCliente(cliente);
  }, 250);
}

function scheduleGrupoColorFetch() {
  if (!mGrupoCliente) return;
  clearTimeout(grupoColorTimer);
  grupoColorTimer = setTimeout(() => {
    const grupo = mGrupoCliente.value.trim();
    fetchCorGrupo(grupo);
  }, 250);
}

if (mCliente) {
  mCliente.addEventListener("input", scheduleClienteColorFetch);
  mCliente.addEventListener("change", scheduleClienteColorFetch);
  mCliente.addEventListener("blur", scheduleClienteColorFetch);
}
if (mGrupoCliente) {
  mGrupoCliente.addEventListener("input", scheduleGrupoColorFetch);
  mGrupoCliente.addEventListener("change", scheduleGrupoColorFetch);
  mGrupoCliente.addEventListener("blur", scheduleGrupoColorFetch);
}

async function fetchCorCliente(cliente) {
  const reqId = ++clienteColorReq;
  if (!mClienteCor || !mClienteCorHex) return;
  if (!cliente) {
    setColorInputs(mClienteCor, mClienteCorHex, "");
    return;
  }
  try {
    const data = await apiGetCorCliente(cliente);
    if (reqId !== clienteColorReq) return;
    setColorInputs(mClienteCor, mClienteCorHex, data?.cor || "");
  } catch {
    // silencioso
  }
}

async function fetchCorGrupo(grupo) {
  const reqId = ++grupoColorReq;
  if (!mGrupoCor || !mGrupoCorHex) return;
  if (!grupo) {
    setColorInputs(mGrupoCor, mGrupoCorHex, "");
    return;
  }
  try {
    const data = await apiGetCorGrupo(grupo);
    if (reqId !== grupoColorReq) return;
    const corGrupo = data?.cor || "";
    setColorInputs(mGrupoCor, mGrupoCorHex, corGrupo);

    // Se cliente estiver vazio, assume a cor do grupo
    const clienteAtual = (mCliente?.value || "").trim();
    const clienteHex = normalizeHexColor(mClienteCorHex?.value || "");
    if (!clienteAtual && !clienteHex && corGrupo) {
      setColorInputs(mClienteCor, mClienteCorHex, corGrupo);
    }
  } catch {
    // silencioso
  }
}
/** ✅ NOVO: gerar senha aleatória de 6 dígitos (preenche o campo) */
const genSenhaBtn = document.getElementById("genSenha");
function gerarSenha6Digitos() {
  // 000000 - 999999 (mantém zeros à esquerda)
  return String(Math.floor(Math.random() * 1000000)).padStart(6, "0");
}
if (genSenhaBtn) {
  genSenhaBtn.addEventListener("click", () => {
    const nova = gerarSenha6Digitos();
    mSenha.type = "text"; // mostra para copiar
    mSenha.value = nova;
    if (toggleSenhaBtn) toggleSenhaBtn.innerHTML = '<i class="fas fa-eye-slash"></i>';
    showMessage("Senha gerada. Clique em Salvar para aplicar ao usuário.", "ok");
    mSenha.focus();
    mSenha.select();
  });
}

const confirmModal = document.getElementById("confirmModal");
const confirmText = document.getElementById("confirmText");
const confirmCancelBtn = document.getElementById("confirmCancelBtn");
const confirmOkBtn = document.getElementById("confirmOkBtn");

let MODAL_MODE = "create"; // create | edit
let EDITING_USER = null;   // {cliente,email}
let PENDING_DELETE = null; // {cliente,email}

// =========================
// Navegação
// =========================
document.getElementById("logoutBtn").addEventListener("click", () => {
  clearSession();
  window.location.href = "./login.html";
});
document.getElementById("goDashboardBtn").addEventListener("click", () => {
  window.location.href = "./dashboard_geral.html";
});
document.getElementById("refreshBtn").addEventListener("click", () => {
  fetchUsers();
  fetchClientesValidos();
  fetchGruposValidos();
});
document.getElementById("newBtn").addEventListener("click", () => {
  openCreateModal();
});

// =========================
// Fetch listagem de usuários
// =========================
async function fetchUsers() {
  hideMessage();
  tbody.innerHTML = `<tr><td colspan="5"><span class="loading"><i class="fas fa-spinner fa-spin"></i> Carregando...</span></td></tr>`;
  emptyState.classList.add("hidden");

  try {
    const res = await fetch(`${API_BASE}/admin/users/list`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        admin_email: SESSION.email,
        admin_senha: SESSION.senha
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Erro HTTP ${res.status}`);

    ALL_USERS = Array.isArray(data.rows) ? data.rows : [];
    applyFilters();

  } catch (e) {
    tbody.innerHTML = "";
    showMessage("Erro ao carregar usuários: " + (e?.message || "falha"), "error");
  }
}

function applyFilters() {
  const cSel = String(clienteFilter.value || "").trim().toLowerCase(); // digitando
  const q = String(emailSearch.value || "").trim().toLowerCase();

  FILTERED = ALL_USERS.filter(u => {
    const cliente = String(u?.cliente || "").trim();
    const email = String(u?.email || "").trim().toLowerCase();

    const okCliente = cSel ? cliente.toLowerCase().includes(cSel) : true;
    const okEmail = q ? email.includes(q) : true;

    return okCliente && okEmail;
  });

  renderTable(FILTERED);
}

function renderTable(list) {
  tbody.innerHTML = "";
  countLabel.textContent = `${list.length}`;

  if (!list.length) {
    emptyState.classList.remove("hidden");
    return;
  }
  emptyState.classList.add("hidden");

  for (const u of list) {
    const tr = document.createElement("tr");

    tr.innerHTML = `
      <td>${escapeHtml(u.cliente)}</td>
      <td>${escapeHtml(u.grupo_cliente)}</td>
      <td>${escapeHtml(u.email)}</td>
      <td>
        <div class="senhaCell">
          <span class="senhaMask" data-senha="${escapeHtml(u.senha)}">******</span>
          <button class="senhaBtn" title="Mostrar/ocultar senha" data-action="toggle-senha">
            <i class="fas fa-eye"></i>
          </button>
        </div>
      </td>
      <td style="text-align:right;">
        <div class="rowActions">
          <button class="iconAction" title="Editar" data-action="edit">
            <i class="fas fa-pen"></i>
          </button>
          <button class="iconAction danger" title="Excluir" data-action="delete">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </td>
    `;

    tr.querySelector('[data-action="edit"]').addEventListener("click", () => {
      const mask = tr.querySelector('.senhaMask');
      if (mask) u.senha = mask.getAttribute('data-senha') || u.senha || "";
      openEditModal(u);
    });
    tr.querySelector('[data-action="delete"]').addEventListener("click", () => openDeleteConfirm(u));
    const senhaBtn = tr.querySelector('[data-action="toggle-senha"]');
    if (senhaBtn) {
      senhaBtn.addEventListener("click", () => {
        const mask = tr.querySelector('.senhaMask');
        if (!mask) return;
        const current = mask.textContent || '';
        if (current === '******') {
          mask.textContent = mask.getAttribute('data-senha') || '';
          senhaBtn.innerHTML = '<i class="fas fa-eye-slash"></i>';
        } else {
          mask.textContent = '******';
          senhaBtn.innerHTML = '<i class="fas fa-eye"></i>';
        }
      });
    }
    tbody.appendChild(tr);
  }
}

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// filtros
clienteFilter.addEventListener("input", applyFilters);
emailSearch.addEventListener("input", applyFilters);

// =========================
// Carregar clientes válidos (NomeCliente)
// =========================
async function fetchClientesValidos() {
  try {
    const res = await fetch(`${API_BASE}/admin/clientes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        admin_email: SESSION.email,
        admin_senha: SESSION.senha
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) return;

    const clientes = Array.isArray(data.clientes) ? data.clientes : [];
    CLIENTES_VALIDOS = new Set(clientes.map(c => String(c).trim()).filter(Boolean));

    clientesDatalist.innerHTML = "";
    for (const c of clientes) {
      const opt = document.createElement("option");
      opt.value = c;
      clientesDatalist.appendChild(opt);
    }
  } catch {
    // silencioso
  }
}

// =========================
// Carregar grupos válidos (GrupoEmpresarial)
// =========================
async function fetchGruposValidos() {
  try {
    const res = await fetch(`${API_BASE}/admin/grupos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        admin_email: SESSION.email,
        admin_senha: SESSION.senha
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) return;

    const grupos = Array.isArray(data.grupos) ? data.grupos : [];
    GRUPOS_VALIDOS = new Set(grupos.map(g => String(g).trim().toLowerCase()).filter(Boolean));

    gruposDatalist.innerHTML = "";
    for (const g of grupos) {
      const opt = document.createElement("option");
      opt.value = g;
      gruposDatalist.appendChild(opt);
    }
  } catch {
    // silencioso
  }
}

// =========================
// Modais
// =========================
function openCreateModal() {
  MODAL_MODE = "create";
  EDITING_USER = null;

  modalTitle.textContent = "Novo usuário";
  modalText.textContent = "Preencha os dados do usuário e clique em Salvar.";

  mCliente.value = "";
  mGrupoCliente.value = "";
  mEmail.value = "";
  mSenha.value = "";
  mSenha.type = "password";
  if (toggleSenhaBtn) toggleSenhaBtn.innerHTML = '<i class="fas fa-eye"></i>';
  mEmail.disabled = false;

  setColorInputs(mClienteCor, mClienteCorHex, "");
  setColorInputs(mGrupoCor, mGrupoCorHex, "");

  userModal.classList.remove("hidden");
}

function openEditModal(user) {
  MODAL_MODE = "edit";
  EDITING_USER = { ...user };

  modalTitle.textContent = "Editar usuário";
  modalText.textContent = "Edite cliente/e-mail e/ou altere a senha. (Senha vazia = não altera senha).";

  mCliente.value = String(user.cliente || "");
  mGrupoCliente.value = String(user.grupo_cliente || "");
  mEmail.value = String(user.email || "");
  mSenha.value = String(user.senha || "");
  mSenha.type = "password";
  if (toggleSenhaBtn) toggleSenhaBtn.innerHTML = '<i class="fas fa-eye"></i>';
  mEmail.disabled = false;

  setColorInputs(mClienteCor, mClienteCorHex, "");
  setColorInputs(mGrupoCor, mGrupoCorHex, "");
  fetchCorCliente(mCliente.value.trim());
  fetchCorGrupo(mGrupoCliente.value.trim());

  userModal.classList.remove("hidden");
}

function closeUserModal() {
  userModal.classList.add("hidden");
  if (modalMsg) modalMsg.style.display = "none";
}

modalCancelBtn.addEventListener("click", closeUserModal);

// salvar (create / edit)
modalSaveBtn.addEventListener("click", async () => {
  hideMessage();

  const cliente = mCliente.value.trim();
  const grupo_cliente = (mGrupoCliente.value || "").trim();
  const email = mEmail.value.trim().toLowerCase();
  const senha = mSenha.value;

  const corClienteRaw = (mClienteCorHex?.value || "").trim();
  const corGrupoRaw = (mGrupoCorHex?.value || "").trim();
  const cor_cliente = normalizeHexColor(corClienteRaw);
  const cor_grupo = normalizeHexColor(corGrupoRaw);

  if (corClienteRaw && !cor_cliente) {
    showMessage("Cor do cliente invalida. Use HEX #RRGGBB.", "error");
    return;
  }
  if (corGrupoRaw && !cor_grupo) {
    showMessage("Cor do grupo invalida. Use HEX #RRGGBB.", "error");
    return;
  }
  if (cor_grupo && !grupo_cliente) {
    showMessage("Para definir cor de grupo, informe o Grupo Empresarial.", "error");
    return;
  }

  if (!email) {
    showMessage("Cliente e e-mail são obrigatórios.", "error");
    return;
  }

  // valida cliente contra lista do banco (se carregou)
  if (cliente && CLIENTES_VALIDOS.size > 0 && !CLIENTES_VALIDOS.has(cliente)) {
    showMessage("Cliente inválido. Selecione um cliente existente nas sugestões.", "error");
    return;
  }

  // valida grupo só se foi preenchido (opcional)
  if (grupo_cliente && GRUPOS_VALIDOS.size > 0 && !GRUPOS_VALIDOS.has(grupo_cliente.toLowerCase())) {
    showMessage("Grupo Empresarial inválido. Selecione um grupo existente nas sugestões.", "error");
    return;
  }

  if (MODAL_MODE === "create" && !senha) {
    showMessage("Para novo usuário, a senha é obrigatória.", "error");
    return;
  }

  modalSaveBtn.disabled = true;
  const old = modalSaveBtn.innerHTML;
  modalSaveBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Salvando...`;

  try {
    if (MODAL_MODE === "create") {
      await apiCreateUser({ cliente, email, senha, grupo_cliente, cor_cliente, cor_grupo });
      showMessage("Usuário criado com sucesso.", "ok");
      await fetchUsers();
      setTimeout(closeUserModal, 500);
      return;
    }

    // edit (senha já funciona; editar cliente/email/grupo depende de rota futura)
    const oldEmail = String(EDITING_USER?.email || "").trim().toLowerCase();
    const oldCliente = String(EDITING_USER?.cliente || "").trim();

    if (senha && oldEmail) {
      await apiUpdatePassword({ email: oldEmail, nova_senha: senha });
    }

    const emailChanged = oldEmail && email && (email !== oldEmail);
    const clienteChanged = (cliente !== oldCliente);
    const grupoChanged = (grupo_cliente !== String(EDITING_USER?.grupo_cliente || ""));

    if (emailChanged || clienteChanged || grupoChanged || cor_cliente || cor_grupo) {
      await apiUpdateUserMeta({ old_email: oldEmail, email, cliente, grupo_cliente, cor_cliente, cor_grupo });
    }
    showMessage("Usuário atualizado.", "ok");
    await fetchUsers();
    setTimeout(closeUserModal, 500);

  } catch (e) {
    showMessage(e?.message || "Falha ao salvar.", "error");
  } finally {
    modalSaveBtn.disabled = false;
    modalSaveBtn.innerHTML = old;
  }
});

// delete confirm
function openDeleteConfirm(user) {
  PENDING_DELETE = { ...user };
  confirmText.textContent = `Excluir o usuário ${user.email} (cliente: ${user.cliente})?`;
  confirmModal.classList.remove("hidden");
}
function closeConfirm() {
  confirmModal.classList.add("hidden");
  PENDING_DELETE = null;
}
confirmCancelBtn.addEventListener("click", closeConfirm);

confirmOkBtn.addEventListener("click", async () => {
  if (!PENDING_DELETE) return;
  hideMessage();

  confirmOkBtn.disabled = true;
  const old = confirmOkBtn.innerHTML;
  confirmOkBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Excluindo...`;

  try {
    await apiDeleteUser({ email: PENDING_DELETE.email });
    closeConfirm();
    await fetchUsers();
    showMessage("Usuário excluído.", "ok");
  } catch (e) {
    showMessage(e?.message || "Falha ao excluir.", "error");
  } finally {
    confirmOkBtn.disabled = false;
    confirmOkBtn.innerHTML = old;
  }
});

// =========================
// API calls
// =========================
async function apiGetCorCliente(cliente) {
  const res = await fetch(`${API_BASE}/admin/cliente-cor`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      admin_email: SESSION.email,
      admin_senha: SESSION.senha,
      cliente
    })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(data.error || `Erro ao buscar cor do cliente (HTTP ${res.status})`);
  return data;
}

async function apiGetCorGrupo(grupo_cliente) {
  const res = await fetch(`${API_BASE}/admin/grupo-cor`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      admin_email: SESSION.email,
      admin_senha: SESSION.senha,
      grupo_cliente
    })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(data.error || `Erro ao buscar cor do grupo (HTTP ${res.status})`);
  return data;
}

async function apiCreateUser({ cliente, email, senha, grupo_cliente, cor_cliente, cor_grupo }) {
  const payload = {
    admin_email: SESSION.email,
    admin_senha: SESSION.senha,
    email,
    senha,
    grupo_cliente,
    ...(cliente ? { cliente } : {}),
    ...(cor_cliente ? { cor_cliente } : {}),
    ...(cor_grupo ? { cor_grupo } : {})
  };

  const res = await fetch(`${API_BASE}/admin/users`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(data.error || `Erro ao criar usuário (HTTP ${res.status})`);
  return data;
}

async function apiUpdatePassword({ email, nova_senha }) {
  const res = await fetch(`${API_BASE}/admin/users/password`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      admin_email: SESSION.email,
      admin_senha: SESSION.senha,
      email,
      nova_senha
    })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(data.error || `Erro ao atualizar senha (HTTP ${res.status})`);
  return data;
}

// ⚠️ rota ainda não existe no backend (vamos ajustar depois)
async function apiUpdateUserMeta({ old_email, email, cliente, grupo_cliente, cor_cliente, cor_grupo }) {
  const res = await fetch(`${API_BASE}/admin/users`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      admin_email: SESSION.email,
      admin_senha: SESSION.senha,
      old_email,
      email,
      cliente,
      grupo_cliente,
      ...(cor_cliente ? { cor_cliente } : {}),
      ...(cor_grupo ? { cor_grupo } : {})
    })
  });



  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(data.error || `Erro ao editar usuário (HTTP ${res.status})`);
  return data;
}

// ⚠️ rota ainda não existe no backend (vamos ajustar depois)
async function apiDeleteUser({ email }) {
  const res = await fetch(`${API_BASE}/admin/users`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      admin_email: SESSION.email,
      admin_senha: SESSION.senha,
      email
    })
  });

  if (res.status === 404 || res.status === 405) {
    throw new Error("Backend ainda não tem rota para excluir usuário. (Depois ajustamos o main.py)");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(data.error || `Erro ao excluir (HTTP ${res.status})`);
  return data;
}

// =========================
// init
// =========================
fetchClientesValidos();
fetchGruposValidos();
fetchUsers();
