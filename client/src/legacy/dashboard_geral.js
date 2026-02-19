const API_BASE = "https://clientesglobalis-150241466148.us-central1.run.app";
const DEFAULT_BRAND = "#094E67";

// ====== Dataset (raw + filtrado no front) ======
let __rawRows = [];
let __filteredRows = [];

const __exportCache = {
  destinosNac: [],
  destinosInt: [],
  topClientes: [],
  passageiros: []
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
  display_name: s?.display_name || "",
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
  const base = SESSION.display_name || SESSION.grupo_cliente || SESSION.cliente || "Cliente";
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
  produto: "Geral",  // ✅ Dashboard Geral
  modes: { evolucao: "money", destinos: "money" },
  columns: [],
  fieldMap: null,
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
// ✅ Value labels plugin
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
    const currentTheme = document.documentElement.getAttribute('data-theme');
    ctx.fillStyle = currentTheme === 'light' ? "#000000" : "rgba(216,230,238,.92)";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";

    const formatter = typeof opt.formatter === "function" ? opt.formatter : (v) => v;

    meta.data.forEach((bar, idx) => {
      const v = chart.data.datasets[0].data[idx];
      const label = formatter(v);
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

function renderRankTable({ tableId, items, limit, labelTotal = "TOTAL →", shareWithinTop = true, showReservas = true }) {
  const table = document.getElementById(tableId);
  const tbody = table.querySelector("tbody");
  const tfoot = table.querySelector("tfoot");
  tbody.innerHTML = "";
  if (tfoot) tfoot.innerHTML = "";

  const top = items.slice(0, limit);
  const topTotal = top.reduce((acc, i) => acc + i.valor, 0);
  const maxShare = top.reduce((acc, i) => Math.max(acc, (topTotal > 0 ? i.valor / topTotal : 0)), 0);
  const totalReservas = top.reduce((a, i) => a + (i.reservas ?? 0), 0);

  for (const i of top) {
    const share = topTotal > 0 ? i.valor / topTotal : 0;
    const rep = shareWithinTop ? share : (maxShare > 0 ? share / maxShare : 0);

    const tr = document.createElement("tr");
    if (showReservas) {
      tr.innerHTML = `
        <td>${escapeHtml(i.label)}</td>
        <td>${fmtMoney(i.valor)}</td>
        <td>${fmtMoney(i.media)}</td>
        <td>${fmtInt(i.reservas ?? 0)}</td>
        <td>${fmtPct(share)}</td>
        <td>${repBarHTML(rep)}</td>
      `;
    } else {
      tr.innerHTML = `
        <td>${escapeHtml(i.label)}</td>
        <td>${fmtMoney(i.valor)}</td>
        <td>${fmtMoney(i.media)}</td>
        <td>${fmtPct(share)}</td>
        <td>${repBarHTML(rep)}</td>
      `;
    }
    tbody.appendChild(tr);
  }

  if (tfoot) {
    const tf = document.createElement("tr");
    const avgTotal = totalReservas > 0 ? topTotal / totalReservas : 0;
    if (showReservas) {
      tf.innerHTML = `
        <td>${labelTotal}</td>
        <td>${fmtMoney(topTotal)}</td>
        <td>${fmtMoney(avgTotal)}</td>
        <td>${fmtInt(totalReservas)}</td>
        <td>${fmtPct(1)}</td>
        <td></td>
      `;
    } else {
      tf.innerHTML = `
        <td>${labelTotal}</td>
        <td>${fmtMoney(topTotal)}</td>
        <td>${fmtMoney(avgTotal)}</td>
        <td>${fmtPct(1)}</td>
        <td></td>
      `;
    }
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

  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));

  m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));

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
  const mapped = getF("bilhete");
  if (state.columns && state.columns.includes("Localizador")) return "Localizador";
  if (mapped && state.columns && state.columns.includes(mapped)) return mapped;
  if (state.columns && state.columns.includes("Bilhete")) return "Bilhete";
  return mapped || "Localizador";
}

function countReservas(arr) {
  const reservaField = getReservaField();
  const set = new Set();
  let empties = 0;

  for (const r of arr || []) {
    const v = r?.[reservaField];
    const s = (v === undefined || v === null) ? "" : String(v).trim();
    if (s) set.add(s);
    else empties++;
  }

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

  return set.size + empties;
}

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
  if (v === null || v === undefined) return "0 a 1 dia";
  const sv = String(v).trim();
  if (!sv || sv.toUpperCase() === "ND") return "0 a 1 dia";

  const n = toNumber(v);
  if (!Number.isFinite(n) || n < 0) return "0 a 1 dia";

  const bin = ANT_BINS.find((b) => n >= b.min && n <= b.max);
  return bin ? bin.label : "0 a 1 dia";
}

// =========================
// ✅ Field mapping
// =========================
function loadFieldMap() {
  try {
    const raw = localStorage.getItem("cg_fieldmap");
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveFieldMap(map) {
  try {
    localStorage.setItem("cg_fieldmap", JSON.stringify(map));
  } catch(e) {
    console.error("Erro ao salvar mapeamento:", e);
  }
}

state.fieldMap = loadFieldMap();

function showFieldModal({ logicalName, wantedNames, columns, extraOptions = [] }) {
  return new Promise((resolve) => {
    const modal = document.getElementById("fieldModal");
    const text = document.getElementById("fieldModalText");
    const select = document.getElementById("fieldSelect");
    const okBtn = document.getElementById("fieldOkBtn");
    const cancelBtn = document.getElementById("fieldCancelBtn");

    text.textContent = `Não foi encontrada a coluna esperada (${logicalName}). Por favor, escolha o nome correto:`;
    select.innerHTML = "";

    const ignore = "__IGNORE__";
    const ignoreOpt = document.createElement("option");
    ignoreOpt.value = ignore;
    ignoreOpt.textContent = "-- Ignorar esta coluna --";
    select.appendChild(ignoreOpt);

    for (const w of wantedNames) {
      const o = document.createElement("option");
      o.value = w;
      o.textContent = w;
      if (columns.includes(w)) o.style.fontWeight = "700";
      select.appendChild(o);
    }

    for (const ex of extraOptions) {
      const o = document.createElement("option");
      o.value = ex;
      o.textContent = ex;
      select.appendChild(o);
    }

    for (const c of columns.sort()) {
      const o = document.createElement("option");
      o.value = c;
      o.textContent = c;
      select.appendChild(o);
    }

    modal.classList.remove("hidden");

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

  const mapped = map[logicalKey];
  if (mapped && (mapped.startsWith("__") || columns.includes(mapped))) return mapped;

  for (const w of wantedNames) {
    if (columns.includes(w)) {
      map[logicalKey] = w;
      saveFieldMap(map);
      state.fieldMap = map;
      return w;
    }
  }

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
function getThemeColors() {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const isLight = currentTheme === 'light';
  
  return {
    textColor: isLight ? '#000000' : 'rgba(216,230,238,.88)',
    mutedColor: isLight ? '#2d3748' : 'rgba(216,230,238,.65)',
    gridColor: isLight ? brandRgba(0.12) : 'rgba(216,230,238,.10)',
    borderColor: isLight ? brandRgba(0.18) : 'rgba(216,230,238,.12)',
    fontWeight: isLight ? '700' : '600'
  };
}

Chart.defaults.color = "rgba(216,230,238,.85)";
Chart.defaults.borderColor = "rgba(216,230,238,.12)";
Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;

const charts = {
  evolucao: null,
  destinos: null,
  antNac: null,
  antInt: null,
  produtos: null,
};

function makeBarChart(ctx, labels, data, horizontal = false, valueFormatter = (v) => fmtMoney(v), showValueLabels = false) {
  const colors = getThemeColors();
  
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
        padding: {
          top: 30,
          right: 10,
          bottom: 5,
          left: 10
        }
      },
      plugins: {
        valueLabels: { display: (!horizontal && showValueLabels), formatter: valueFormatter },
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => valueFormatter(ctx.parsed?.x ?? ctx.parsed?.y ?? ctx.parsed ?? ctx.raw)
          }
        }
      },
      scales: {
        x: {
          grid: { color: colors.gridColor },
          ticks: {
            color: colors.textColor,
            font: { weight: colors.fontWeight },
            ...(horizontal
              ? { callback: (v) => valueFormatter(v) }
              : { autoSkip: false, callback: (value, index) => labels?.[index] ?? value })
          }
        },
        y: {
          grid: { color: colors.gridColor },
          ticks: {
            color: colors.textColor,
            font: { weight: colors.fontWeight },
            ...(horizontal
              ? { autoSkip: false, callback: (value, index) => labels?.[index] ?? value }
              : { callback: (v) => valueFormatter(v) })
          }
        }
      }
    }
  });
}

function makeDoughnut(ctx, labels, values, valueFormatter = (v) => fmtPct(v)) {
  const colors = getThemeColors();
  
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
          labels: { 
            boxWidth: 10, 
            boxHeight: 10,
            color: colors.textColor,
            font: { weight: colors.fontWeight }
          }
        },
        tooltip: {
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

async function fetchGlobalDataCliente() {
  const body = {
    email: SESSION.email,
    senha: SESSION.senha,
    limit: 50000,
    offset: 0
  };

  const responses = await Promise.all([
    fetch(`${API_BASE}/api/hotel/cliente`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }),
    fetch(`${API_BASE}/api/aereo/cliente`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }),
    fetch(`${API_BASE}/api/locacao/cliente`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }),
    fetch(`${API_BASE}/api/diversos/cliente`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    })
  ]);

  return Promise.all(responses.map(r => r.json()));
}

async function fetchGlobalDataAdmin() {
  const { grupo, cliente } = getAdminFilterValues();
  const body = {
    admin_email: SESSION.email,
    admin_senha: SESSION.senha,
    limit: 50000,
    offset: 0
  };

  if (cliente && cliente !== "all") body.cliente = cliente;
  if (grupo && grupo !== "all") body.grupo_cliente = grupo;

  const responses = await Promise.all([
    fetch(`${API_BASE}/admin/hotel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }),
    fetch(`${API_BASE}/admin/aereo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }),
    fetch(`${API_BASE}/admin/locacao`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }),
    fetch(`${API_BASE}/admin/diversos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    })
  ]);

  return Promise.all(responses.map(r => r.json()));
}

async function fetchGlobalData() {
  try {
    updateClienteLabel("• carregando…");
    const dataArrays = IS_ADMIN ? await fetchGlobalDataAdmin() : await fetchGlobalDataCliente();

    // Combinar todos os dados
    let allRows = [];
    let allColumns = new Set();

    for (const data of dataArrays) {
      if (data.ok) {
        const key = Object.keys(data).find(k => k.endsWith('_data'));
        if (key && data[key]?.rows) {
          allRows = allRows.concat(data[key].rows);
          if (data[key].columns) {
            data[key].columns.forEach(c => allColumns.add(c));
          }
        }
      }
    }

    __rawRows = allRows;
    state.columns = Array.from(allColumns);

    await resolveAllFields();
    populateGroupClienteSelect(__rawRows);
    applyFrontFilters();
    updateClienteLabel();

    return true;
  } catch (error) {
    console.error("Erro ao buscar dados:", error);
    updateClienteLabel("• erro ao carregar");
    return false;
  }
}

async function resolveAllFields() {
  await resolveField("passageiro", ["Passageiro"], { required: false });
  await resolveField("destino", ["Destino"], { required: false });
  await resolveField("bilhete", ["Bilhete", "Localizador"], { required: false });
  await resolveField("fornecedor", ["ApelidoFornecedor"], { required: false });
  await resolveField("centroCusto", ["CentroDeCusto"], { required: false });
  await resolveField("tipoRota", ["TipoRota"], { required: false });
  await resolveField("dataEmissao", ["DataEmissao"], { required: false });
  await resolveField("tarifa", ["Tarifa"], { required: false });
  await resolveField("requisicao", ["Requisicao"], { required: false });
  await resolveField("antecedencia", ["Antecedencia"], { required: false });
  await resolveField("descricaoProduto", ["DescricaoProduto"], { required: false });
  await resolveField("cliente", ["NomeCliente", "Cliente"], { required: false });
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

  document.getElementById("applyAdminFiltersBtn")?.addEventListener("click", () => {
    fetchGlobalData();
  });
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

// =========================
// ✅ Filtros front-end
// =========================
function applyFrontFilters() {
  const scope = state.scope;
  const dtIni = document.getElementById("dtIni")?.value || "";
  const dtFim = document.getElementById("dtFim")?.value || "";
  const checkIn = document.getElementById("checkIn")?.value || "";
  const checkOut = document.getElementById("checkOut")?.value || "";
  const destinoContains = (document.getElementById("destinoContains")?.value || "").trim().toUpperCase();
  const year = document.getElementById("yearSelect")?.value || "all";
  const month = document.getElementById("monthSelect")?.value || "all";
  const centroFilter = document.getElementById("centroCustoSelect")?.value || "all";
  const grupoClienteFilter = getGroupClientFilterValue();

  const fDataEmissao = getF("dataEmissao");
  const fTipoRota = getF("tipoRota");
  const fDestino = getF("destino");
  const fCentroCusto = getF("centroCusto");
  const fCliente = getF("cliente") || (state.columns.includes("NomeCliente") ? "NomeCliente" : null);

  let filtered = __rawRows;

  // Scope (Nacional/Internacional)
  if (scope !== "Geral" && fTipoRota && fTipoRota !== "__IGNORE__") {
    const want = scope === "nacional" ? "Nacional" : "Internacional";
    filtered = filtered.filter(r => {
      const tr = String(r?.[fTipoRota] ?? "").trim();
      return tr.toLowerCase() === want.toLowerCase();
    });
  }

  // Data emissão
  if (fDataEmissao && fDataEmissao !== "__IGNORE__") {
    if (dtIni) {
      const dIni = parseDate(dtIni);
      if (dIni) {
        filtered = filtered.filter(r => {
          const d = parseDate(r?.[fDataEmissao]);
          return d && d >= dIni;
        });
      }
    }
    if (dtFim) {
      const dFim = parseDate(dtFim);
      if (dFim) {
        filtered = filtered.filter(r => {
          const d = parseDate(r?.[fDataEmissao]);
          return d && d <= dFim;
        });
      }
    }
  }

  // Check-in / Check-out (se disponível)
  if (checkIn) {
    const dIn = parseDate(checkIn);
    if (dIn && state.columns.includes("DataIn")) {
      filtered = filtered.filter(r => {
        const d = parseDate(r?.["DataIn"]);
        return d && d >= dIn;
      });
    }
  }
  if (checkOut) {
    const dOut = parseDate(checkOut);
    if (dOut && state.columns.includes("DataOut")) {
      filtered = filtered.filter(r => {
        const d = parseDate(r?.["DataOut"]);
        return d && d <= dOut;
      });
    }
  }

  // Destino
  if (destinoContains && fDestino && fDestino !== "__IGNORE__") {
    filtered = filtered.filter(r => {
      const dest = String(r?.[fDestino] ?? "").trim().toUpperCase();
      return dest.includes(destinoContains);
    });
  }

  // Ano
  if (year !== "all" && fDataEmissao && fDataEmissao !== "__IGNORE__") {
    filtered = filtered.filter(r => {
      const d = parseDate(r?.[fDataEmissao]);
      if (!d) return false;
      return String(d.getFullYear()) === year;
    });
  }

  // Mês
  if (month !== "all" && fDataEmissao && fDataEmissao !== "__IGNORE__") {
    filtered = filtered.filter(r => {
      const d = parseDate(r?.[fDataEmissao]);
      if (!d) return false;
      return monthOnlyKey(r?.[fDataEmissao]) === month;
    });
  }

  // Centro de custo
  if (centroFilter !== "all" && fCentroCusto && fCentroCusto !== "__IGNORE__") {
    filtered = filtered.filter(r => {
      const cc = String(r?.[fCentroCusto] ?? "").trim();
      return cc === centroFilter;
    });
  }

  if (isGroupSession() && grupoClienteFilter !== "all" && fCliente && fCliente !== "__IGNORE__") {
    filtered = filtered.filter(r => {
      const c = String(r?.[fCliente] ?? "").trim();
      return c === grupoClienteFilter;
    });
  }

  __filteredRows = filtered;
  renderAll();
}

// =========================
// ✅ Renderização
// =========================
function renderAll() {
  const r = __filteredRows;
  const fTarifa = getF("tarifa");
  
  updateScopeLabels();
  renderKPIs(r, fTarifa);
  renderProdutos(r);  // ✅ Novo: ranking de produtos
  renderEvolucao(r);
  renderDestinos(r);
  renderAntecedencia(r);
  renderCentroCusto(r);
  renderTopClientesPassageiros(r);
  populateYearSelect(r);
  populateMonthSelect(r);
  populateCentroCustoSelect(r);
}

function updateScopeLabels() {
  const lbl = state.scope === "Geral" ? "Geral" : (state.scope === "nacional" ? "Nacional" : "Internacional");
  document.querySelectorAll("#scopeLabel, #evolucaoScope, #destinosScope, #antecedenciaScope, #centroScope, #reqPassScope, #produtosScope").forEach(el => {
    if (el) el.textContent = lbl;
  });
}

function renderKPIs(r, fTarifa) {
  const total = r.reduce((acc, row) => acc + toNumber(row?.[fTarifa]), 0);
  const count = countReservas(r);
  const ticket = count > 0 ? total / count : 0;

  document.getElementById("kpiTarifa").textContent = fmtMoney(total);
  document.getElementById("kpiReservas").textContent = fmtInt(count);
  document.getElementById("kpiTicket").textContent = fmtMoney(ticket);
}

// ✅ NOVO: Ranking de Produtos
function renderProdutos(r) {
  const fDescProduto = getF("descricaoProduto");
  const fTarifa = getF("tarifa");
  
  if (!fDescProduto || fDescProduto === "__IGNORE__") {
    document.getElementById("tableProdutos").querySelector("tbody").innerHTML = "<tr><td colspan='6'>Coluna DescricaoProduto não mapeada</td></tr>";
    return;
  }

  const map = new Map();
  
  for (const row of r) {
    const produto = String(row?.[fDescProduto] ?? "").trim() || "Sem produto";
    const val = toNumber(row?.[fTarifa]);
    
    if (!map.has(produto)) {
      map.set(produto, { label: produto, valor: 0, reservas: 0, rows: [] });
    }
    
    const item = map.get(produto);
    item.valor += val;
    item.reservas++;
    item.rows.push(row);
  }

  let items = Array.from(map.values())
    .map(i => ({
      label: i.label,
      valor: i.valor,
      media: i.reservas > 0 ? i.valor / i.reservas : 0,
      reservas: countReservas(i.rows)
    }))
    .sort((a, b) => b.valor - a.valor);

  renderRankTable({
    tableId: "tableProdutos",
    items,
    limit: 50,
    labelTotal: "TOTAL →",
    shareWithinTop: true,
    showReservas: true
  });

  // Gráfico de produtos
  if (charts.produtos) charts.produtos.destroy();
  
  const topProdutos = items.slice(0, 10);
  const labels = topProdutos.map(i => i.label);
  const values = topProdutos.map(i => i.valor);

  const ctx = document.getElementById("chartProdutos");
  if (ctx) {
    charts.produtos = makeBarChart(ctx, labels, values, false, fmtMoney, true);
  }
}

function renderEvolucao(r) {
  const fDataEmissao = getF("dataEmissao");
  const fTarifa = getF("tarifa");

  if (!fDataEmissao || fDataEmissao === "__IGNORE__") {
    document.getElementById("tableEvolucao").querySelector("tbody").innerHTML = "<tr><td colspan='3'>Sem DataEmissao</td></tr>";
    return;
  }

  const byMonth = groupBy(r, row => monthKey(row?.[fDataEmissao]));
  const months = Array.from(byMonth.keys()).sort();

  const data = months.map(m => {
    const rows = byMonth.get(m) || [];
    const valor = rows.reduce((acc, row) => acc + toNumber(row?.[fTarifa]), 0);
    const reservas = countReservas(rows);
    return { month: m, valor, reservas };
  });

  const mode = state.modes.evolucao;

  if (mode === "table") {
    document.getElementById("evolucaoChartWrap").style.display = "none";
    document.getElementById("evolucaoTableWrap").style.display = "block";

    const tbody = document.getElementById("tableEvolucao").querySelector("tbody");
    tbody.innerHTML = "";

    for (const d of data) {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${monthLabel(d.month)}</td>
        <td>${fmtMoney(d.valor)}</td>
        <td>${fmtInt(d.reservas)}</td>
      `;
      tbody.appendChild(tr);
    }
  } else {
    document.getElementById("evolucaoChartWrap").style.display = "block";
    document.getElementById("evolucaoTableWrap").style.display = "none";

    if (charts.evolucao) charts.evolucao.destroy();

    const labels = data.map(d => monthLabel(d.month));
    const values = mode === "money" ? data.map(d => d.valor) : data.map(d => d.reservas);
    const formatter = mode === "money" ? fmtMoney : fmtInt;

    const ctx = document.getElementById("chartEvolucao");
    if (ctx) {
      charts.evolucao = makeBarChart(ctx, labels, values, false, formatter, true);
    }
  }
}

function renderDestinos(r) {
  const fDestino = getF("destino");
  const fTarifa = getF("tarifa");
  const fTipoRota = getF("tipoRota");

  if (!fDestino || fDestino === "__IGNORE__") {
    ["tableDestinosNac", "tableDestinosInt"].forEach(id => {
      document.getElementById(id).querySelector("tbody").innerHTML = "<tr><td colspan='6'>Sem Destino</td></tr>";
    });
    return;
  }

  const nac = r.filter(row => String(row?.[fTipoRota] ?? "").trim().toLowerCase() === "nacional");
  const int = r.filter(row => String(row?.[fTipoRota] ?? "").trim().toLowerCase() === "internacional");

  function buildDestinos(arr) {
    const map = new Map();
    for (const row of arr) {
      const dest = String(row?.[fDestino] ?? "").trim() || "ND";
      const val = toNumber(row?.[fTarifa]);
      if (!map.has(dest)) {
        map.set(dest, { label: dest, valor: 0, rows: [] });
      }
      const item = map.get(dest);
      item.valor += val;
      item.rows.push(row);
    }

    return Array.from(map.values())
      .map(i => ({
        label: i.label,
        valor: i.valor,
        media: i.rows.length > 0 ? i.valor / i.rows.length : 0,
        reservas: countReservas(i.rows)
      }))
      .sort((a, b) => b.valor - a.valor);
  }

  const itemsNac = buildDestinos(nac);
  const itemsInt = buildDestinos(int);

  const enrich = (items) => {
    const total = items.reduce((acc, i) => acc + i.valor, 0);
    const maxShare = items.reduce((acc, i) => Math.max(acc, total > 0 ? i.valor / total : 0), 0);
    return items.map(i => {
      const share = total > 0 ? i.valor / total : 0;
      const rep = maxShare > 0 ? share / maxShare : 0;
      return { ...i, share, rep };
    });
  };

  __exportCache.destinosNac = enrich(itemsNac);
  __exportCache.destinosInt = enrich(itemsInt);

  renderRankTable({
    tableId: "tableDestinosNac",
    items: itemsNac,
    limit: 20,
    labelTotal: "TOTAL →",
    shareWithinTop: true,
    showReservas: true
  });

  renderRankTable({
    tableId: "tableDestinosInt",
    items: itemsInt,
    limit: 20,
    labelTotal: "TOTAL →",
    shareWithinTop: true,
    showReservas: true
  });
}

function renderAntecedencia(r) {
  const fAntecedencia = getF("antecedencia");
  const fTarifa = getF("tarifa");
  const fTipoRota = getF("tipoRota");

  if (!fAntecedencia || fAntecedencia === "__IGNORE__") {
    ["tableAntNac", "tableAntInt"].forEach(id => {
      document.getElementById(id).querySelector("tbody").innerHTML = "<tr><td colspan='4'>Sem Antecedência</td></tr>";
    });
    return;
  }

  const nac = r.filter(row => String(row?.[fTipoRota] ?? "").trim().toLowerCase() === "nacional");
  const int = r.filter(row => String(row?.[fTipoRota] ?? "").trim().toLowerCase() === "internacional");

  function buildAnt(arr) {
    const map = new Map();
    for (const row of arr) {
      const faixa = antecedenciaFaixa(row?.[fAntecedencia]);
      const val = toNumber(row?.[fTarifa]);
      if (!map.has(faixa)) {
        map.set(faixa, { faixa, valor: 0, volume: 0 });
      }
      const item = map.get(faixa);
      item.valor += val;
      item.volume += 1;
    }

    return ANT_BINS.map(bin => {
      const item = map.get(bin.label) || { faixa: bin.label, valor: 0, volume: 0 };
      return {
        faixa: item.faixa,
        valor: item.valor,
        volume: item.volume,
        media: item.volume > 0 ? item.valor / item.volume : 0,
        order: bin.order
      };
    }).sort((a, b) => a.order - b.order);
  }

  const antNac = buildAnt(nac);
  const antInt = buildAnt(int);

  function renderAntTable(tableId, items) {
    const table = document.getElementById(tableId);
    const tbody = table.querySelector("tbody");
    tbody.innerHTML = "";

    const total = items.reduce((acc, i) => acc + i.volume, 0);

    const maxMedia = Math.max(...items.map(x => x.media));
    const minMedia = Math.min(...items.filter(x => x.media > 0).map(x => x.media), Infinity);

    for (const i of items) {
      const share = total > 0 ? i.volume / total : 0;
      const isMax = i.media === maxMedia && maxMedia > 0;
      const isMin = i.media === minMedia && minMedia < Infinity;
      const mediaCell = isMax
        ? `<span class="cell-warn">${fmtMoney(i.media)}</span>`
        : (isMin ? `<span class="cell-good">${fmtMoney(i.media)}</span>` : fmtMoney(i.media));

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${i.faixa}</td>
        <td>${fmtInt(i.volume)}</td>
        <td>${fmtPct(share)}</td>
        <td>${mediaCell}</td>
      `;
      tbody.appendChild(tr);
    }
  }

  renderAntTable("tableAntNac", antNac);
  renderAntTable("tableAntInt", antInt);

  // Gráficos
  if (charts.antNac) charts.antNac.destroy();
  if (charts.antInt) charts.antInt.destroy();

  const labelsNac = antNac.map(i => i.faixa);
  const valuesNac = antNac.map(i => i.volume);

  const labelsInt = antInt.map(i => i.faixa);
  const valuesInt = antInt.map(i => i.volume);

  const ctxNac = document.getElementById("chartAntNac");
  if (ctxNac) {
    charts.antNac = makeBarChart(ctxNac, labelsNac, valuesNac, false, fmtInt, true);
  }

  const ctxInt = document.getElementById("chartAntInt");
  if (ctxInt) {
    charts.antInt = makeBarChart(ctxInt, labelsInt, valuesInt, false, fmtInt, true);
  }
}

function renderCentroCusto(r) {
  const fCentroCusto = getF("centroCusto");
  const fTarifa = getF("tarifa");
  const fTipoRota = getF("tipoRota");

  if (!fCentroCusto || fCentroCusto === "__IGNORE__") {
    document.getElementById("tableCentroFull").querySelector("tbody").innerHTML = "<tr><td colspan='10'>Sem Centro de Custo</td></tr>";
    return;
  }

  const map = new Map();

  for (const row of r) {
    const cc = String(row?.[fCentroCusto] ?? "").trim() || "ND";
    const val = toNumber(row?.[fTarifa]);
    const rota = String(row?.[fTipoRota] ?? "").trim().toLowerCase();

    if (!map.has(cc)) {
      map.set(cc, {
        label: cc,
        total: 0,
        nac: 0,
        int: 0,
        nacRows: [],
        intRows: []
      });
    }

    const item = map.get(cc);
    item.total += val;

    if (rota === "nacional") {
      item.nac += val;
      item.nacRows.push(row);
    } else if (rota === "internacional") {
      item.int += val;
      item.intRows.push(row);
    }
  }

  const items = Array.from(map.values()).sort((a, b) => b.total - a.total);
  const grandTotal = items.reduce((acc, i) => acc + i.total, 0);

  const table = document.getElementById("tableCentroFull");
  const tbody = table.querySelector("tbody");
  const tfoot = table.querySelector("tfoot");
  tbody.innerHTML = "";
  if (tfoot) tfoot.innerHTML = "";

  for (const i of items) {
    const share = grandTotal > 0 ? i.total / grandTotal : 0;
    const nacPct = i.total > 0 ? i.nac / i.total : 0;
    const intPct = i.total > 0 ? i.int / i.total : 0;
    const nacMedia = i.nacRows.length > 0 ? i.nac / i.nacRows.length : 0;
    const intMedia = i.intRows.length > 0 ? i.int / i.intRows.length : 0;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(i.label)}</td>
      <td>${fmtMoney(i.total)}</td>
      <td>${fmtPct(share)}</td>
      <td>${repBarHTML(share)}</td>
      <td class="colNac">${fmtMoney(i.nac)}</td>
      <td class="colNac">${fmtPct(nacPct)}</td>
      <td class="colNac">${fmtMoney(nacMedia)}</td>
      <td class="colInt">${fmtMoney(i.int)}</td>
      <td class="colInt">${fmtPct(intPct)}</td>
      <td class="colInt">${fmtMoney(intMedia)}</td>
    `;
    tbody.appendChild(tr);
  }

  if (tfoot) {
    const totalNac = items.reduce((acc, i) => acc + i.nac, 0);
    const totalInt = items.reduce((acc, i) => acc + i.int, 0);

    const tf = document.createElement("tr");
    tf.innerHTML = `
      <td>TOTAL →</td>
      <td>${fmtMoney(grandTotal)}</td>
      <td>${fmtPct(1)}</td>
      <td></td>
      <td class="colNac">${fmtMoney(totalNac)}</td>
      <td class="colNac"></td>
      <td class="colNac"></td>
      <td class="colInt">${fmtMoney(totalInt)}</td>
      <td class="colInt"></td>
      <td class="colInt"></td>
    `;
    tfoot.appendChild(tf);
  }
}

function renderTopClientesPassageiros(r) {
  const fCliente = getF("cliente") || (state.columns.includes("NomeCliente") ? "NomeCliente" : null);
  const fPassageiro = getF("passageiro");
  const fTarifa = getF("tarifa");

  if (!fCliente || fCliente === "__IGNORE__") {
    __exportCache.topClientes = [];
    const table = document.getElementById("tableTopClientes");
    if (table) {
      table.querySelector("tbody").innerHTML = "<tr><td colspan='6'>Sem Cliente</td></tr>";
      const tfoot = table.querySelector("tfoot");
      if (tfoot) tfoot.innerHTML = "";
    }
  } else {
    const map = new Map();
    for (const row of r) {
      const cliente = String(row?.[fCliente] ?? "").trim() || "ND";
      const val = toNumber(row?.[fTarifa]);
      if (!map.has(cliente)) {
        map.set(cliente, { label: cliente, valor: 0, rows: [] });
      }
      const item = map.get(cliente);
      item.valor += val;
      item.rows.push(row);
    }

    const items = Array.from(map.values())
      .map(i => {
        const reservas = countReservas(i.rows);
        return {
          label: i.label,
          valor: i.valor,
          media: reservas > 0 ? i.valor / reservas : 0,
          reservas
        };
      })
      .sort((a, b) => b.valor - a.valor);

    const totalAll = items.reduce((acc, i) => acc + i.valor, 0);
    const maxShare = items.reduce((acc, i) => Math.max(acc, totalAll > 0 ? i.valor / totalAll : 0), 0);
    __exportCache.topClientes = items.map(i => {
      const share = totalAll > 0 ? i.valor / totalAll : 0;
      const rep = maxShare > 0 ? share / maxShare : 0;
      return { ...i, share, rep, bil: i.reservas };
    });

    renderRankTable({
      tableId: "tableTopClientes",
      items,
      limit: 20,
      labelTotal: "TOTAL →",
      shareWithinTop: true,
      showReservas: true
    });
  }

  if (!fPassageiro || fPassageiro === "__IGNORE__") {
    __exportCache.passageiros = [];
    document.getElementById("tablePassageiro").querySelector("tbody").innerHTML = "<tr><td colspan='6'>Sem Passageiro</td></tr>";
  } else {
    const map = new Map();
    for (const row of r) {
      const pax = String(row?.[fPassageiro] ?? "").trim() || "ND";
      const val = toNumber(row?.[fTarifa]);
      if (!map.has(pax)) {
        map.set(pax, { label: pax, valor: 0, rows: [] });
      }
      const item = map.get(pax);
      item.valor += val;
      item.rows.push(row);
    }

    const items = Array.from(map.values())
      .map(i => ({
        label: i.label,
        valor: i.valor,
        media: i.rows.length > 0 ? i.valor / i.rows.length : 0,
        reservas: countReservas(i.rows)
      }))
      .sort((a, b) => b.valor - a.valor);

    const totalAll = items.reduce((acc, i) => acc + i.valor, 0);
    const maxShare = items.reduce((acc, i) => Math.max(acc, totalAll > 0 ? i.valor / totalAll : 0), 0);
    __exportCache.passageiros = items.map(i => {
      const share = totalAll > 0 ? i.valor / totalAll : 0;
      const rep = maxShare > 0 ? share / maxShare : 0;
      return { ...i, share, rep, bil: i.reservas };
    });

    renderRankTable({
      tableId: "tablePassageiro",
      items,
      limit: 9999,
      labelTotal: "TOTAL →",
      shareWithinTop: true,
      showReservas: true
    });
  }
}

function populateYearSelect(r) {
  const fDataEmissao = getF("dataEmissao");
  if (!fDataEmissao || fDataEmissao === "__IGNORE__") return;

  const years = new Set();
  for (const row of r) {
    const d = parseDate(row?.[fDataEmissao]);
    if (d) years.add(String(d.getFullYear()));
  }

  const select = document.getElementById("yearSelect");
  if (!select) return;

  const current = select.value;
  select.innerHTML = '<option value="all">Geral</option>';

  Array.from(years).sort().reverse().forEach(y => {
    const opt = document.createElement("option");
    opt.value = y;
    opt.textContent = y;
    select.appendChild(opt);
  });

  if (current && Array.from(years).includes(current)) {
    select.value = current;
  }
}

function populateMonthSelect(r) {
  const fDataEmissao = getF("dataEmissao");
  if (!fDataEmissao || fDataEmissao === "__IGNORE__") return;

  const months = new Set();
  for (const row of r) {
    const m = monthOnlyKey(row?.[fDataEmissao]);
    if (m !== "ND") months.add(m);
  }

  const select = document.getElementById("monthSelect");
  if (!select) return;

  const current = select.value;
  select.innerHTML = '<option value="all">Geral</option>';

  Array.from(months).sort().forEach(m => {
    const opt = document.createElement("option");
    opt.value = m;
    opt.textContent = monthOnlyLabel(m);
    select.appendChild(opt);
  });

  if (current && Array.from(months).includes(current)) {
    select.value = current;
  }
}

function populateCentroCustoSelect(r) {
  const fCentroCusto = getF("centroCusto");
  if (!fCentroCusto || fCentroCusto === "__IGNORE__") return;

  const centros = new Set();
  for (const row of r) {
    const cc = String(row?.[fCentroCusto] ?? "").trim();
    if (cc) centros.add(cc);
  }

  const select = document.getElementById("centroCustoSelect");
  if (!select) return;

  const current = select.value;
  select.innerHTML = '<option value="all">Geral</option>';

  Array.from(centros).sort().forEach(cc => {
    const opt = document.createElement("option");
    opt.value = cc;
    opt.textContent = cc;
    select.appendChild(opt);
  });

  if (current && Array.from(centros).includes(current)) {
    select.value = current;
  }
}

// =========================
// ✅ Export Excel - Funções Auxiliares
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


function _rankItemsToJson(items, labelHeader) {
  if (!Array.isArray(items) || !items.length) return [];
  const maxShare = Math.max(...items.map(i => i.share || 0), 0);
  return items.map(i => {
    const share = i.share || 0;
    const rep = (typeof i.rep === "number") ? i.rep : (maxShare > 0 ? share / maxShare : 0);
    return {
      [labelHeader]: i.label,
      "Valor": fmtMoney(i.valor),
      "Tarifa Media": fmtMoney(i.media),
      "Reservas": fmtInt(i.reservas ?? i.bil ?? 0),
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
      "Destino": i.label,
      "Valor": fmtMoney(i.valor),
      "Tarifa Media": fmtMoney(i.media),
      "Reservas": fmtInt(i.reservas ?? 0),
      "Share %": fmtPct(share),
      "Rep.": fmtPct(rep)
    };
  });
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

function _collectFiltersSnapshot() {
  const getVal = (id) => {
    const el = document.getElementById(id);
    return el ? (el.value ?? "") : "";
  };
  return [
    { Campo: "Produto", Valor: (document.getElementById("produtoSelect")?.value ?? state.produto ?? "") },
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
// ✅ Export Excel - Colunas selecionadas
// =========================
const COLUMNS_STORAGE_KEY = "cg_relatorio_cols_geral";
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
    alert("Nenhuma coluna disponível no momento. Aguarde o carregamento dos dados.");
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
      alert("Biblioteca de exportação (XLSX) não carregou. Verifique o CDN no HTML.");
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
    console.error("Erro ao exportar relatório selecionado:", err);
    alert("Erro ao exportar relatório. Veja o console.");
  }
}

// =========================
// ✅ Export Excel Principal
// =========================
function exportToExcel() {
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
      ["tableProdutos", "Ranking Produtos"],
      ["tableEvolucao", "Evolu??o"],
      ["tableDestinosNac", "Destinos Nac"],
      ["tableDestinosInt", "Destinos Int"],
      ["tableAntNac", "Anteced?ncia Nac"],
      ["tableAntInt", "Anteced?ncia Int"],
      ["tableCentroFull", "Centro de Custo"],
      ["tableTopClientes", "Top Clientes"],
      ["tablePassageiro", "Viajantes"],
    ];

    const customExports = {
      "tableDestinosNac": () => _destinosToJson(__exportCache.destinosNac),
      "tableDestinosInt": () => _destinosToJson(__exportCache.destinosInt),
      "tableTopClientes": () => _rankItemsToJson(__exportCache.topClientes, "Cliente"),
      "tablePassageiro": () => _rankItemsToJson(__exportCache.passageiros, "Passageiro"),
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
    const filename = `dashboard_geral_${cliente}_${stamp}.xlsx`;

    XLSX.writeFile(wb, filename);
  } catch (err) {
    console.error("Erro ao exportar Excel:", err);
    alert("Erro ao exportar Excel. Veja o console.");
  }
}

// =========================
// ✅ Tema
// =========================
const Theme = {
  STORAGE_KEY: "cg_theme",

  init() {
    const savedTheme = this.getTheme();
    this.applyTheme(savedTheme, false);
    this.createToggle();
  },

  getTheme() {
    try {
      return localStorage.getItem(this.STORAGE_KEY) || "dark";
    } catch {
      return "dark";
    }
  },

  saveTheme(theme) {
    try {
      localStorage.setItem(this.STORAGE_KEY, theme);
    } catch (e) {
      console.error("Erro ao salvar tema:", e);
    }
  },

  applyTheme(theme, animate = true) {
    if (theme === "light") {
      document.documentElement.setAttribute("data-theme", "light");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }

    if (animate) {
      const toggle = document.querySelector(".theme-toggle");
      if (toggle) {
        toggle.style.transform = "scale(0.95)";
        setTimeout(() => {
          toggle.style.transform = "";
        }, 150);
      }
    }

    // Atualizar gráficos após mudança de tema
    setTimeout(() => {
      if (__filteredRows && __filteredRows.length > 0) {
        renderAll();
      }
    }, 50);
  },

  toggle() {
    const currentTheme = this.getTheme();
    const newTheme = currentTheme === "dark" ? "light" : "dark";

    this.applyTheme(newTheme, true);
    this.saveTheme(newTheme);
    this.updateToggleText(newTheme);
  },

  updateToggleText(theme) {
    const text = document.querySelector(".theme-toggle-text");
    if (text) {
      text.textContent = theme === "light" ? "Claro" : "Escuro";
    }
  },

  createToggle() {
    const toggle = document.createElement("div");
    toggle.className = "theme-toggle";
    toggle.title = "Alternar tema";
    toggle.innerHTML = `
      <i class="fas fa-moon theme-toggle-icon"></i>
      <div class="theme-toggle-switch"></div>
      <span class="theme-toggle-text">Escuro</span>
    `;
    toggle.addEventListener("click", () => this.toggle());

    const controls = document.querySelector(".controls");
    if (controls) {
      controls.insertBefore(toggle, document.getElementById("exportExcelBtn"));
    }

    this.updateToggleText(this.getTheme());
  },
};

// =========================
// ✅ Event Listeners
// =========================
document.addEventListener("DOMContentLoaded", async () => {
  Theme.init();

  updateClienteLabel();
  await initAdminFilters();

  // ✅ Datas iniciam em branco (sem preset)
  // setDefaultLast12Months();

  // Logout
  document.getElementById("logoutBtn")?.addEventListener("click", () => {
    localStorage.removeItem("cg_session");
    window.location.href = "./login.html";
  });

  // Export Excel
  document.getElementById("exportExcelBtn")?.addEventListener("click", exportToExcel);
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

  // Scope tabs
  document.querySelectorAll(".scopeTabs button").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".scopeTabs button").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.scope = btn.getAttribute("data-scope");
      applyFrontFilters();
    });
  });

  // Modo de visualização - Evolução
  document.querySelectorAll('[data-toggle="evolucao"] button').forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll('[data-toggle="evolucao"] button').forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.modes.evolucao = btn.getAttribute("data-mode");
      renderEvolucao(__filteredRows);
    });
  });

  // Filtros
  document.getElementById("applyFiltersBtn")?.addEventListener("click", applyFrontFilters);
  document.getElementById("grupoClienteFilter")?.addEventListener("change", () => {
    applyFrontFilters();
    updateClienteLabel();
  });

  // Botão Admin (retorno para administração)
  if (IS_ADMIN) {
    const adminBtn = document.getElementById("adminBtn");
    if (adminBtn) {
      adminBtn.classList.remove("hidden");
      adminBtn.addEventListener("click", () => {
        window.location.href = "./administracao.html";
      });
    }
  }

  // Mudança de produto - redirecionar
document.getElementById("produtoSelect")?.addEventListener("change", (e) => {
  const produto = e.target.value;

  if (produto === "Geral") {
    // Já estamos no dashboard geral
    return;
  } else if (produto === "Hotel") {
    window.location.href = "./dashboard_hotel.html";
  } else if (produto === "Aéreo" || produto === "Aereo" || produto === "AEREO") {
    window.location.href = "./dashboard_aereo.html"; // <-- aqui
  } else if (produto === "Diversos") {
    window.location.href = "./diversos.html"; // ajuste se seu arquivo tiver outro nome
  } else if (produto === "Locação" || produto === "Locacao") {
    window.location.href = "./locacao.html"; // ajuste se seu arquivo tiver outro nome
  } else {
    alert(`Dashboard de ${produto} ainda não implementado neste exemplo.`);
  }
});


  // Carregar dados
  const success = await fetchGlobalData();
  if (!success) {
    alert("Erro ao carregar dados.");
  }
});
