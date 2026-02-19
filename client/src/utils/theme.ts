const THEME_KEY = "cg_theme";

export function getTheme(): string {
  try {
    return localStorage.getItem(THEME_KEY) || "dark";
  } catch {
    return "dark";
  }
}

export function saveTheme(theme: string): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (e) {
    console.error("Erro ao salvar tema:", e);
  }
}

export function applyTheme(theme: string): void {
  if (theme === "light") {
    document.documentElement.setAttribute("data-theme", "light");
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
}

export function toggleTheme(): string {
  const current = getTheme();
  const next = current === "dark" ? "light" : "dark";
  applyTheme(next);
  saveTheme(next);
  return next;
}

export function initTheme(): string {
  const theme = getTheme();
  applyTheme(theme);
  return theme;
}
