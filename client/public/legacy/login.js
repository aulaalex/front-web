// const API_BASE = ""; // API disabled

const form = document.getElementById("loginForm");
const btn = document.getElementById("btn");
const msg = document.getElementById("msg");

function showMessage(text, type) {
  msg.className = "msg " + type;
  msg.textContent = text;
  msg.style.display = "block";
}

function saveSession(session) {
  localStorage.setItem("cg_session", JSON.stringify(session));
}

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

function goAfterLogin(cliente) {
  const c = String(cliente || "").trim().toUpperCase();
  if (c === "ADM") {
    window.location.href = "./administracao.html";
  } else {
    window.location.href = "./dashboard_geral.html";
  }
}

const existing = loadSession();
if (existing && existing.email && existing.senha) {
  // Se quiser auto-redirect quando já tem sessão válida:
  // goAfterLogin(existing.cliente);
}

document.getElementById("clearSession").addEventListener("click", (e) => {
  e.preventDefault();
  clearSession();
  showMessage("Sessão removida com sucesso.", "ok");
  document.getElementById("email").value = "";
  document.getElementById("senha").value = "";
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  msg.style.display = "none";

  const email = document.getElementById("email").value.trim().toLowerCase();
  const senha = document.getElementById("senha").value;

  btn.disabled = true;
  btn.innerHTML =
    '<i class="fas fa-spinner fa-spin" style="margin-right: 8px;"></i>Entrando...';

  try {
    const response = null /* API disabled */,
    });

    const data = await response.json();

    if (!response.ok || !data.ok) {
      showMessage(data.error || "Falha ao autenticar.", "error");
      return;
    }

    const cliente = (data.user && data.user.cliente) ? data.user.cliente : "";
    const grupo_cliente = (data.user && data.user.grupo_cliente) ? data.user.grupo_cliente : "";
    const display_name = (String(grupo_cliente || "").trim()) ? grupo_cliente : cliente;

    const cor_cliente = (data.user && data.user.cor_cliente) ? data.user.cor_cliente : null;
    const cor_grupo = (data.user && data.user.cor_grupo) ? data.user.cor_grupo : null;
    const cor_ativa = (data.user && data.user.cor_ativa) ? data.user.cor_ativa : (cor_grupo || cor_cliente || null);

    saveSession({
      email,
      senha,
      cliente,
      grupo_cliente: grupo_cliente || null,
      scope_mode: (data.user && data.user.scope_mode) ? data.user.scope_mode : null,
      scope_value: (data.user && data.user.scope_value) ? data.user.scope_value : null,
      display_name,
      cor_cliente,
      cor_grupo,
      cor_ativa
    });

    showMessage(`Bem-vindo, ${display_name || "cliente"}!`, "ok");

    setTimeout(() => {
      goAfterLogin(cliente);
    }, 300);

  } catch (error) {
    showMessage("Erro ao conectar com o servidor.", "error");
  } finally {
    btn.disabled = false;
    btn.innerHTML =
      '<i class="fas fa-sign-in-alt" style="margin-right: 8px;"></i>Entrar';
  }
});

// ===== SISTEMA DE TEMA PARA LOGIN =====
const LoginTheme = {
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
      const toggle = document.querySelector(".theme-toggle-login");
      if (toggle) {
        toggle.style.transform = "scale(0.95)";
        setTimeout(() => {
          toggle.style.transform = "";
        }, 150);
      }
    }
  },

  toggle() {
    const currentTheme = this.getTheme();
    const newTheme = currentTheme === "dark" ? "light" : "dark";

    this.applyTheme(newTheme, true);
    this.saveTheme(newTheme);
    this.updateToggleText(newTheme);
  },

  updateToggleText(theme) {
    const text = document.querySelector(".theme-toggle-login-text");
    if (text) {
      text.textContent = theme === "light" ? "Claro" : "Escuro";
    }
  },

  createToggle() {
    const toggle = document.createElement("div");
    toggle.className = "theme-toggle-login";
    toggle.title = "Alternar tema";
    toggle.innerHTML = `
      <i class="fas fa-moon theme-toggle-login-icon"></i>
      <div class="theme-toggle-login-switch"></div>
      <span class="theme-toggle-login-text">Escuro</span>
    `;
    toggle.addEventListener("click", () => this.toggle());
    document.body.appendChild(toggle);

    this.updateToggleText(this.getTheme());
  },
};

// Inicializar tema no login IMEDIATAMENTE
LoginTheme.init();
