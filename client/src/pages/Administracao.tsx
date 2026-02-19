import { useEffect, useRef } from "react";
import { IMAGES } from "@/utils/constants";
import "@/styles/administracao.css";

export default function Administracao() {
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    const script = document.createElement("script");
    script.src = "/legacy/administracao.js";
    document.body.appendChild(script);
  }, []);

  return (
    <>
      <div className="app">
        {/* Topbar */}
        <div className="topbar">
          <div className="brand">
            <div>
              <h1>Administração <span className="sub">Gestão de usuários</span></h1>
            </div>
          </div>

          <div className="controls">
            <button className="logoutBtn" id="goDashboardBtn" type="button">
              <i className="fas fa-chart-line"></i> Dashboard
            </button>
            <button className="logoutBtn" id="refreshBtn" type="button">
              <i className="fas fa-rotate"></i> Atualizar
            </button>

            <button className="theme-toggle" id="themeToggleBtn" type="button" title="Alternar tema">
              <i className="fas fa-moon theme-toggle-icon" id="themeToggleIcon"></i>
              <span className="theme-toggle-switch" aria-hidden="true"></span>
              <span className="theme-toggle-text" id="themeToggleText">Escuro</span>
            </button>
            <button className="logoutBtn" id="logoutBtn" type="button">
              <i className="fas fa-right-from-bracket"></i> Sair
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="filterRow">
          <div className="pill grow">
            <label htmlFor="clienteFilter"><i className="fas fa-building"></i>&nbsp;Cliente</label>
            <input id="clienteFilter" type="text" placeholder="Digite para filtrar por cliente..." list="clientesDatalist" />
            <datalist id="clientesDatalist"></datalist>
          </div>

          <div className="pill grow">
            <label htmlFor="emailSearch"><i className="fas fa-envelope"></i>&nbsp;E-mail</label>
            <input id="emailSearch" type="text" placeholder="Pesquisar por e-mail..." autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
          </div>

          <div className="pill">
            <label><i className="fas fa-users"></i>&nbsp;Total</label>
            <span className="pillValue" id="countLabel">0</span>
          </div>

          <button className="logoutBtn" id="newBtn" type="button">
            <i className="fas fa-plus"></i> Novo
          </button>
        </div>

        <div className="grid">
          <div className="panel">
            <div className="panelHeader">
              <h2><i className="fas fa-user-shield"></i> Usuários</h2>
              <div className="rightHint">
                <span className="pillHint" id="adminLabel">Logado: -</span>
              </div>
            </div>

            <div className="panelBody">
              <div id="msg" className="msg"></div>

              <div className="tableWrap">
                <table id="usersTable">
                  <thead>
                    <tr>
                      <th>Cliente</th>
                      <th>Grupo Empresarial</th>
                      <th>E-mail</th>
                      <th>Senha</th>
                      <th style={{ textAlign: "right" }}>Ações</th>
                    </tr>
                  </thead>
                  <tbody></tbody>
                </table>
              </div>

              <div id="emptyState" className="emptyState hidden">
                <i className="fas fa-circle-info"></i>
                Nenhum usuário encontrado para o filtro/pesquisa.
              </div>
            </div>
          </div>
        </div>

        {/* Modal (Create/Edit) */}
        <div id="userModal" className="modal hidden" role="dialog" aria-modal="true">
          <div className="modalCard">
            <div className="modalTitle">
              <i className="fas fa-user-gear"></i>
              <span id="modalTitle">Novo usuário</span>
            </div>
            <div className="modalText" id="modalText">Preencha os dados do usuário e clique em Salvar.</div>

            <div id="modalMsg" className="msg"></div>

            <div className="modalGrid">
              <div className="field">
                <label htmlFor="mCliente">Cliente (opcional)</label>
                <input id="mCliente" type="text" placeholder="Ex.: ACME" list="clientesDatalist" />
                <div className="miniHint">Se informar, escolha um cliente existente (NomeCliente).</div>
              </div>

              <div className="field">
                <label htmlFor="mGrupoCliente">Grupo Empresarial (opcional)</label>
                <input id="mGrupoCliente" type="text" placeholder="Ex.: Grupo X" list="gruposDatalist" />
                <datalist id="gruposDatalist"></datalist>
                <div className="miniHint">Se preenchido, deve existir em consumo_hotel (GrupoEmpresarial).</div>
              </div>

              <div className="field">
                <label htmlFor="mClienteCor">Cor do Cliente</label>
                <div className="colorRow">
                  <input id="mClienteCor" type="color" defaultValue="#094E67" />
                  <input id="mClienteCorHex" type="text" placeholder="#RRGGBB" maxLength={7} />
                </div>
                <div className="miniHint">Selecione ou digite a cor (HEX) do cliente.</div>
              </div>

              <div className="field">
                <label htmlFor="mGrupoCor">Cor do Grupo (opcional)</label>
                <div className="colorRow">
                  <input id="mGrupoCor" type="color" defaultValue="#094E67" />
                  <input id="mGrupoCorHex" type="text" placeholder="#RRGGBB" maxLength={7} />
                </div>
                <div className="miniHint">Se o grupo tiver cor, ela prevalece ao logar.</div>
              </div>

              <div className="field">
                <label htmlFor="mEmail">E-mail</label>
                <input id="mEmail" type="email" placeholder="email@dominio.com" />
              </div>

              <div className="field">
                <label htmlFor="mSenha">Senha</label>
                <div className="passwordWrap hasGen">
                  <input id="mSenha" type="password" placeholder="(obrigatório para novo usuário)" />
                  <button type="button" className="eyeBtn genBtn" id="genSenha" aria-label="Gerar senha aleatória (6 dígitos)" title="Gerar senha aleatória (6 dígitos)">
                    <i className="fas fa-dice"></i>
                  </button>
                  <button type="button" className="eyeBtn" id="toggleSenha" aria-label="Mostrar/Ocultar senha">
                    <i className="fas fa-eye"></i>
                  </button>
                </div>
                <div className="miniHint">
                  Em edição: deixe vazio para não alterar. Ou use o dado para gerar uma senha de 6 dígitos e clique em Salvar.
                </div>
              </div>
            </div>

            <div className="modalActions">
              <button className="modalBtn ghost" id="modalCancelBtn" type="button">
                <i className="fas fa-xmark"></i> Cancelar
              </button>
              <button className="modalBtn" id="modalSaveBtn" type="button">
                <i className="fas fa-floppy-disk"></i> Salvar
              </button>
            </div>
          </div>
        </div>

        {/* Confirm delete */}
        <div id="confirmModal" className="modal hidden" role="dialog" aria-modal="true">
          <div className="modalCard" style={{ width: "min(520px, 100%)" }}>
            <div className="modalTitle">
              <i className="fas fa-triangle-exclamation"></i>
              Confirmar exclusão
            </div>
            <div className="modalText" id="confirmText">Excluir usuário?</div>

            <div className="modalActions">
              <button className="modalBtn ghost" id="confirmCancelBtn" type="button">
                <i className="fas fa-xmark"></i> Cancelar
              </button>
              <button className="modalBtn danger" id="confirmOkBtn" type="button">
                <i className="fas fa-trash"></i> Excluir
              </button>
            </div>
          </div>
        </div>
      </div>

      <footer className="page-footer">
        <img className="footer-img footer-dark" src={IMAGES.footerDark} alt="Desenvolvido por Arbotech" />
        <img className="footer-img footer-light" src={IMAGES.footerLight} alt="Desenvolvido por Arbotech" />
      </footer>
    </>
  );
}
