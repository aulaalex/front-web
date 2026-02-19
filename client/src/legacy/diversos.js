const API_BASE = "https://clientesglobalis-150241466148.us-central1.run.app";
const DEFAULT_BRAND = "#094E67";

// ====== Dataset (raw + filtrado no front) ======
let __rawRows = [];
let __filteredRows = [];

const __exportCache = {
  centroCusto: [],
  passageiros: [],
  topClientes: [],
  destinosNac: [],
  destinosInt: [],
  trechosNac: [],
  trechosInt: []
};

// ✅ lê a sessão do mesmo jeito que o login.html salva
function loadSession() {
  try {
    const raw = localStorage.getItem("cg_session");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const s = loadSession();
const SESSION = {
  email: s?.email || "",
  senha: s?.senha || "",
  cliente: s?.cliente || "",
  grupo_cliente: s?.grupo_cliente || s?.grupoCliente || "",
  display_name: (s?.grupo_cliente || s?.grupoCliente || s?.cliente || "Cliente"),
  cor_cliente: s?.cor_cliente || "",
  cor_grupo: s?.cor_grupo || "",
  cor_ativa: s?.cor_ativa || s?.cor_grupo || s?.cor_cliente || ""
};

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

function hexToRgb(hex) {
  const norm = normalizeHexColor(hex);
  if (!norm) return null;
  const v = norm.slice(1);
  return {
    r: parseInt(v.slice(0, 2), 16),
    g: parseInt(v.slice(2, 4), 16),
    b: parseInt(v.slice(4, 6), 16)
  };
}

function applyBrandColor(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return;
  const root = document.documentElement;
  root.style.setProperty("--brand", normalizeHexColor(hex));
  root.style.setProperty("--brand-rgb", `${rgb.r}, ${rgb.g}, ${rgb.b}`);
  root.style.setProperty("--accent", `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, .55)`);
  root.style.setProperty("--grid", `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, .10)`);
  root.style.setProperty("--stroke", `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, .12)`);
}

function applyBrandFromSession() {
  const hex = normalizeHexColor(SESSION.cor_ativa || SESSION.cor_grupo || SESSION.cor_cliente || "");
  if (hex) applyBrandColor(hex);
}

function getBrandRgb() {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--brand-rgb").trim();
  if (raw) return raw;
  const fallback = hexToRgb(DEFAULT_BRAND);
  return fallback ? `${fallback.r}, ${fallback.g}, ${fallback.b}` : "9, 78, 103";
}

function brandRgba(alpha) {
  return `rgba(${getBrandRgb()}, ${alpha})`;
}

applyBrandFromSession();



function isAdminSession() {
  const c = String(SESSION.cliente || "").trim().toUpperCase();
  const e = String(SESSION.email || "").trim().toLowerCase();
  return c === "ADM" || e.includes("adm");
}

const IS_ADMIN = isAdminSession();

function isGroupSession() {
  return !IS_ADMIN && String(SESSION.grupo_cliente || "").trim() !== "";
}


function getAdminFilterValues() {
  const grupo = document.getElementById("grupoClienteSelect")?.value || "all";
  const cliente = document.getElementById("clienteSelect")?.value || "all";
  return { grupo, cliente };
}

function getGroupClientFilterValue() {
  return document.getElementById("grupoClienteFilter")?.value || "all";
}


function getDisplayLabel() {
  if (IS_ADMIN) {
    const { grupo, cliente } = getAdminFilterValues();
    if (cliente && cliente !== "all") return `ADM ??? ${cliente}`;
    if (grupo && grupo !== "all") return `ADM ??? ${grupo}`;
    return "ADM ??? TODOS";
  }
  const base = SESSION.display_name || SESSION.cliente || "Cliente";
  if (isGroupSession()) {
    const cliente = getGroupClientFilterValue();
    if (cliente && cliente !== "all") return `${base} ??? ${cliente}`;
  }
  return base;
}

function updateClienteLabel(suffix = "") {
  const clienteLabel = document.getElementById("clienteLabel");
  if (!clienteLabel) return;
  const base = getDisplayLabel();
  clienteLabel.textContent = suffix ? `${base} ${suffix}` : base;
}

if (!SESSION.email || !SESSION.senha) {
  window.location.href = "./login.html";
}

// ====== Estado global ======
const state = {
  scope: "Geral",
  produto: "Diversos",
  modes: { evolucao: "money", destinos: "money" },
  columns: [],
  fieldMap: null, // carregado do localStorage
};

// ====== Dataset ======
let rows = [];

// =========================
// ✅ PADRONIZAÇÃO NUMÉRICA
// =========================
const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const INT = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const NUM2 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const PCT = new Intl.NumberFormat("pt-BR", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });

// =========================
// ✅ Value labels plugin (exibe valor em cima das barras)
// =========================
const VALUE_LABEL_PLUGIN = {
  id: "valueLabels",
  afterDatasetsDraw(chart, args, pluginOptions) {
    const opt = pluginOptions || {};
    if (!opt.display) return;
    const { ctx } = chart;
    const meta = chart.getDatasetMeta(0);
    if (!meta || !meta.data) return;

    ctx.save();
    ctx.font = "700 11px ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial";
    const __colors = (typeof getChartColors === "function") ? getChartColors() : null;
    const currentTheme = document.documentElement.getAttribute('data-theme');
    ctx.fillStyle = (__colors && __colors.textColor) ? __colors.textColor : (currentTheme === 'light' ? "#1a2332" : "rgba(216,230,238,.92)");
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";

    const formatter = typeof opt.formatter === "function" ? opt.formatter : (v) => v;

    meta.data.forEach((bar, idx) => {
      const v = chart.data.datasets[0].data[idx];
      const label = formatter(v);
      // Para barra vertical, bar.y é topo da barra - aumentado offset para 10px
      const x = bar.x;
      const y = bar.y - 10;
      ctx.fillText(label, x, y);
    });

    ctx.restore();
  }
};
try { Chart.register(VALUE_LABEL_PLUGIN); } catch(e) {}

function toNumber(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (v === null || v === undefined) return 0;
  let s = String(v).trim();
  if (!s) return 0;
  s = s.replace(/[^\d.,-]/g, "");
  const lastDot = s.lastIndexOf(".");
  const lastComma = s.lastIndexOf(",");
  const decPos = Math.max(lastDot, lastComma);
  if (decPos >= 0) {
    const intPart = s.slice(0, decPos).replace(/[.,]/g, "");
    const decPart = s.slice(decPos + 1).replace(/[^\d]/g, "");
    s = `${intPart}.${decPart}`;
  } else {
    s = s.replace(/[.,]/g, "");
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

function escapeHTML(str){
  return String(str ?? "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[m]));
}


function fmtMoney(v) { return BRL.format(toNumber(v)); }
function fmtInt(v) { return INT.format(Math.round(toNumber(v))); }
function fmtNum2(v) { return NUM2.format(toNumber(v)); }
function fmtPct(v) { return PCT.format(toNumber(v)); }

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}


function repBarHTML(pct01) {
  const w = Math.max(0, Math.min(100, pct01 * 100));
  return `<div class="repBar"><span style="width:${w.toFixed(1)}%"></span></div>`;
}

function renderRankTable({ tableId, items, limit, labelTotal = "TOTAL →", shareWithinTop = true }) {
  const table = document.getElementById(tableId);
  const tbody = table.querySelector("tbody");
  const tfoot = table.querySelector("tfoot");
  tbody.innerHTML = "";
  if (tfoot) tfoot.innerHTML = "";

  const top = items.slice(0, limit);
  const topTotal = top.reduce((acc, i) => acc + i.valor, 0);
  const maxShare = top.reduce((acc, i) => Math.max(acc, (topTotal > 0 ? i.valor / topTotal : 0)), 0);

  for (const i of top) {
    const share = topTotal > 0 ? i.valor / topTotal : 0;
    const rep = shareWithinTop ? share : (maxShare > 0 ? share / maxShare : 0);

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(i.label)}</td>
      <td>${fmtMoney(i.valor)}</td>
      <td>${fmtMoney(i.media)}</td>
      <td>${fmtPct(share)}</td>
      <td>${repBarHTML(rep)}</td>
    `;
    tbody.appendChild(tr);
  }

  if (tfoot) {
    const tf = document.createElement("tr");
    tf.innerHTML = `
      <td>${labelTotal}</td>
      <td>${fmtMoney(topTotal)}</td>
      <td>${fmtMoney(top.length ? (topTotal / Math.max(1, top.reduce((a, i) => a + (i.reservas ?? i.reservas ?? 0), 0))) : 0)}</td>
      <td>${fmtPct(1)}</td>
      <td></td>
    `;
    tfoot.appendChild(tf);
  }

  return { top, topTotal };
}

function isoDate(d) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseDate(v) {
if (!v) return null;
  if (v instanceof Date) return v;
  const t = String(v).trim();
  const s = t.slice(0, 10);

  // YYYY-MM-DD
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));

  // DD/MM/YYYY
  m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));

  // fallback
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}


function monthKey(date) {
  const d = parseDate(date);
  if (!d) return "ND";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}
function monthLabel(key) {
  if (key === "ND") return "ND";
  const [y, m] = key.split("-");
  return `${m}/${y}`;
}


function monthOnlyKey(date) {
  const d = parseDate(date);
  if (!d) return "ND";
  return String(d.getMonth() + 1).padStart(2, "0");
}


const MONTHS_PT = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
function monthOnlyLabel(mm) {
  const i = Math.max(0, Math.min(11, Number(mm) - 1));
  return MONTHS_PT[i] || mm;
}

function groupBy(arr, keyFn) {
  const map = new Map();
  for (const r of arr) {
    const k = keyFn(r);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(r);
  }
  return map;
}

function distinctCount(arr, field) {
  const s = new Set();
  for (const r of arr) s.add(String(r?.[field] ?? "").trim());
  s.delete("");
  s.delete("ND");
  return s.size;
}


function getReservaField() {
  // Hotel: preferir Localizador, senão usa o mapeamento de "bilhete", senão Bilhete
  const mapped = getF("bilhete");
  if (state.columns && state.columns.includes("Localizador")) return "Localizador";
  if (mapped && state.columns && state.columns.includes(mapped)) return mapped;
  if (state.columns && state.columns.includes("Bilhete")) return "Bilhete";
  return mapped || "Localizador";
}

function countReservas(arr) {
  const reservaField = getReservaField();

  // 1) distinct não-vazio
  const set = new Set();
  let empties = 0;

  for (const r of arr || []) {
    const v = r?.[reservaField];
    const s = (v === undefined || v === null) ? "" : String(v).trim();
    if (s) set.add(s);
    else empties++;
  }

  // 2) fallback: se tudo vazio e existir Bilhete, tenta Bilhete
  if (set.size === 0 && reservaField !== "Bilhete") {
    const s2 = new Set();
    let e2 = 0;
    for (const r of arr || []) {
      const v = r?.["Bilhete"];
      const s = (v === undefined || v === null) ? "" : String(v).trim();
      if (s) s2.add(s);
      else e2++;
    }
    if (s2.size) return s2.size + e2;
    return arr?.length || 0;
  }

  // 3) conta "sem localizador" como 1 reserva cada (não deixa zerar)
  return set.size + empties;
}


// =========================
// ✅ Antecedência (regras do print)
// =========================
const ANT_BINS = [
  { label: "0 a 1 dia", min: 0, max: 1, order: 1 },
  { label: "2 a 4 dias", min: 2, max: 4, order: 2 },
  { label: "5 a 7 dias", min: 5, max: 7, order: 3 },
  { label: "8 a 10 dias", min: 8, max: 10, order: 4 },
  { label: "11 a 14 dias", min: 11, max: 14, order: 5 },
  { label: "15 a 21 dias", min: 15, max: 21, order: 6 },
  { label: "22 a 28 dias", min: 22, max: 28, order: 7 },
  { label: "29 a 35 dias", min: 29, max: 35, order: 8 },
  { label: "36+ dias", min: 36, max: 999999, order: 9 },
];

function antecedenciaFaixa(v) {
  // ✅ regra: sem valor/ND entra em 0 a 1 dia
  if (v === null || v === undefined) return "0 a 1 dia";
  const sv = String(v).trim();
  if (!sv || sv.toUpperCase() === "ND") return "0 a 1 dia";

  const n = toNumber(v);
  if (!Number.isFinite(n) || n < 0) return "0 a 1 dia";

  const bin = ANT_BINS.find(b => n >= b.min && n <= b.max);
  return bin ? bin.label : "0 a 1 dia";
}


// =========================
// ✅ Campo dinâmico: se não existir, perguntar o nome correto
// =========================
const MAP_KEY = "cg_field_map_aereo_v1";
function loadFieldMap() {
  try {
    const raw = localStorage.getItem(MAP_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}
function saveFieldMap(map) {
  try { localStorage.setItem(MAP_KEY, JSON.stringify(map)); } catch { }
}

function showFieldModal({ logicalName, wantedNames, columns, extraOptions = [] }) {
  const modal = document.getElementById("fieldModal");
  const text = document.getElementById("fieldModalText");
  const select = document.getElementById("fieldSelect");
  const okBtn = document.getElementById("fieldOkBtn");
  const cancelBtn = document.getElementById("fieldCancelBtn");

  text.textContent =
    `Não encontrei a coluna para "${logicalName}". Eu esperava algo como: ${wantedNames.join(", ")}.`;

  select.innerHTML = "";

  const opts = [
    ...extraOptions.map(o => ({ value: o.value, label: o.label })),
    ...columns.map(c => ({ value: c, label: c })),
  ];

  for (const o of opts) {
    const opt = document.createElement("option");
    opt.value = o.value;
    opt.textContent = o.label;
    select.appendChild(opt);
  }

  modal.classList.remove("hidden");

  return new Promise((resolve) => {
    const cleanup = () => {
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      modal.classList.add("hidden");
    };
    okBtn.onclick = () => {
      const val = select.value;
      cleanup();
      resolve(val);
    };
    cancelBtn.onclick = () => {
      cleanup();
      resolve(null);
    };
  });
}

async function resolveField(logicalKey, wantedNames, { required = true, extraOptions = [] } = {}) {
  const columns = state.columns || [];
  const map = state.fieldMap || {};

  // 1) usa mapeamento salvo
  const mapped = map[logicalKey];
  if (mapped && (mapped.startsWith("__") || columns.includes(mapped))) return mapped;

  // 2) tenta achar automaticamente
  for (const w of wantedNames) {
    if (columns.includes(w)) {
      map[logicalKey] = w;
      saveFieldMap(map);
      state.fieldMap = map;
      return w;
    }
  }

  // 3) pergunta ao usuário
  if (!required) return null;

  const picked = await showFieldModal({
    logicalName: logicalKey,
    wantedNames,
    columns,
    extraOptions
  });

  if (!picked) return null;

  map[logicalKey] = picked;
  saveFieldMap(map);
  state.fieldMap = map;
  return picked;
}

function getF(logicalKey) {
  return (state.fieldMap || {})[logicalKey];
}

// =========================
// ✅ Charts
// =========================
Chart.defaults.color = "rgba(216,230,238,.85)";
Chart.defaults.borderColor = "rgba(216,230,238,.12)";
Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;

const charts = {
  evolucao: null,
  destinos: null,
  antNac: null,
  antInt: null,
  ciasNac: null,
  ciasInt: null,
  diariasNac: null,
  diariasInt: null,
  miscelPie: null,
};

function makeBarChart(ctx, labels, data, horizontal = false, valueFormatter = (v) => fmtMoney(v), showValueLabels = false) {
  const colors = (typeof getChartColors === "function") ? getChartColors() : {
    textColor: "rgba(216,230,238,.85)",
    mutedColor: "rgba(216,230,238,.65)",
    gridColor: "rgba(216,230,238,.10)",
    borderColor: "rgba(216,230,238,.12)",
    tooltipBg: "#0f1a2d",
    tooltipBorder: "rgba(216,230,238,.14)",
    tooltipText: "rgba(216,230,238,.92)"
  };

  return new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [{
        label: "",
        data,
        backgroundColor: brandRgba(0.85),
        borderColor: colors.borderColor,
        borderWidth: 1,
        borderRadius: 10
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: horizontal ? "y" : "x",
      layout: {
        padding: { top: 30, right: 10, bottom: 5, left: 10 }
      },
      plugins: {
        valueLabels: { display: (!horizontal && showValueLabels), formatter: valueFormatter },
        legend: { display: false },
        tooltip: {
          backgroundColor: colors.tooltipBg,
          borderColor: colors.tooltipBorder,
          borderWidth: 1,
          titleColor: colors.tooltipText,
          bodyColor: colors.tooltipText,
          callbacks: {
            label: (ctx) => valueFormatter(ctx.parsed?.x ?? ctx.parsed?.y ?? ctx.parsed ?? ctx.raw)
          }
        }
      },
      scales: {
        x: {
          grid: { color: colors.gridColor },
          ticks: horizontal
            ? { color: colors.textColor, callback: (v) => valueFormatter(v) }
            : { color: colors.textColor, autoSkip: false, callback: (value, index) => labels?.[index] ?? value }
        },
        y: {
          grid: { color: colors.gridColor },
          ticks: horizontal
            ? { color: colors.textColor, autoSkip: false, callback: (value, index) => labels?.[index] ?? value }
            : { color: colors.textColor, callback: (v) => valueFormatter(v) }
        }
      }
    }
  });
}

function makeDoughnut(ctx, labels, values, valueFormatter = (v) => fmtPct(v)) {
  const colors = (typeof getChartColors === "function") ? getChartColors() : {
    textColor: "rgba(216,230,238,.85)",
    gridColor: "rgba(216,230,238,.10)",
    tooltipBg: "#0f1a2d",
    tooltipBorder: "rgba(216,230,238,.14)",
    tooltipText: "rgba(216,230,238,.92)"
  };

  return new Chart(ctx, {
    type: "doughnut",
    data: {
      labels,
      datasets: [{ data: values }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "right",
          labels: { boxWidth: 10, boxHeight: 10, color: colors.textColor }
        },
        tooltip: {
          backgroundColor: colors.tooltipBg,
          borderColor: colors.tooltipBorder,
          borderWidth: 1,
          titleColor: colors.tooltipText,
          bodyColor: colors.tooltipText,
          callbacks: {
            label: (ctx) => `${ctx.label}: ${valueFormatter(ctx.parsed)}`
          }
        }
      },
      cutout: "62%"
    }
  });
}

// =========================
// ✅ API
// =========================
function setDefaultLast12Months() {
  const iniEl = document.getElementById("dtIni");
  const fimEl = document.getElementById("dtFim");
  if (!iniEl || !fimEl) return;
  if (iniEl.value || fimEl.value) return;

  const hoje = new Date();
  const ini = new Date(hoje);
  ini.setFullYear(ini.getFullYear() - 1);

  fimEl.value = isoDate(hoje);
  iniEl.value = isoDate(ini);
}

// =========================
// ✅ Filtros ADM (Grupo/Cliente)
// =========================
async function fetchAdminClientes() {
  try {
    const res = await fetch(`${API_BASE}/admin/clientes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ admin_email: SESSION.email, admin_senha: SESSION.senha })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) return [];
    return Array.isArray(data.clientes) ? data.clientes : [];
  } catch {
    return [];
  }
}

async function fetchAdminGrupos() {
  try {
    const res = await fetch(`${API_BASE}/admin/grupos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ admin_email: SESSION.email, admin_senha: SESSION.senha })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) return [];
    return Array.isArray(data.grupos) ? data.grupos : [];
  } catch {
    return [];
  }
}

function populateAdminSelect(selectEl, values) {
  if (!selectEl) return;
  const current = selectEl.value || "all";
  const opts = ['<option value="all">Geral</option>']
    .concat(values.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`));
  selectEl.innerHTML = opts.join("");
  selectEl.value = values.includes(current) ? current : "all";
}

async function initAdminFilters() {
  const adminRow = document.getElementById("adminFilters");
  if (!IS_ADMIN || !adminRow) return;

  adminRow.classList.remove("hidden");
  const [clientes, grupos] = await Promise.all([fetchAdminClientes(), fetchAdminGrupos()]);
  populateAdminSelect(document.getElementById("clienteSelect"), clientes);
  populateAdminSelect(document.getElementById("grupoClienteSelect"), grupos);

  document.getElementById("clienteSelect")?.addEventListener("change", () => updateClienteLabel());
  document.getElementById("grupoClienteSelect")?.addEventListener("change", () => updateClienteLabel());
  document.getElementById("applyAdminFiltersBtn")?.addEventListener("click", () => loadAndRender());
}


function populateGroupClienteSelect(inRows) {
  const pill = document.getElementById("grupoClienteFilterPill");
  if (!pill) return;

  if (!isGroupSession()) {
    pill.classList.add("hidden");
    return;
  }

  pill.classList.remove("hidden");
  const select = document.getElementById("grupoClienteFilter");
  if (!select) return;

  const current = select.value || "all";
  const fCliente = getF("cliente") || (state.columns.includes("NomeCliente") ? "NomeCliente" : null);
  if (!fCliente || fCliente === "__IGNORE__") {
    select.innerHTML = '<option value="all">Geral</option>';
    select.value = "all";
    return;
  }

  const set = new Set();
  for (const row of inRows || []) {
    const c = String(row?.[fCliente] ?? "").trim();
    if (c) set.add(c);
  }

  const values = Array.from(set).sort();
  const opts = ['<option value="all">Geral</option>']
    .concat(values.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`));
  select.innerHTML = opts.join("");
  select.value = values.includes(current) ? current : "all";
}

async function fetchHotelCliente() {
  const dtIni = document.getElementById("dtIni").value;
  const dtFim = document.getElementById("dtFim").value;

  const payload = {
    limit: 50000,
    offset: 0
  };

  if (IS_ADMIN) {
    payload.admin_email = SESSION.email;
    payload.admin_senha = SESSION.senha;
    const { grupo, cliente } = getAdminFilterValues();
    if (cliente && cliente !== "all") payload.cliente = cliente;
    if (grupo && grupo !== "all") payload.grupo_cliente = grupo;
  } else {
    payload.email = SESSION.email;
    payload.senha = SESSION.senha;
  }

  if (state.scope === "nacional") payload.tipo_rota = "Nacional";
  if (state.scope === "internacional") payload.tipo_rota = "Internacional";
  if (dtIni) payload.dt_ini = dtIni;
  if (dtFim) payload.dt_fim = dtFim;

  // Produto (NomeTipoMiscelanio) — filtro de "Diversos"
  const __prodEl = document.getElementById("produtoMiscelanioSelect");
  const __prodVal = (__prodEl && __prodEl.value) ? String(__prodEl.value) : "all";
  if (__prodVal && __prodVal !== "all") {
    payload.produto = __prodVal;
  }


  const endpoint = IS_ADMIN ? `${API_BASE}/admin/diversos` : `${API_BASE}/api/diversos/cliente`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  const json = await res.json();
  if (!res.ok || !json.ok) throw new Error(json.error || `Erro HTTP ${res.status}`);

  return {
    rows: json.diversos_data?.rows || [],
    columns: json.diversos_data?.columns || []
  };
}

function splitByRota(allRows) {
  const tipoRota = getF("tipo_rota") || "TipoRota";
  const nac = allRows.filter(r => String(r?.[tipoRota] ?? "").toLowerCase() === "nacional");
  const intl = allRows.filter(r => String(r?.[tipoRota] ?? "").toLowerCase() === "internacional");
  return { nac, intl };
}

function applyScopeToPanels() {
  // ✅ Mesmo com filtro Nacional/Internacional, o dashboard NÃO some.
  // O backend pode retornar somente um lado (ex.: Internacional), e o outro fica zerado.
  [
    "trechosNacPanel","trechosIntPanel",
    "antNacPanel","antIntPanel",
    "diariasNacPanel","diariasIntPanel",
    "ciasNacPanel","ciasIntPanel"
  ].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove("hidden");
  });

  const centroTable = document.getElementById("tableCentroFull");
  if (centroTable) {
    centroTable.classList.remove("hideNac");
    centroTable.classList.remove("hideInt");
  }
}

// =========================
// ✅ Render
// =========================
function renderKPIs(rowsAll, rowsFiltered) {
  const all = Array.isArray(rowsAll) ? rowsAll : [];
  const filtered = Array.isArray(rowsFiltered) ? rowsFiltered : [];

  const tarifaField = getF("tarifa") || "Tarifa";
  const reservaField = getReservaField();
  const trechoField = getF("trecho") || getF("trechos") || "Trecho";
  const descontoField = getF("desconto_cia") || "DescontoCia";

  const somaTarifa = (rows) =>
    rows.reduce((acc, r) => acc + toNumber(r?.[tarifaField]), 0);

  const somaDesconto = (rows) =>
    rows.reduce((acc, r) => acc + toNumber(r?.[descontoField]), 0);

  const tarifaTotal = somaTarifa(filtered);
  const savingAcordo = somaDesconto(filtered);

  // reservas (Hotel): distinct Localizador (fallback: Bilhete, depois linhas)
  const reservas = (() => {
    if (!filtered.length) return 0;
    const locField = getF("bilhete") || "Localizador"; // mapeado para Localizador
    const set = new Set();
    for (const r of filtered) {
      const v = r?.[locField];
      const s = (v === undefined || v === null) ? "" : String(v).trim();
      if (s) set.add(s);
    }
    if (set.size) return set.size;

    // fallback: conta valores não vazios (Bilhete)
    const bilField = "Bilhete";
    const c = filtered.reduce((acc, r) => {
      const v = r?.[bilField];
      return acc + (v !== undefined && v !== null && String(v).trim() !== "" ? 1 : 0);
    }, 0);

    return c || filtered.length;
  })();

  // trechos: tenta separar por "/" ou "|" (fallback: 1 por linha com trecho)
  const trechos = (() => {
    if (!filtered.length) return 0;
    const count = filtered.reduce((acc, r) => {
      const v = r?.[trechoField];
      if (v === undefined || v === null) return acc;
      const s = String(v).trim();
      if (!s) return acc;
      const parts = s.split(/[\/\|]+/).map((p) => p.trim()).filter(Boolean);
      return acc + Math.max(1, parts.length);
    }, 0);
    return count || filtered.length;
  })();

  const elTarifa = document.getElementById("kpiTarifa");
  const elReservas = document.getElementById("kpiReservas");
  const elTicket = document.getElementById("kpiTicket");
  const elTrechos = document.getElementById("kpiTrechos");
  const elSaving = document.getElementById("kpiSaving");

  if (elTarifa) elTarifa.textContent = fmtMoney(tarifaTotal);
  if (elReservas) elReservas.textContent = fmtInt(reservas);

  // Ticket Médio = Valor Total / Quantidade de Reservas
  if (elTicket) {
    const ticketMedio = reservas > 0 ? (tarifaTotal / reservas) : 0;
    elTicket.textContent = fmtMoney(ticketMedio);
  }
  if (elTrechos) elTrechos.textContent = fmtInt(trechos);
  if (elSaving) elSaving.textContent = fmtMoney(savingAcordo);
}

function renderEvolucao(filteredRows) {
  const dataField = getF("data_emissao") || "DataEmissao";
  const tarifaField = getF("tarifa") || "Tarifa";
  const reservaField = getReservaField();

  const isAll = state.scope === "Geral";

  const byMonth = groupBy(filteredRows, r => isAll ? monthOnlyKey(r?.[dataField]) : monthKey(r?.[dataField]));
  let keys;
  if (isAll) {
    // sempre 12 meses no eixo X (independente do ano)
    keys = ["01","02","03","04","05","06","07","08","09","10","11","12"];
  } else {
    keys = Array.from(byMonth.keys()).sort();
  }
  const labels = keys.map(k => isAll ? monthOnlyLabel(k) : monthLabel(k));

  const mode = state.modes.evolucao;
  const data = keys.map(k => {
    const arr = byMonth.get(k) || [];
    if (mode === "people") return countReservas(arr);
    return arr.reduce((acc, r) => acc + toNumber(r?.[tarifaField]), 0);
  });

  document.getElementById("evolucaoTitle").textContent =
    mode === "people" ? "Reservas por mês" : "Tarifa por mês";

  const chartWrap = document.getElementById("evolucaoChartWrap");
  const tableWrap = document.getElementById("evolucaoTableWrap");
  chartWrap.style.display = (mode === "table") ? "none" : "block";
  tableWrap.style.display = (mode === "table") ? "block" : "none";

  if (mode !== "table") {
    if (charts.evolucao) charts.evolucao.destroy();
    const formatter = (v) => mode === "people" ? fmtInt(v) : fmtMoney(v);
    charts.evolucao = makeBarChart(document.getElementById("chartEvolucao"), labels, data, false, formatter, state.scope === "Geral");
  } else {
    const tbody = document.querySelector("#tableEvolucao tbody");
    tbody.innerHTML = "";
    for (const k of keys) {
      const arr = byMonth.get(k) || [];
      const tarifa = arr.reduce((acc, r) => acc + toNumber(r?.[tarifaField]), 0);
      const bil = countReservas(arr);
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${(state.scope==="Geral" ? monthOnlyLabel(k) : monthLabel(k))}</td><td>${fmtMoney(tarifa)}</td><td>${fmtInt(bil)}</td>`;
      tbody.appendChild(tr);
    }
  }
}

function renderDestinos(filteredRows) {
  // Hotel: destinos split Nacional x Internacional (Top 20 cada)
  const destinoField = getF("destino") || "Destino";
  const tarifaField = getF("tarifa") || "Tarifa";

  // "bilhete" mapeado para Localizador (distinct) no Hotel
  const reservaField = getF("bilhete") || "Localizador";

  const { nac, intl } = splitByRota(filteredRows || []);

  const renderPanel = (rowsPanel, tableId, titleId, titleText) => {
    const title = document.getElementById(titleId);
    if (title) title.textContent = titleText;

    const byDim = groupBy(rowsPanel || [], r => String(r?.[destinoField] ?? "ND").trim() || "ND");
    const items = Array.from(byDim.entries()).map(([k, arr]) => {
      const tarifa = arr.reduce((acc, r) => acc + toNumber(r?.[tarifaField]), 0);
      const reservas = distinctCount(arr, reservaField);
      const ticket = reservas > 0 ? tarifa / reservas : 0;
      return { key: k, tarifa, reservas, ticket };
    });

    const totalTarifa = items.reduce((acc, i) => acc + i.tarifa, 0) || 0;

    for (const it of items) {
      it.share = totalTarifa > 0 ? (it.tarifa / totalTarifa) : 0;
    }

    items.sort((a, b) => b.tarifa - a.tarifa);
    const cacheKey = tableId === "tableDestinosNac" ? "destinosNac" : (tableId === "tableDestinosInt" ? "destinosInt" : null);
    if (cacheKey) __exportCache[cacheKey] = items.slice();
    const top = items.slice(0, 20);

    const tbody = document.querySelector(`#${tableId} tbody`);
    const tfoot = document.querySelector(`#${tableId} tfoot`);
    if (tbody) tbody.innerHTML = "";
    if (tfoot) tfoot.innerHTML = "";

    const topTotal = top.reduce((acc, i) => acc + i.tarifa, 0);
    const topRes = top.reduce((acc, i) => acc + i.reservas, 0);
    const topTicket = topRes > 0 ? topTotal / topRes : 0;

    if (tbody) {
      if (!top.length) {
        const tr = document.createElement("tr");
        tr.innerHTML = `<td colspan="6" class="muted">Sem dados</td>`;
        tbody.appendChild(tr);
      } else {
        for (const i of top) {
          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td>${escapeHtml(i.key)}</td>
            <td>${fmtMoney(i.tarifa)}</td>
            <td>${fmtMoney(i.ticket)}</td>
            <td>${fmtInt(i.reservas)}</td>
            <td>${fmtPct(i.share)}</td>
            <td>${repBarHTML(i.share)}</td>
          `;
          tbody.appendChild(tr);
        }
      }
    }

    if (tfoot) {
      const trf = document.createElement("tr");
      trf.innerHTML = `
        <td><b>TOTAL →</b></td>
        <td><b>${fmtMoney(topTotal)}</b></td>
        <td><b>${fmtMoney(topTicket)}</b></td>
        <td><b>${fmtInt(topRes)}</b></td>
        <td><b>${fmtPct(top.reduce((a,i)=>a+i.share,0))}</b></td>
        <td></td>
      `;
      tfoot.appendChild(trf);
    }
  };

  renderPanel(nac, "tableDestinosNac", "destinosTitleNac", "Top 20 Destinos Nacionais (Valor)");
  renderPanel(intl, "tableDestinosInt", "destinosTitleInt", "Top 20 Destinos Internacionais (Valor)");
}

function renderTrechos(allRows) {
  const trechoField = getF("trecho");
  const origemField = getF("origem");
  const destinoField = getF("destino");

  const tarifaField = getF("tarifa") || "Tarifa";
  const reservaField = getReservaField();

  const { nac, intl } = splitByRota(allRows);

  const computeTrecho = (r) => {
    const o = String(r?.[origemField] ?? "").trim();
    const d = String(r?.[destinoField] ?? "").trim();
    if (o && d) return `${o}/${d}`;
    if (d) return d;
    if (o) return o;
    return "ND";
  };

  const getKey = (r) => {
    let k = (trechoField === "__compute_origem_destino__")
      ? computeTrecho(r)
      : (String(r?.[trechoField] ?? "ND").trim() || "ND");

    // ✅ normaliza: se vier com "-" troca por "/" e consolida
    k = k.replace(/\s*-\s*/g, "/").replace(/-/g, "/");
    k = k.replace(/\s*\/\s*/g, "/").replace(/\s{2,}/g, " ").trim();
    return k || "ND";
  };

  const buildItems = (arr) => {
    const by = groupBy(arr, getKey);
    const items = Array.from(by.entries()).map(([k, a]) => {
      const valor = a.reduce((acc, r) => acc + toNumber(r?.[tarifaField]), 0);
      const reservas = distinctCount(a, reservaField);
      const media = reservas > 0 ? valor / reservas : 0;
      return { label: k, valor, reservas: reservas, media };
    });
    items.sort((a, b) => b.valor - a.valor);
    return items;
  };

  const itemsN = buildItems(nac);
  const itemsI = buildItems(intl);

  renderRankTable({ tableId: "tableTrechosNac", items: itemsN, limit: 20, labelTotal: "TOTAL →" });
  renderRankTable({ tableId: "tableTrechosInt", items: itemsI, limit: 20, labelTotal: "TOTAL →" });
}

function renderAntecedenciaSplit(allRows) {
  const antField = getF("antecedencia") || "Antecedencia";
  const tarifaField = getF("tarifa") || "Tarifa";
  const reservaField = getReservaField();

  const { nac, intl } = splitByRota(allRows);

  const buildRowsFaixa = (arr) => {
    const byFaixa = groupBy(arr, r => antecedenciaFaixa(r?.[antField]));
    const rowsFaixa = ANT_BINS.map(b => {
      const a = byFaixa.get(b.label) || [];
      const volume = a.reduce((acc, r) => acc + toNumber(r?.[tarifaField]), 0);
      const reservas = distinctCount(a, reservaField);
      const media = reservas > 0 ? volume / reservas : 0;
      return { faixa: b.label, volume, reservas, media };
    });
    const totalVol = rowsFaixa.reduce((acc, x) => acc + x.volume, 0);
    rowsFaixa.forEach(x => x.share = totalVol > 0 ? x.volume / totalVol : 0);
    return { rowsFaixa, totalVol };
  };

  const renderSide = (sideKey, arr, chartKey, chartCanvasId, tableId) => {
    const { rowsFaixa } = buildRowsFaixa(arr);

    // chart (horizontal)
    const labels = rowsFaixa.map(x => x.faixa);
    const data = rowsFaixa.map(x => x.volume);

    if (charts[chartKey]) charts[chartKey].destroy();
    charts[chartKey] = makeBarChart(
      document.getElementById(chartCanvasId),
      labels,
      data,
      true,
      (v) => fmtMoney(v)
    );

    // table
    const tbody = document.querySelector(`#${tableId} tbody`);
    tbody.innerHTML = "";

    const maxMedia = Math.max(...rowsFaixa.map(x => x.media));
    const minMedia = Math.min(...rowsFaixa.filter(x => x.media > 0).map(x => x.media), Infinity);

    for (const x of rowsFaixa) {
      const tr = document.createElement("tr");
      const isMax = x.media === maxMedia && maxMedia > 0;
      const isMin = x.media === minMedia && minMedia < Infinity;

      const mediaCell = isMax
        ? `<span class="cell-warn">${fmtMoney(x.media)}</span>`
        : (isMin ? `<span class="cell-good">${fmtMoney(x.media)}</span>` : fmtMoney(x.media));

      tr.innerHTML = `
        <td>${x.faixa}</td>
        <td>${fmtMoney(x.volume)}</td>
        <td>${fmtPct(x.share)}</td>
        <td>${mediaCell}</td>
      `;
      tbody.appendChild(tr);
    }
  };

  renderSide("nac", nac, "antNac", "chartAntecedenciaNac", "tableAntecedenciaNac");
  renderSide("int", intl, "antInt", "chartAntecedenciaInt", "tableAntecedenciaInt");
}


// =========================
// ✅ Permanência (QTDDiarias) - Nacional x Internacional
// =========================


/* =========================
   ===== Produtos (Miscelânio) | Pizza + tabela =======
   ========================= */
function renderProdutosMiscelanioPie(rows){
  const canvas = document.getElementById("chartMiscelanio");
  const tbody = document.getElementById("tableMiscelanioBody");
  const totalTarifaEl = document.getElementById("tableMiscelanioTotalTarifa");
  const totalResEl = document.getElementById("tableMiscelanioTotalReservas");
  const hintEl = document.getElementById("produtosHint");

  if(!canvas || !tbody) return;

  // sem dados
  if(!Array.isArray(rows) || rows.length === 0){
    tbody.innerHTML = `<tr><td colspan="5" class="muted">Sem dados</td></tr>`;
    if(totalTarifaEl) totalTarifaEl.textContent = "—";
    if(totalResEl) totalResEl.textContent = "—";
    if(hintEl) hintEl.textContent = "Top 10 + Outros";
    try{ charts.miscelPie && charts.miscelPie.destroy(); }catch(_){}
    charts.miscelPie = null;
    return;
  }

  const sample = rows[0] || {};
  const produtoField =
    ("NomeTipoMiscelanio" in sample) ? "NomeTipoMiscelanio" :
    ("NomeSubTipoMiscelanio" in sample) ? "NomeSubTipoMiscelanio" :
    ("TipoMiscelanio" in sample) ? "TipoMiscelanio" :
    ("Produto" in sample) ? "Produto" : null;

  const tarifaField =
    ("Tarifa" in sample) ? "Tarifa" :
    ("ValorCliente" in sample) ? "ValorCliente" :
    ("ValorFaturadoCliente" in sample) ? "ValorFaturadoCliente" : null;

  const localizadorField = ("Localizador" in sample) ? "Localizador" : null;
  const bilheteField = ("Bilhete" in sample) ? "Bilhete" : null;

  const cleanLabel = (v) => {
  const s = String(v ?? "").trim();

  // ✅ regra: vazio / null / "Sem classificação" vira "Outros"
  if (!s || s.toLowerCase() === "sem classificação") return "Outros";

  return s;
};

  // agrupa
  const agg = new Map(); // label -> {tarifa, locSet, locEmpty, bilSet, bilEmpty, rows}
  let totalTarifa = 0;

  for(const r of rows){
    const label = cleanLabel(produtoField ? r[produtoField] : "");
    const tarifa = toNumber(tarifaField ? r[tarifaField] : 0);
    totalTarifa += tarifa;

    let o = agg.get(label);
    if(!o){
      o = { tarifa: 0, locSet: new Set(), locEmpty: 0, bilSet: new Set(), bilEmpty: 0, rows: 0 };
      agg.set(label, o);
    }
    o.tarifa += tarifa;
    o.rows += 1;

    if(localizadorField){
      const loc = String(r[localizadorField] ?? "").trim();
      if(loc) o.locSet.add(loc);
      else o.locEmpty += 1;
    }
    if(bilheteField){
      const bil = String(r[bilheteField] ?? "").trim();
      if(bil) o.bilSet.add(bil);
      else o.bilEmpty += 1;
    }
  }

  const computeReservas = (o) => {
    if(o.locSet.size > 0) return o.locSet.size + o.locEmpty;
    if(o.bilSet.size > 0) return o.bilSet.size + o.bilEmpty;
    return o.rows;
  };

  let items = Array.from(agg.entries()).map(([label, o]) => ({
    label,
    tarifa: o.tarifa,
    reservas: computeReservas(o),
  }));

  items.sort((a,b)=> (b.tarifa - a.tarifa));

  const TOP_N = 10;
  const top = items.slice(0, TOP_N);
  const rest = items.slice(TOP_N);

  let finalItems = top.slice();
  if(rest.length){
    const restTarifa = rest.reduce((s,i)=>s+i.tarifa,0);
    const restReservas = rest.reduce((s,i)=>s+i.reservas,0);
    finalItems.push({ label: "Outros", tarifa: restTarifa, reservas: restReservas });
  }

  // tabela
  const maxShare = Math.max(...finalItems.map(i => (totalTarifa > 0 ? i.tarifa/totalTarifa : 0)), 0);

  tbody.innerHTML = finalItems.map((i, idx) => {
    const share = totalTarifa > 0 ? (i.tarifa/totalTarifa) : 0;
    const barPct = maxShare > 0 ? (share/maxShare)*100 : 0;
    return `
      <tr>
        <td class="truncate">${escapeHTML(i.label)}</td>
        <td class="num mono">${fmtMoney(i.tarifa)}</td>
        <td class="num mono">${fmtInt(i.reservas)}</td>
        <td class="num mono">${fmtPct(share)}</td>
        <td>${repBarHTML(barPct)}</td>
      </tr>
    `;
  }).join("");

  if(totalTarifaEl) totalTarifaEl.textContent = fmtMoney(totalTarifa);
  const totalReservas = countReservas(rows);
  if(totalResEl) totalResEl.textContent = fmtInt(totalReservas);
  if(hintEl) hintEl.textContent = `Top ${Math.min(TOP_N, items.length)}${rest.length ? " + Outros" : ""}`;

  // gráfico (shares)
  const labels = finalItems.map(i => i.label);
  const values = finalItems.map(i => totalTarifa > 0 ? (i.tarifa/totalTarifa) : 0);

  try{ charts.miscelPie && charts.miscelPie.destroy(); }catch(_){}
  charts.miscelPie = makeDoughnut(canvas, labels, values, (v) => fmtPct(v));
}

function renderCiasAereas(allRows) {
  const fornecedorField = getF("fornecedor") || "ApelidoFornecedor";
  const tarifaField = getF("tarifa") || "Tarifa";
  const reservaField = getReservaField();

  const { nac, intl } = splitByRota(allRows);

  const buildItems = (arr) => {
    const by = groupBy(arr, r => String(r?.[fornecedorField] ?? "ND").trim() || "ND");
    const items = Array.from(by.entries()).map(([k, a]) => {
      const valor = a.reduce((acc, r) => acc + toNumber(r?.[tarifaField]), 0);
      const reservas = distinctCount(a, reservaField);
      const media = reservas > 0 ? valor / reservas : 0;
      return { label: k, valor, reservas: reservas, media };
    });
    items.sort((a, b) => b.valor - a.valor);
    return items;
  };

  const renderSide = (items, tableId, chartId, chartKey) => {
    const { top, topTotal } = renderRankTable({ tableId, items, limit: 10, labelTotal: "TOTAL →" });

    // doughnut do share dentro do Top 10
    const labels = top.map(i => i.label);
    const values = top.map(i => topTotal > 0 ? i.valor / topTotal : 0);

    if (charts[chartKey]) charts[chartKey].destroy();
    charts[chartKey] = makeDoughnut(document.getElementById(chartId), labels, values, (v) => fmtPct(v));
  };

  renderSide(buildItems(nac), "tableCiasNac", "chartCiasNac", "ciasNac");
  renderSide(buildItems(intl), "tableCiasInt", "chartCiasInt", "ciasInt");
}

function renderCentroDeCusto(allRows) {
  const centroField = getF("centro") || "CentroDeCusto";
  const tarifaField = getF("tarifa") || "Tarifa";
  const reservaField = getReservaField();
  const tipoRota = getF("tipo_rota") || "TipoRota";

  const by = groupBy(allRows, r => String(r?.[centroField] ?? "ND").trim() || "ND");
  const items = Array.from(by.entries()).map(([k, arr]) => {
    const total = arr.reduce((acc, r) => acc + toNumber(r?.[tarifaField]), 0);
    const totalBil = distinctCount(arr, reservaField);

    const nacArr = arr.filter(r => String(r?.[tipoRota] ?? "").toLowerCase() === "nacional");
    const intArr = arr.filter(r => String(r?.[tipoRota] ?? "").toLowerCase() === "internacional");

    const nacTotal = nacArr.reduce((acc, r) => acc + toNumber(r?.[tarifaField]), 0);
    const intTotal = intArr.reduce((acc, r) => acc + toNumber(r?.[tarifaField]), 0);

    const nacBil = distinctCount(nacArr, reservaField);
    const intBil = distinctCount(intArr, reservaField);

    return {
      centro: k,
      total,
      share: 0,
      nacTotal,
      nacPct: total > 0 ? nacTotal / total : 0,
      nacMedia: nacBil > 0 ? nacTotal / nacBil : 0,
      intTotal,
      intPct: total > 0 ? intTotal / total : 0,
      intMedia: intBil > 0 ? intTotal / intBil : 0,
    };
  });

  items.sort((a, b) => b.total - a.total);

  const grand = items.reduce((acc, i) => acc + i.total, 0);
  items.forEach(i => i.share = grand > 0 ? i.total / grand : 0);

  __exportCache.centroCusto = items.slice();

  const shown = items;
  const shownTotal = shown.reduce((acc, i) => acc + i.total, 0);
  const maxShare = shown.reduce((acc, i) => Math.max(acc, i.share), 0);

  const tbody = document.querySelector("#tableCentroFull tbody");
  const tfoot = document.querySelector("#tableCentroFull tfoot");
  tbody.innerHTML = "";
  tfoot.innerHTML = "";

  for (const i of shown) {
    const rep = maxShare > 0 ? i.share / maxShare : 0;
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(i.centro)}</td>
      <td>${fmtMoney(i.total)}</td>
      <td>${fmtPct(i.share)}</td>
      <td>${repBarHTML(rep)}</td>

      <td class="colNac">${fmtMoney(i.nacTotal)}</td>
      <td class="colNac">${fmtPct(i.nacPct)}</td>
      <td class="colNac">${fmtMoney(i.nacMedia)}</td>

      <td class="colInt">${fmtMoney(i.intTotal)}</td>
      <td class="colInt">${fmtPct(i.intPct)}</td>
      <td class="colInt">${fmtMoney(i.intMedia)}</td>
    `;
    tbody.appendChild(tr);
  }

  const tf = document.createElement("tr");
  tf.innerHTML = `
    <td>TOTAL →</td>
    <td>${fmtMoney(shownTotal)}</td>
    <td>${fmtPct(1)}</td>
    <td></td>

    <td class="colNac">${fmtMoney(shown.reduce((a,i)=>a+i.nacTotal,0))}</td>
    <td class="colNac"></td>
    <td class="colNac"></td>

    <td class="colInt">${fmtMoney(shown.reduce((a,i)=>a+i.intTotal,0))}</td>
    <td class="colInt"></td>
    <td class="colInt"></td>
  `;
  tfoot.appendChild(tf);
}

function renderTopClientesPassageiros(allRows) {
  const tarifaField = getF("tarifa") || "Tarifa";
  const reservaField = getReservaField();
  const clienteField = getF("cliente") || (state.columns.includes("NomeCliente") ? "NomeCliente" : null);
  const paxField = getF("passageiro") || "Passageiro";

  const build = (dimField) => {
    const by = groupBy(allRows, r => String(r?.[dimField] ?? "ND").trim() || "ND");
    const items = Array.from(by.entries()).map(([k, arr]) => {
      const valor = arr.reduce((acc, r) => acc + toNumber(r?.[tarifaField]), 0);
      const bil = countReservas(arr);
      const media = bil > 0 ? valor / bil : 0;
      return { label: k, valor, bil, media };
    });
    items.sort((a, b) => b.valor - a.valor);

    const totalAll = items.reduce((acc, i) => acc + i.valor, 0);
    const maxShareAll = Math.max(...items.map(i => (totalAll > 0 ? i.valor / totalAll : 0)), 0);
    const all = items.map(i => {
      const share = totalAll > 0 ? i.valor / totalAll : 0;
      const rep = maxShareAll > 0 ? share / maxShareAll : 0;
      return { ...i, share, rep };
    });

    const top = all.slice(0, 20);
    const totalTop = top.reduce((acc, i) => acc + i.valor, 0);
    const maxShareTop = Math.max(...top.map(i => (totalTop > 0 ? i.valor / totalTop : 0)), 0);
    const topWithShare = top.map(i => {
      const share = totalTop > 0 ? i.valor / totalTop : 0;
      const rep = maxShareTop > 0 ? share / maxShareTop : 0;
      return { ...i, share, rep };
    });

    return { all, top: topWithShare, totalTop, totalAll };
  };

  const renderTable = (tableId, data) => {
    const tbody = document.querySelector(`#${tableId} tbody`);
    const tfoot = document.querySelector(`#${tableId} tfoot`);
    tbody.innerHTML = "";
    tfoot.innerHTML = "";

    for (const i of data.top) {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${escapeHtml(i.label)}</td>
        <td>${fmtMoney(i.valor)}</td>
        <td>${fmtMoney(i.media)}</td>
        <td>${fmtInt(i.bil)}</td>
        <td>${fmtPct(i.share)}</td>
        <td>${repBarHTML(i.rep)}</td>
      `;
      tbody.appendChild(tr);
    }

    const tf = document.createElement("tr");
    tf.innerHTML = `
      <td>TOTAL →</td>
      <td>${fmtMoney(data.totalTop)}</td>
      <td></td>
      <td></td>
      <td>${fmtPct(1)}</td>
      <td></td>
    `;
    tfoot.appendChild(tf);
  };

  if (!clienteField || clienteField === "__IGNORE__") {
    __exportCache.topClientes = [];
    const table = document.getElementById("tableTopClientes");
    if (table) {
      table.querySelector("tbody").innerHTML = "<tr><td colspan='6'>Sem Cliente</td></tr>";
      const tfoot = table.querySelector("tfoot");
      if (tfoot) tfoot.innerHTML = "";
    }
  } else {
    const dataClientes = build(clienteField);
    renderTable("tableTopClientes", dataClientes);
    __exportCache.topClientes = dataClientes.all;
  }
  const dataPax = build(paxField);
  renderTable("tablePassageiro", { top: dataPax.all, totalTop: dataPax.totalAll });
  __exportCache.passageiros = dataPax.all;
}

function renderAll(dataRows) {
  if (Array.isArray(dataRows)) {
    rows = dataRows;
  }

  // ✅ não quebra se algum elemento não existir no DOM (ex.: Trechos removido no Hotel)
  [
    "scopeLabel",
    "evolucaoScope",
    "destinosScope",
    "antecedenciaScope",
    "produtosScope",
    "diariasScope",
    "ciasScope",
    "centroScope",
    "reqPassScope"
  ].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = state.scope;
  });

applyScopeToPanels();

  const all = rows;
  const filtered = rows;

  renderKPIs(filtered, all);
  renderEvolucao(filtered);
  renderDestinos(filtered);

  renderAntecedenciaSplit(all);

  // ✅ Produtos (Miscelânio)
  renderProdutosMiscelanioPie(all);

  renderCiasAereas(all);
  renderCentroDeCusto(all);
  renderTopClientesPassageiros(all);
}

// =========================
// ✅ Carregar + mapear campos
// =========================
async function ensureMappings() {
  state.fieldMap = loadFieldMap();

  // Campos básicos
  await resolveField("tarifa", ["Tarifa"]);
    await resolveField("desconto_cia", ["DescontoCia", "Desconto CIA", "Desconto_Cia", "Desconto"], { required: false });
  await resolveField("bilhete", ["Localizador","Bilhete"]);
  await resolveField("data_emissao", ["DataEmissao"]);
  await resolveField("tipo_rota", ["TipoRota"], { required: false });

  // Visuais
  await resolveField("destino", ["Destino"], { required: false });
  await resolveField("origem", ["Origem"], { required: false });

  await resolveField("antecedencia", ["Antecedencia", "Antecedência"], { required: false });
  await resolveField("qtdd_diarias", ["QTDDiarias","QtdDiarias","QTDdiarias","QtddDiarias"], { required: false });
  await resolveField("fornecedor", ["ApelidoFornecedor", "Fornecedor"], { required: false });
  await resolveField("centro", ["CentroDeCusto", "Centro de Custo"], { required: false });
  await resolveField("requisicao", ["Requisicao", "Requisição"], { required: false });
  await resolveField("passageiro", ["Passageiro", "Viajante"], { required: false });
  await resolveField("cliente", ["NomeCliente", "Cliente"], { required: false });

  // Trecho: se não existir, permite computar Origem/Destino
  await resolveField(
    "trecho",
    ["Trecho", "Trechos"],
    {
      required: false,
      extraOptions: [{ value: "__compute_origem_destino__", label: "(gerar) Origem/Destino" }]
    }
  );
}

// =========================
// ✅ Filtros (frontend) + botão "Filtrar"
// =========================
let __pendingApplyFilters = false;
const __MONTH_LABELS = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];

function __getFilterEls(){
  return {
    dtIni: document.getElementById("dtIni"),
    dtFim: document.getElementById("dtFim"),
    year: document.getElementById("yearSelect"),
    month: document.getElementById("monthSelect"),
    checkIn: document.getElementById("checkIn"),
    checkOut: document.getElementById("checkOut"),
    destino: document.getElementById("destinoContains"),
    produtoMiscelanio: document.getElementById("produtoMiscelanioSelect"),
    centro: document.getElementById("centroCustoSelect"),
    grupoCliente: document.getElementById("grupoClienteFilter"),
    btn: document.getElementById("applyFiltersBtn"),
  };
}

function __parseDateYMD(s) {
if(!s) return null;
  const t = String(s).trim().slice(0,10);

  // YYYY-MM-DD
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if(m) return new Date(Number(m[1]), Number(m[2])-1, Number(m[3]));

  // DD/MM/YYYY
  m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t);
  if(m) return new Date(Number(m[3]), Number(m[2])-1, Number(m[1]));

  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? null : d;
}


function __dateFromEmissao(row){
  const f = getF("data_emissao") || "DataEmissao";
  return __parseDateYMD(row?.[f]);
}

function __yearFromEmissao(row){
  const d = __dateFromEmissao(row);
  return d ? d.getFullYear() : null;
}

function __monthIndexFromEmissao(row){
  const d = __dateFromEmissao(row);
  return d ? d.getMonth() : null;
}

function __normTrecho(v){
  return String(v ?? "")
    .toUpperCase()
    .replaceAll("-", "/")
    .replaceAll("\\", "/")
    .replace(/\s+/g, "")
    .trim();
}

function __getTrechoValue(row){
  const tf = getF("trecho") || "Trecho";
  if(tf === "__compute_origem_destino__"){
    const of = getF("origem") || "Origem";
    const df = getF("destino") || "Destino";
    const o = String(row?.[of] ?? "").trim();
    const d = String(row?.[df] ?? "").trim();
    return o && d ? `${o}/${d}` : (row?.Trecho || row?.Trechos || "");
  }
  return row?.[tf] ?? row?.Trecho ?? row?.Trechos ?? "";
}

function __applyClientFilters(inRows){
  const els = __getFilterEls();
  const yearVal = els.year?.value || "all";
  const monthVal = els.month?.value || "all";
  const destinoQ = (els.destino?.value || "").trim().toUpperCase();
  const centroVal = els.centro?.value || "all";
  const grupoClienteVal = els.grupoCliente?.value || "all";
  const cin = __parseDateYMD(els.checkIn?.value);
  const cout = __parseDateYMD(els.checkOut?.value);

  const destinoField = getF("destino") || "Destino";
  const centroField = getF("centro") || "CentroDeCusto";
  const produtoVal = els.produtoMiscelanio?.value || "all";
  const produtoField = getF("NomeTipoMiscelanio") || "NomeTipoMiscelanio";
  const clienteField = getF("cliente") || "NomeCliente";

  return (inRows || []).filter(row => {
    // Ano/Mês (DataEmissao)
    const y = __yearFromEmissao(row);
    if (yearVal !== "all" && y !== Number(yearVal)) return false;
    const mi = __monthIndexFromEmissao(row);
    if (monthVal !== "all" && mi !== Number(monthVal)) return false;

    // Utilização (DataIn/DataOut)
    if (cin) {
      const din = __parseDateYMD(row?.DataIn);
      if (!din || din < cin) return false;
    }
    if (cout) {
      const dout = __parseDateYMD(row?.DataOut);
      if (!dout || dout > cout) return false;
    }

    // Destino contém
    if (destinoQ) {
      const dest = String(row?.[destinoField] ?? "").toUpperCase();
      if (!dest.includes(destinoQ)) return false;
    }

    // Centro de custo
    if (centroVal !== "all") {
      const cc = String(row?.[centroField] ?? "").trim();
      if (cc !== centroVal) return false;
    }

    // Produto (NomeTipoMiscelanio)
    if (produtoVal !== "all") {
      const pv = String(row?.[produtoField] ?? "").trim();
      if (String(produtoVal) === "__EMPTY__") {
        if (pv !== "") return false;
      } else {
        if (pv !== String(produtoVal)) return false;
      }
    }

    // Cliente (Grupo)
    if (isGroupSession() && grupoClienteVal !== "all") {
      const c = String(row?.[clienteField] ?? "").trim();
      if (c !== grupoClienteVal) return false;
    }

    return true;
  });
}

function __populateYearMonthCentro(inRows){
  const els = __getFilterEls();
  const years = new Set();
  const centros = new Set();
  (inRows || []).forEach(row => {
    const y = __yearFromEmissao(row);
    if (y) years.add(y);
    const cc = String(row?.[getF("centro") || "CentroDeCusto"] ?? "").trim();
    if (cc) centros.add(cc);
  });

  populateGroupClienteSelect(inRows);

  if (els.year) {
    const cur = els.year.value || "all";
    const ys = Array.from(years).sort((a,b)=>a-b);
    els.year.innerHTML = '<option value="all">Geral</option>' + ys.map(y=>`<option value="${y}">${y}</option>`).join("");
    els.year.value = (cur !== "all" && ys.includes(Number(cur))) ? cur : "all";
  }

  if (els.month) {
    const curm = els.month.value || "all";
    els.month.innerHTML = '<option value="all">Geral</option>' + __MONTH_LABELS.map((m,i)=>`<option value="${i}">${m}</option>`).join("");
    els.month.value = (curm === "all" ? "all" : curm);
  }

  if (els.centro) {
    const curc = els.centro.value || "all";
    const cs = Array.from(centros).sort((a,b)=>a.localeCompare(b));
    els.centro.innerHTML = '<option value="all">Geral</option>' + cs.map(c=>`<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    els.centro.value = (curc !== "all" && cs.includes(curc)) ? curc : "all";
  }
// Produtos (NomeTipoMiscelanio) — somente para 'Diversos'
if (els.produtoMiscelanio) {
  const produtoField = getF("NomeTipoMiscelanio") || "NomeTipoMiscelanio";
  const setProd = new Set();
  let hasEmpty = false;

  for (const r of inRows) {
    const raw = String(r?.[produtoField] ?? "").trim();
    if (raw) setProd.add(raw);
    else hasEmpty = true;
  }

  const prev = els.produtoMiscelanio.value || "all";
  const opts = ['<option value="all">Geral</option>'];

  if (hasEmpty) opts.push('<option value="__EMPTY__">Não informado</option>');

  [...setProd].sort((a, b) => a.localeCompare(b, "pt-BR", { sensitivity: "base" }))
    .forEach((p) => opts.push(`<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`));

  els.produtoMiscelanio.innerHTML = opts.join("");
  if ([...els.produtoMiscelanio.options].some(o => o.value === prev)) {
    els.produtoMiscelanio.value = prev;
  } else {
    els.produtoMiscelanio.value = "all";
  }
}

}

function __bindFilterButton(){
  const els = __getFilterEls();
  if (!els.btn) return;
  if (els.btn.__bound) return;
  els.btn.__bound = true;
  els.btn.addEventListener("click", () => {
    __pendingApplyFilters = true;
    loadAndRender();
  });

  if (els.grupoCliente && !els.grupoCliente.__bound) {
    els.grupoCliente.__bound = true;
    els.grupoCliente.addEventListener("change", () => {
      __pendingApplyFilters = true;
      loadAndRender();
    });
  }
}

async function loadAndRender() {
  const clienteLabel = document.getElementById("clienteLabel") || { textContent: "" };
  const cliente = getDisplayLabel();

  try {
    clienteLabel.textContent = `${cliente} • carregando…`;
    const data = await fetchHotelCliente();
    __rawRows = data.rows || [];
    rows = __rawRows;
    state.columns = data.columns || Object.keys(rows[0] || {});
    await ensureMappings();
    populateGroupClienteSelect(__rawRows);

    // popular selects (Ano/Mês/Centro) com base nos dados carregados
    __populateYearMonthCentro(__rawRows);
    __bindFilterButton();

    if (__pendingApplyFilters) {
      __filteredRows = __applyClientFilters(__rawRows);
      rows = __filteredRows;
      __pendingApplyFilters = false;
    } else {
      __filteredRows = __rawRows;
      rows = __rawRows;
    }

    const suffix = (rows.length !== __rawRows.length) ? ` (filtrado: ${fmtInt(rows.length)}/${fmtInt(__rawRows.length)})` : "";
    clienteLabel.textContent = `${cliente} • ${fmtInt(__rawRows.length)} linhas` + suffix + (__rawRows.length ? "" : " (ajuste o período/filtros)");
    renderAll(rows);
  } catch (err) {
    console.error(err);
    clienteLabel.textContent = `${cliente} • erro: ${err.message}`;
    rows = [];
    state.columns = [];
    __rawRows = [];
    __filteredRows = [];
    renderAll([]);
  }
}

// =========================
// ✅ UI Events
// =========================
function setMode(vizKey, mode) {
  state.modes[vizKey] = mode;
  const stack = document.querySelector(`.btnStack[data-toggle="${vizKey}"]`);
  if (stack) {
    stack.querySelectorAll(".iconBtn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.mode === mode);
    });
  }
  renderAll();
}

function setScope(scope) {
  state.scope = scope;
  document.querySelectorAll("#scopeTabs button").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.scope === scope);
  });
  loadAndRender(); // recarrega do backend com tipo_rota
}

document.getElementById("scopeTabs").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-scope]");
  if (!btn) return;
  setScope(btn.dataset.scope);
});

document.querySelectorAll(".btnStack").forEach(stack => {
  stack.addEventListener("click", (e) => {
    const btn = e.target.closest(".iconBtn[data-mode]");
    if (!btn) return;
    const vizKey = stack.getAttribute("data-toggle");
    setMode(vizKey, btn.dataset.mode);
  });
});

// =========================
// ✅ Exportação Excel (SheetJS)
// - Exporta: filtros + KPIs + tabelas/rankings (por aba)
// - Mantém o dashboard renderizado mesmo sem dados
// =========================
function _safeSheetName(name) {
  const cleaned = String(name || "Aba")
    .replace(/[\\\/?*\[\]:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return (cleaned || "Aba").slice(0, 31);
}

function _appendSheet(wb, sheet, desiredName) {
  const base = _safeSheetName(desiredName);
  let name = base;
  let i = 2;
  while (wb.SheetNames.includes(name)) {
    const suffix = ` (${i})`;
    name = (base.slice(0, 31 - suffix.length) + suffix);
    i++;
  }
  XLSX.utils.book_append_sheet(wb, sheet, name);
}

function _tableToJson(tableId) {
  const table = document.getElementById(tableId);
  if (!table) return [];

  const headers = Array.from(table.querySelectorAll("thead th")).map(th => (th.innerText || "").trim());
  if (!headers.length) return [];

  const extractRows = (rowEls) => {
    return Array.from(rowEls).map(tr => {
      const cells = Array.from(tr.querySelectorAll("td"));
      const obj = {};
      headers.forEach((h, idx) => {
        const txt = (cells[idx]?.innerText ?? "").replace(/\s+/g, " ").trim();
        obj[h || `Col${idx + 1}`] = txt;
      });
      return obj;
    });
  };

  const bodyRows = extractRows(table.querySelectorAll("tbody tr"));
  const footRows = extractRows(table.querySelectorAll("tfoot tr"));
  return bodyRows.concat(footRows);
}

function _rankItemsToJson(items, labelHeader) {
  if (!Array.isArray(items) || !items.length) return [];
  const maxShare = Math.max(...items.map(i => i.share || 0), 0);
  return items.map(i => {
    const share = i.share || 0;
    const rep = (typeof i.rep === "number") ? i.rep : (maxShare > 0 ? share / maxShare : 0);
    return {
      [labelHeader]: i.label,
      "Valor": fmtMoney(i.valor),
      "Tarifa M??dia": fmtMoney(i.media),
      "Bilhetes": fmtInt(i.bil),
      "Share %": fmtPct(share),
      "Rep.": fmtPct(rep)
    };
  });
}


function _destinosToJson(items) {
  if (!Array.isArray(items) || !items.length) return [];
  const maxShare = Math.max(...items.map(i => i.share || 0), 0);
  return items.map(i => {
    const share = i.share || 0;
    const rep = (typeof i.rep === "number") ? i.rep : (maxShare > 0 ? share / maxShare : 0);
    return {
      "Destino": i.key,
      "Valor": fmtMoney(i.tarifa),
      "Tarifa Media": fmtMoney(i.ticket),
      "Reservas": fmtInt(i.reservas),
      "Share %": fmtPct(share),
      "Rep.": fmtPct(rep)
    };
  });
}


function _trechosToJson(items) {
  if (!Array.isArray(items) || !items.length) return [];
  const maxShare = Math.max(...items.map(i => i.share || 0), 0);
  return items.map(i => {
    const share = i.share || 0;
    const rep = (typeof i.rep === "number") ? i.rep : (maxShare > 0 ? share / maxShare : 0);
    return {
      "Trecho": i.label,
      "Valor": fmtMoney(i.valor),
      "Tarifa Media": fmtMoney(i.media),
      "Reservas": fmtInt(i.reservas ?? i.bil ?? 0),
      "Share %": fmtPct(share),
      "Rep.": fmtPct(rep)
    };
  });
}

function _centroCustoToJson(items) {
  if (!Array.isArray(items) || !items.length) return [];
  const maxShare = Math.max(...items.map(i => i.share || 0), 0);
  return items.map(i => {
    const share = i.share || 0;
    const rep = (typeof i.rep === "number") ? i.rep : (maxShare > 0 ? share / maxShare : 0);
    return {
      "Centro de Custo": i.centro,
      "Total": fmtMoney(i.total),
      "Share %": fmtPct(share),
      "Rep.": fmtPct(rep),
      "Total (Nacional)": fmtMoney(i.nacTotal),
      "% Total (Nacional)": fmtPct(i.nacPct),
      "Tarifa M??dia (Nacional)": fmtMoney(i.nacMedia),
      "Total (Internacional)": fmtMoney(i.intTotal),
      "% Total (Internacional)": fmtPct(i.intPct),
      "Tarifa M??dia (Internacional)": fmtMoney(i.intMedia)
    };
  });
}

function _collectFiltersSnapshot() {
  const getVal = (id) => {
    const el = document.getElementById(id);
    return el ? (el.value ?? "") : "";
  };
  return [
    { Campo: "Tela", Valor: (document.getElementById("produtoSelect")?.value ?? state.produto ?? "") },
    { Campo: "Produto", Valor: (document.getElementById("produtoMiscelanioSelect")?.value ?? "") },
    { Campo: "Escopo", Valor: state.scope },
    { Campo: "Emissão - De", Valor: getVal("dtIni") },
    { Campo: "Emissão - Até", Valor: getVal("dtFim") },
    { Campo: "Emissão - Ano", Valor: getVal("yearSelect") },
    { Campo: "Emissão - Mês", Valor: getVal("monthSelect") },
    { Campo: "Utilização - Check-in", Valor: getVal("checkIn") },
    { Campo: "Utilização - Check-out", Valor: getVal("checkOut") },
    { Campo: "Destino contém", Valor: getVal("destinoContains") },
    { Campo: "Centro de custo", Valor: getVal("centroCustoSelect") },
  ];
}

function _collectKpisSnapshot() {
  return Array.from(document.querySelectorAll(".kpi")).map(k => {
    const label = (k.querySelector(".label")?.innerText ?? "").replace(/\s+/g, " ").trim();
    const value = (k.querySelector(".value")?.innerText ?? "").replace(/\s+/g, " ").trim();
    return { Metrica: label, Valor: value };
  }).filter(x => x.Metrica);
}

// =========================
// ? Export Excel - Colunas selecionadas
// =========================
const COLUMNS_STORAGE_KEY = "cg_relatorio_cols_diversos";
const COLUMN_LABELS = {
  "Localizador": "Nro da reserva",
  "ApelidoFornecedor": "Fornecedor",
  "NomeCliente": "Cliente",
  "GrupoEmpresarial": "Grupo de Clientes",
  "DescontoCia": "Saving",
  "NomeTipoMiscelanio": "Obs Diversos"
};
const HIDDEN_COLUMNS = new Set(["id", "CentroDeCusto", "Requisicao"]);
let __selectedColumns = null;

function _getColumnLabel(col) {
  return COLUMN_LABELS[col] || col;
}

function _getAvailableColumns() {
  const cols = Array.isArray(state.columns) ? state.columns.slice() : [];
  return cols.filter(c => !HIDDEN_COLUMNS.has(c));
}

function _loadSelectedColumns() {
  try {
    const raw = localStorage.getItem(COLUMNS_STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : null;
    if (Array.isArray(arr) && arr.length) return arr;
  } catch {}
  return null;
}

function _saveSelectedColumns(cols) {
  try {
    localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(cols || []));
  } catch {}
}

function _ensureSelectedColumns() {
  if (!__selectedColumns) {
    const saved = _loadSelectedColumns();
    const cols = _getAvailableColumns();
    __selectedColumns = new Set(saved && saved.length ? saved : cols);
  }
}

function _renderColumnsList(filterText = "") {
  const list = document.getElementById("columnsList");
  if (!list) return;
  const cols = _getAvailableColumns();
  const q = String(filterText || "").trim().toLowerCase();
  list.innerHTML = "";

  for (const col of cols) {
    const label = _getColumnLabel(col);
    if (q && !String(col).toLowerCase().includes(q) && !String(label).toLowerCase().includes(q)) continue;
    const item = document.createElement("label");
    item.className = "columns-item";

    const input = document.createElement("input");
    input.type = "checkbox";
    input.value = col;
    input.checked = __selectedColumns?.has(col);
    input.addEventListener("change", () => {
      if (input.checked) __selectedColumns.add(col);
      else __selectedColumns.delete(col);
    });

    const span = document.createElement("span");
    span.textContent = label;

    item.appendChild(input);
    item.appendChild(span);
    list.appendChild(item);
  }
}

function _openColumnsModal() {
  if (!Array.isArray(state.columns) || !state.columns.length) {
    alert("Nenhuma coluna dispon?vel no momento. Aguarde o carregamento dos dados.");
    return;
  }
  _ensureSelectedColumns();
  const modal = document.getElementById("columnsModal");
  const search = document.getElementById("columnsSearch");
  if (search) search.value = "";
  _renderColumnsList();
  modal?.classList.remove("hidden");
}

function _closeColumnsModal() {
  document.getElementById("columnsModal")?.classList.add("hidden");
}

function _getRowsForExport() {
  if (typeof __filteredRows !== "undefined" && Array.isArray(__filteredRows) && __filteredRows.length) return __filteredRows;
  if (typeof __rawRows !== "undefined" && Array.isArray(__rawRows) && __rawRows.length) return __rawRows;
  if (typeof rows !== "undefined" && Array.isArray(rows)) return rows;
  return [];
}

function exportSelectedColumns() {
  try {
    if (typeof XLSX === "undefined" || !XLSX?.utils) {
      alert("Biblioteca de exporta??o (XLSX) n?o carregou. Verifique o CDN no HTML.");
      return;
    }
    _ensureSelectedColumns();
    const orderedCols = _getAvailableColumns().filter(c => __selectedColumns.has(c));
    if (!orderedCols.length) {
      alert("Selecione ao menos uma coluna para exportar.");
      return;
    }

    const baseRows = _getRowsForExport();
    const data = (baseRows || []).map(r => {
      const obj = {};
      for (const c of orderedCols) {
        const v = r?.[c];
        obj[_getColumnLabel(c)] = (v === undefined || v === null) ? "" : v;
      }
      return obj;
    });

    const wb = XLSX.utils.book_new();
    _appendSheet(wb, XLSX.utils.json_to_sheet(data), "Relatorio");

    const cliente = (SESSION?.cliente || "cliente").toString().replace(/\s+/g, "_");
    const dt = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const stamp = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}_${pad(dt.getHours())}${pad(dt.getMinutes())}`;
    const filename = `relatorio_${cliente}_${stamp}.xlsx`;
    XLSX.writeFile(wb, filename);

    _saveSelectedColumns(orderedCols);
    _closeColumnsModal();
  } catch (err) {
    console.error("Erro ao exportar relat?rio selecionado:", err);
    alert("Erro ao exportar relat?rio. Veja o console.");
  }
}

function exportDashboardExcel() {
  try {
    if (typeof XLSX === "undefined" || !XLSX?.utils) {
      alert("Biblioteca de exportação (XLSX) não carregou. Verifique o CDN no HTML.");
      return;
    }

    const wb = XLSX.utils.book_new();

    // 1) Filtros
    _appendSheet(wb, XLSX.utils.json_to_sheet(_collectFiltersSnapshot()), "Filtros");

    // 2) KPIs (cards)
    _appendSheet(wb, XLSX.utils.json_to_sheet(_collectKpisSnapshot()), "Cards (KPIs)");

    // 3) Tabelas/Rankings (do DOM, refletindo o estado atual)
    const tables = [
      ["tableEvolucao", "Evolução"],
      ["tableDestinosNac", "Destinos Nacionais"],
      ["tableDestinosInt", "Destinos Internacionais"],
      ["tableAntecedenciaNac", "Antecedência Nac"],
      ["tableAntecedenciaInt", "Antecedência Int"],
      ["tableCiasNac", "Cias Nac"],
      ["tableCiasInt", "Cias Int"],
      ["tableCentroFull", "Centro de Custo"],
      ["tableTopClientes", "Top Clientes"],
      ["tablePassageiro", "Viajantes"],
    ];

    const customExports = {
      "tableCentroFull": () => _centroCustoToJson(__exportCache.centroCusto),
      "tablePassageiro": () => _rankItemsToJson(__exportCache.passageiros, "Passageiro"),
      "tableTopClientes": () => _rankItemsToJson(__exportCache.topClientes, "Cliente"),
      "tableDestinosNac": () => _destinosToJson(__exportCache.destinosNac),
      "tableDestinosInt": () => _destinosToJson(__exportCache.destinosInt),
      "tableTrechosNac": () => _trechosToJson(__exportCache.trechosNac),
      "tableTrechosInt": () => _trechosToJson(__exportCache.trechosInt),
    };

    for (const [id, name] of tables) {
      const custom = customExports[id];
      let data = custom ? custom() : [];
      if (!data.length) data = _tableToJson(id);
      if (data.length) {
        _appendSheet(wb, XLSX.utils.json_to_sheet(data), name);
      }
    }

    const cliente = (SESSION?.cliente || "cliente").toString().replace(/\s+/g, "_");
    const dt = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const stamp = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}_${pad(dt.getHours())}${pad(dt.getMinutes())}`;
    const filename = `dashboard_hotel_${cliente}_${stamp}.xlsx`;

    XLSX.writeFile(wb, filename);
  } catch (err) {
    console.error("Erro ao exportar Excel:", err);
    alert("Erro ao exportar Excel. Veja o console.");
  }
}

// Botão de export (fica no stack do gráfico)
document.getElementById("exportExcelBtn")?.addEventListener("click", (e) => {

  document.getElementById("selectColumnsBtn")?.addEventListener("click", _openColumnsModal);
  document.getElementById("columnsCancelBtn")?.addEventListener("click", _closeColumnsModal);
  document.getElementById("columnsExportBtn")?.addEventListener("click", exportSelectedColumns);
  document.getElementById("columnsSelectAllBtn")?.addEventListener("click", () => {
    _ensureSelectedColumns();
    __selectedColumns = new Set(_getAvailableColumns());
    _renderColumnsList(document.getElementById("columnsSearch")?.value || "");
  });
  document.getElementById("columnsSelectNoneBtn")?.addEventListener("click", () => {
    _ensureSelectedColumns();
    __selectedColumns = new Set();
    _renderColumnsList(document.getElementById("columnsSearch")?.value || "");
  });
  document.getElementById("columnsSearch")?.addEventListener("input", (e) => {
    _renderColumnsList(e.target.value || "");
  });
  e.preventDefault();
  exportDashboardExcel();
});

// ✅ filtros aplicados via botão "Filtrar"

document.getElementById("logoutBtn").addEventListener("click", () => {
  localStorage.removeItem("cg_session");
  window.location.href = "./login.html";
});

// ====== Init ======
// ✅ Produto fixo na tela de Hotel
try {
  const sel = document.getElementById("produtoSelect");
  if (sel) sel.value = "Diversos";
  localStorage.setItem("cg_last_produto", "Diversos");
} catch {}

// ✅ Datas iniciam em branco (sem preset)
__bindFilterButton();
initAdminFilters();
loadAndRender();
// ===== NAVEGAÇÃO ENTRE PÁGINAS POR PRODUTO =====
const PRODUCT_PAGES = {
  'Aéreo': './dashboard_aereo.html',
  'Hotel': './dashboard_hotel.html', 
  'Locacao': './locacao.html',
  'Diversos': './diversos.html',
  'Geral': './dashboard_geral.html'
};
function setupProductNavigation() {
  const produtoSelect = document.getElementById('produtoSelect');
  if (!produtoSelect) return;

  // Define o valor correto para este dashboard
  produtoSelect.value = 'Diversos';

  // evita bind duplicado (alguns arquivos antigos adicionavam mais de um listener)
  if (produtoSelect.dataset.navBound === '1') return;
  produtoSelect.dataset.navBound = '1';

  produtoSelect.addEventListener('change', function() {
    const selectedProduct = this.value;
    const targetPage = PRODUCT_PAGES[selectedProduct];

    // salva o último produto selecionado para manter consistência entre telas
    try { localStorage.setItem('cg_last_produto', selectedProduct); } catch { }

    if (!targetPage) return;

    // se já estiver na mesma página, não precisa navegar
    const currentFile = (window.location.pathname.split('/').pop() || '').toLowerCase();
    const targetFile = targetPage.replace('./', '').toLowerCase();
    if (currentFile === targetFile) return;

    this.style.opacity = '0.6';
    setTimeout(() => {
      window.location.href = targetPage;
    }, 150);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupProductNavigation);
} else {
  setupProductNavigation();
}
// ===== SISTEMA DE TEMA CLARO/ESCURO =====
// Sincronizado entre todas as páginas via localStorage

const ThemeManager = {
  STORAGE_KEY: 'cg_theme',
  
  // Inicializar tema
  init() {
    // Aplicar tema salvo imediatamente (antes do DOM carregar)
    const savedTheme = this.getTheme();
    this.applyTheme(savedTheme, false);
    
    // Aguardar DOM para criar o toggle
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.setupToggle());
    } else {
      this.setupToggle();
    }
  },
  
  // Obter tema salvo
  getTheme() {
    try {
      return localStorage.getItem(this.STORAGE_KEY) || 'dark';
    } catch {
      return 'dark';
    }
  },
  
  // Salvar tema
  saveTheme(theme) {
    try {
      localStorage.setItem(this.STORAGE_KEY, theme);
    } catch (e) {
      console.error('Erro ao salvar tema:', e);
    }
  },
  
  // Aplicar tema
  applyTheme(theme, animate = true) {
    if (theme === 'light') {
      document.documentElement.setAttribute('data-theme', 'light');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    
    if (animate) {
      // Pequena animação no toggle
      const toggle = document.querySelector('.theme-toggle');
      if (toggle) {
        toggle.style.transform = 'scale(0.95)';
        setTimeout(() => {
          toggle.style.transform = '';
        }, 150);
      }
    }
  },
  
  // Alternar tema
  toggle() {
    const currentTheme = this.getTheme();
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    this.applyTheme(newTheme, true);
    this.saveTheme(newTheme);
    
    // Atualizar texto do toggle
    this.updateToggleText(newTheme);
  },
  
  // Atualizar texto do toggle
  updateToggleText(theme) {
    const text = document.querySelector('.theme-toggle-text');
    if (text) {
      text.textContent = theme === 'light' ? 'Claro' : 'Escuro';
    }
  },
  
  // Configurar toggle no header
  setupToggle() {
    // Verificar se já existe
    if (document.querySelector('.theme-toggle')) return;
    
    // Encontrar local para inserir (nos controles do header)
    const controls = document.querySelector('.controls');
    if (!controls) return;
    
    // Criar HTML do toggle
    const toggleHTML = this.getToggleHTML();
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = toggleHTML;
    const toggle = tempDiv.firstElementChild;
    
    // Inserir antes do botão de logout
    const logoutBtn = controls.querySelector('.logoutBtn');
    if (logoutBtn) {
      controls.insertBefore(toggle, logoutBtn);
    } else {
      controls.appendChild(toggle);
    }
    
    // Adicionar evento
    toggle.addEventListener('click', () => this.toggle());
    
    // Atualizar texto inicial
    this.updateToggleText(this.getTheme());
  },
  
  // HTML do toggle
  getToggleHTML() {
    return `
      <div class="theme-toggle" title="Alternar tema">
        <i class="fas fa-moon theme-toggle-icon"></i>
        <div class="theme-toggle-switch"></div>
        <span class="theme-toggle-text">Escuro</span>
      </div>
    `;
  }
};

// Inicializar tema IMEDIATAMENTE (antes do DOM)
ThemeManager.init();

// Exportar para uso global
window.ThemeManager = ThemeManager;// ===== AJUSTE DE CORES DE GRÁFICOS PARA TEMA CLARO =====

// Função para obter cores do gráfico baseado no tema
function getChartColors() {
  const isLightTheme = document.documentElement.getAttribute('data-theme') === 'light';
  
  return {
    textColor: isLightTheme ? '#1a2332' : '#d8e6ee',
    gridColor: isLightTheme ? brandRgba(0.15) : 'rgba(216,230,238,.10)',
    tooltipBg: isLightTheme ? '#ffffff' : '#0f1a2d',
    tooltipBorder: isLightTheme ? brandRgba(0.25) : 'rgba(216,230,238,.14)',
    tooltipText: isLightTheme ? '#1a2332' : '#d8e6ee'
  };
}

// Aplicar cores aos gráficos existentes
function updateChartColors() {
  if (typeof getChartColors !== "function") return;
  const colors = getChartColors();

  // coleciona gráficos conhecidos (objeto charts) + qualquer chart encontrado por canvas
  const list = [];
  try {
    if (typeof charts === "object" && charts) {
      Object.values(charts).forEach((ch) => ch && list.push(ch));
    }
  } catch {}

  try {
    if (window.Chart && typeof window.Chart.getChart === "function") {
      document.querySelectorAll("canvas").forEach((c) => {
        const ch = window.Chart.getChart(c);
        if (ch && !list.includes(ch)) list.push(ch);
      });
    }
  } catch {}

  list.forEach((chart) => {
    if (!chart || !chart.options) return;

    // Scales (ticks / grid)
    if (chart.options.scales) {
      Object.values(chart.options.scales).forEach((scale) => {
        if (scale?.ticks) {
          scale.ticks.color = colors.textColor;
        }
        if (scale?.grid) {
          scale.grid.color = colors.gridColor;
        }
      });
    }

    // Tooltip
    if (chart.options.plugins?.tooltip) {
      chart.options.plugins.tooltip.backgroundColor = colors.tooltipBg;
      chart.options.plugins.tooltip.borderColor = colors.tooltipBorder;
      chart.options.plugins.tooltip.titleColor = colors.tooltipText;
      chart.options.plugins.tooltip.bodyColor = colors.tooltipText;
    }

    // Title
    if (chart.options.plugins?.title) {
      chart.options.plugins.title.color = colors.textColor;
    }

    // Legend
    if (chart.options.plugins?.legend?.labels) {
      chart.options.plugins.legend.labels.color = colors.textColor;
    }

    chart.update();
  });
}

// Adicionar ao ThemeManager existente
if (window.ThemeManager) {
  const originalToggle = window.ThemeManager.toggle;
  window.ThemeManager.toggle = function() {
    originalToggle.call(this);
    setTimeout(() => updateChartColors(), 100);
  };
  
  const originalApply = window.ThemeManager.applyTheme;
  window.ThemeManager.applyTheme = function(theme, animate) {
    originalApply.call(this, theme, animate);
    setTimeout(() => updateChartColors(), 100);
  };
}

// Atualizar cores quando o DOM carregar
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => updateChartColors(), 500);
  });
} else {
  setTimeout(() => updateChartColors(), 500);
}
// ========================================
// BOTÃO ADM - Controle de Acesso Administrativo

// ========================================
// BOTÃO ADM - Controle de Acesso Administrativo
// ========================================
function checkAdminAccess() {
  try {
    const s = loadSession();
    const adminBtn = document.getElementById('adminBtn');
    
    if (!s || !adminBtn) {
      return;
    }
    
    // Verificar se o email ou cliente é "adm" (case insensitive)
    const isAdmin = (s.email && s.email.toLowerCase().includes('adm')) || 
                    (s.cliente && s.cliente.toLowerCase() === 'adm');
    
    if (isAdmin) {
      adminBtn.classList.remove('hidden');
      console.log('✅ Acesso administrativo concedido para:', s.email || s.cliente);
    } else {
      adminBtn.classList.add('hidden');
    }
  } catch (error) {
    console.error('Erro ao verificar permissões administrativas:', error);
  }
}

function goToAdminPanel() {
  try {
    const s = loadSession();
    
    if (!s) {
      alert('Sessão expirada. Faça login novamente.');
      window.location.href = 'login.html';
      return;
    }
    
    const isAdmin = (s.email && s.email.toLowerCase().includes('adm')) || 
                    (s.cliente && s.cliente.toLowerCase() === 'adm');
    
    if (isAdmin) {
      window.location.href = 'administracao.html';
    } else {
      alert('❌ Acesso negado. Apenas administradores podem acessar esta área.');
    }
  } catch (error) {
    console.error('Erro ao acessar painel administrativo:', error);
    alert('Erro ao processar solicitação');
  }
}

// Configurar botão ADM
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    checkAdminAccess();
    const adminBtn = document.getElementById('adminBtn');
    if (adminBtn) adminBtn.addEventListener('click', goToAdminPanel);
  });
} else {
  checkAdminAccess();
  const adminBtn = document.getElementById('adminBtn');
  if (adminBtn) adminBtn.addEventListener('click', goToAdminPanel);
}
