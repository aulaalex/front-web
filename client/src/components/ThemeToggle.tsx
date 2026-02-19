import { useState, useEffect } from "react";
import { getTheme, toggleTheme, initTheme } from "@/utils/theme";

interface ThemeToggleProps {
  variant?: "login" | "dashboard";
}

export default function ThemeToggle({ variant = "dashboard" }: ThemeToggleProps) {
  const [theme, setTheme] = useState("dark");

  useEffect(() => {
    setTheme(initTheme());
  }, []);

  const handleToggle = () => {
    const next = toggleTheme();
    setTheme(next);
  };

  if (variant === "login") {
    return (
      <div className="theme-toggle-login" title="Alternar tema" onClick={handleToggle}>
        <i className="fas fa-moon theme-toggle-login-icon"></i>
        <div className="theme-toggle-login-switch"></div>
        <span className="theme-toggle-login-text">
          {theme === "light" ? "Claro" : "Escuro"}
        </span>
      </div>
    );
  }

  return (
    <button className="theme-toggle" type="button" title="Alternar tema" onClick={handleToggle}>
      <i className="fas fa-moon theme-toggle-icon"></i>
      <span className="theme-toggle-switch" aria-hidden="true"></span>
      <span className="theme-toggle-text">
        {theme === "light" ? "Claro" : "Escuro"}
      </span>
    </button>
  );
}
