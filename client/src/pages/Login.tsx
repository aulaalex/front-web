import { useState, useEffect, FormEvent } from "react";
import { useLocation } from "wouter";
import { API_BASE, IMAGES } from "@/utils/constants";
import { saveSession, loadSession, clearSession } from "@/utils/session";
import ThemeToggle from "@/components/ThemeToggle";
import Footer from "@/components/Footer";
import "@/styles/login.css";

export default function Login() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [msg, setMsg] = useState<{ text: string; type: "ok" | "error" } | null>(null);
  const [loading, setLoading] = useState(false);
  const [, navigate] = useLocation();

  useEffect(() => {
    // Check existing session
    const existing = loadSession();
    if (existing && existing.email && existing.senha) {
      // Auto-redirect disabled by default, matching original
    }
  }, []);

  const handleClearSession = (e: React.MouseEvent) => {
    e.preventDefault();
    clearSession();
    setMsg({ text: "Sessão removida com sucesso.", type: "ok" });
    setEmail("");
    setSenha("");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedSenha = senha;

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail, senha: trimmedSenha }),
      });

      const data = await response.json();

      if (!response.ok || !data.ok) {
        setMsg({ text: data.error || "Falha ao autenticar.", type: "error" });
        return;
      }

      const cliente = data.user?.cliente || "";
      const grupo_cliente = data.user?.grupo_cliente || "";
      const display_name = (grupo_cliente || "").trim() ? grupo_cliente : cliente;

      const cor_cliente = data.user?.cor_cliente || null;
      const cor_grupo = data.user?.cor_grupo || null;
      const cor_ativa = data.user?.cor_ativa || cor_grupo || cor_cliente || null;

      saveSession({
        email: trimmedEmail,
        senha: trimmedSenha,
        cliente,
        grupo_cliente: grupo_cliente || null,
        scope_mode: data.user?.scope_mode || null,
        scope_value: data.user?.scope_value || null,
        display_name,
        cor_cliente,
        cor_grupo,
        cor_ativa,
      });

      setMsg({ text: `Bem-vindo, ${display_name || "cliente"}!`, type: "ok" });

      setTimeout(() => {
        const c = String(cliente || "").trim().toUpperCase();
        if (c === "ADM") {
          navigate("/administracao");
        } else {
          navigate("/dashboard/geral");
        }
      }, 300);
    } catch {
      setMsg({ text: "Erro ao conectar com o servidor.", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <ThemeToggle variant="login" />
      <div className="container">
        <div className="logo-section">
          <img className="logo-img" src={IMAGES.logo} alt="Globalis" />
          <h1 className="logo-title">Clientes Globalis</h1>
          <p className="logo-subtitle">Dashboard de Analise de Viagens</p>
        </div>

        <div className="card">
          <form id="loginForm" autoComplete="on" onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="email">E-mail</label>
              <div className="input-wrapper">
                <i className="fas fa-envelope input-icon"></i>
                <input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="seu@email.com"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="senha">Senha</label>
              <div className="input-wrapper">
                <i className="fas fa-lock input-icon"></i>
                <input
                  id="senha"
                  name="senha"
                  type="password"
                  placeholder="••••••••"
                  required
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                />
              </div>
            </div>

            <button id="btn" type="submit" disabled={loading}>
              {loading ? (
                <>
                  <i className="fas fa-spinner fa-spin" style={{ marginRight: 8 }}></i>
                  Entrando...
                </>
              ) : (
                <>
                  <i className="fas fa-sign-in-alt" style={{ marginRight: 8 }}></i>
                  Entrar
                </>
              )}
            </button>

            {msg && (
              <div className={`msg ${msg.type}`} style={{ display: "block" }}>
                {msg.text}
              </div>
            )}

            <div className="mini">
              <a className="link" onClick={handleClearSession} style={{ cursor: "pointer" }}>
                <i className="fas fa-trash-alt" style={{ marginRight: 4 }}></i>
                Limpar sessão
              </a>
            </div>
          </form>
        </div>
      </div>

      <Footer variant="login" />
    </>
  );
}
