import { useEffect, useRef } from "react";
import { IMAGES } from "@/utils/constants";
import "@/styles/dashboard.css";

export default function DashboardAereo() {
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    const loadScript = (src: string): Promise<void> =>
      new Promise((resolve, reject) => {
        if (document.querySelector(`script[src="${src}"]`)) {
          resolve();
          return;
        }
        const s = document.createElement("script");
        s.src = src;
        s.onload = () => resolve();
        s.onerror = reject;
        document.head.appendChild(s);
      });

    const loadLegacy = async () => {
      await loadScript("https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js");
      await loadScript("https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js");
      const script = document.createElement("script");
      script.src = "/legacy/dashboard_aereo.js";
      document.body.appendChild(script);
    };

    loadLegacy();

    return () => {
      if ((window as any).Chart?.instances) {
        Object.values((window as any).Chart.instances).forEach((c: any) => c?.destroy?.());
      }
    };
  }, []);

  return (
    <>
      <div className="app">
        {/* Top bar */}
        <header className="topbar">
          <div className="brand">
            <div>
              <h1>Dashboard Aéreo <span className="sub" id="clienteLabel">Cliente</span></h1>
            </div>
          </div>

          <div className="controls">
            <div className="pill">
              <label htmlFor="produtoSelect">Produto</label>
              <select id="produtoSelect">
                <option value="Geral">Geral</option>
                <option value="Aéreo">Aéreo</option>
                <option value="Hotel">Hotel</option>
                <option value="Diversos">Diversos</option>
                <option value="Locacao">Locação</option>
              </select>
            </div>

            <div className="groupLabel" id="emissaoTitle">Data de emissão</div>

            <div className="pill">
              <label htmlFor="dtIni">De</label>
              <input type="date" id="dtIni" />
            </div>

            <div className="pill">
              <label htmlFor="dtFim">Até</label>
              <input type="date" id="dtFim" />
            </div>

            <div className="pill">
              <label htmlFor="yearSelect">Ano</label>
              <select id="yearSelect">
                <option value="all">Geral</option>
              </select>
            </div>

            <div className="pill">
              <label htmlFor="monthSelect">Mês</label>
              <select id="monthSelect">
                <option value="all">Geral</option>
              </select>
            </div>

            <div className="scopeTabs" id="scopeTabs">
              <button data-scope="Geral" className="active">
                <i className="fas fa-globe"></i>
                Geral
              </button>
              <button data-scope="nacional">
                <i className="fas fa-map-marker-alt"></i>
                Nacional
              </button>
              <button data-scope="internacional">
                <i className="fas fa-plane"></i>
                Internacional
              </button>
            </div>

            <button className="logoutBtn" id="exportExcelBtn" title="Exportar Excel">
              <i className="fas fa-file-excel"></i>
              Exportar Excel
            </button>
            <button className="logoutBtn" id="selectColumnsBtn" title="Selecionar colunas">
              <i className="fas fa-list-check"></i>
              Selecionar colunas
            </button>

            <button className="adminBtn hidden" id="adminBtn" title="Painel Administrativo">
              <i className="fas fa-user-shield"></i>
              Administração
            </button>

            <button className="logoutBtn" id="logoutBtn">
              <i className="fas fa-sign-out-alt"></i>
              Sair
            </button>
          </div>
        </header>

        {/* Filtros ADM */}
        <div className="filterRow hidden" id="adminFilters">
          <div className="pill">
            <label htmlFor="grupoClienteSelect">Grupo cliente</label>
            <select id="grupoClienteSelect">
              <option value="all">Geral</option>
            </select>
          </div>
          <div className="pill">
            <label htmlFor="clienteSelect">Cliente</label>
            <select id="clienteSelect">
              <option value="all">Geral</option>
            </select>
          </div>
          <button className="applyBtn" id="applyAdminFiltersBtn">
            <i className="fas fa-filter"></i>
            Aplicar ADM
          </button>
        </div>

        {/* Filtros adicionais */}
        <div className="filterRow" id="extraFilters">
          <div className="pill">
            <label htmlFor="checkIn">Check-in</label>
            <input type="date" id="checkIn" />
          </div>
          <div className="pill">
            <label htmlFor="checkOut">Check-out</label>
            <input type="date" id="checkOut" />
          </div>
          <div className="pill grow">
            <label htmlFor="destinoContains">Destino contém</label>
            <input type="text" id="destinoContains" placeholder="ex.: GRU" />
          </div>
          <div className="pill grow">
            <label htmlFor="trechoContains">Trecho contém</label>
            <input type="text" id="trechoContains" placeholder="ex.: GRU/" />
          </div>
          <div className="pill hidden" id="grupoClienteFilterPill">
            <label htmlFor="grupoClienteFilter">Cliente do grupo</label>
            <select id="grupoClienteFilter">
              <option value="all">Geral</option>
            </select>
          </div>
          <div className="pill">
            <label htmlFor="centroCustoSelect">Centro de custo</label>
            <select id="centroCustoSelect">
              <option value="all">Geral</option>
            </select>
          </div>
          <button className="applyBtn" id="applyFiltersBtn">
            <i className="fas fa-filter"></i>
            Filtrar
          </button>
        </div>

        {/* KPIs */}
        <div className="grid">
          <div className="sectionTitle">
            <span>⚡ KPIs – <span id="scopeLabel">Geral</span></span>
          </div>
          <div className="kpiRow">
            <div className="kpi">
              <div className="label">Valor Total</div>
              <div className="value" id="kpiTarifa">—</div>
            </div>
            <div className="kpi">
              <div className="label">Bilhetes</div>
              <div className="value" id="kpiBilhetes">—</div>
            </div>
            <div className="kpi">
              <div className="label">Ticket Médio</div>
              <div className="value" id="kpiTicket">—</div>
            </div>
            <div className="kpi">
              <div className="label">Saving acordo</div>
              <div className="value" id="kpiSaving">—</div>
            </div>
          </div>
        </div>

        {/* Evolução */}
        <div className="grid">
          <div className="sectionTitle">
            <span>📈 Evolução – <span id="evolucaoScope">Geral</span></span>
          </div>
          <div className="panel">
            <div className="panelHeader">
              <h2 id="evolucaoTitle"><i className="fas fa-chart-line"></i>Valor por mês</h2>
              <div className="btnStack" data-toggle="evolucao">
                <button className="iconBtn active" data-mode="money" title="Valor"><i className="fas fa-dollar-sign"></i></button>
                <button className="iconBtn" data-mode="people" title="Bilhetes"><i className="fas fa-ticket"></i></button>
                <button className="iconBtn" data-mode="table" title="Tabela"><i className="fas fa-table"></i></button>
              </div>
            </div>
            <div className="panelBody">
              <div className="chartWrap" id="evolucaoChartWrap">
                <canvas id="chartEvolucao"></canvas>
              </div>
              <div className="tableWrap" id="evolucaoTableWrap" style={{ display: "none" }}>
                <table id="tableEvolucao">
                  <thead>
                    <tr><th>Mês</th><th>Tarifa</th><th>Bilhetes</th></tr>
                  </thead>
                  <tbody></tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* Destinos */}
        <div className="grid">
          <div className="sectionTitle">
            <span>🌎 Destinos – <span id="destinosScope">Geral</span></span>
          </div>
          <div className="panel">
            <div className="panelHeader">
              <h2 id="destinosTitle"><i className="fas fa-map-marked-alt"></i>Top 10 Destino (Tarifa)</h2>
            </div>
            <div className="panelBody">
              <div className="tableWrap">
                <table id="tableDestinos" className="rankTable">
                  <thead>
                    <tr>
                      <th>Destino</th>
                      <th>Valor</th>
                      <th>Tarifa Média</th>
                      <th>Bilhetes</th>
                      <th>Share %</th>
                      <th>Rep.</th>
                    </tr>
                  </thead>
                  <tbody></tbody>
                  <tfoot></tfoot>
                </table>
              </div>
              <div className="chartWrap chartSmall">
                <canvas id="chartDestinosShare"></canvas>
              </div>
            </div>
          </div>
        </div>

        {/* Trechos */}
        <div className="grid">
          <div className="sectionTitle">
            <span>🧭 Trechos – <span id="trechosScope">Geral</span></span>
          </div>
          <div className="splitGrid" id="trechosSplit">
            <div className="panel" id="trechosNacPanel">
              <div className="panelHeader">
                <h2><i className="fas fa-route"></i>Ranking de Trechos Nacionais (Top 20)</h2>
              </div>
              <div className="panelBody">
                <div className="tableWrap tall">
                  <table id="tableTrechosNac" className="rankTable">
                    <thead>
                      <tr>
                        <th>Trechos</th>
                        <th>Valor</th>
                        <th>Tarifa Média</th>
                        <th>Share %</th>
                        <th>Rep.</th>
                      </tr>
                    </thead>
                    <tbody></tbody>
                    <tfoot></tfoot>
                  </table>
                </div>
              </div>
            </div>
            <div className="panel" id="trechosIntPanel">
              <div className="panelHeader">
                <h2><i className="fas fa-route"></i>Ranking de Trechos Internacionais (Top 20)</h2>
              </div>
              <div className="panelBody">
                <div className="tableWrap tall">
                  <table id="tableTrechosInt" className="rankTable">
                    <thead>
                      <tr>
                        <th>Trechos</th>
                        <th>Valor</th>
                        <th>Tarifa Média</th>
                        <th>Share %</th>
                        <th>Rep.</th>
                      </tr>
                    </thead>
                    <tbody></tbody>
                    <tfoot></tfoot>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Antecedência */}
        <div className="grid">
          <div className="sectionTitle">
            <span>📅 Antecedência – <span id="antecedenciaScope">Geral</span></span>
          </div>
          <div className="splitGrid" id="antecedenciaSplit">
            <div className="panel" id="antNacPanel">
              <div className="panelHeader">
                <h2><i className="fas fa-clock"></i>Análise de Antecedência - Nacional</h2>
              </div>
              <div className="panelBody">
                <div className="chartWrap chartTall">
                  <canvas id="chartAntecedenciaNac"></canvas>
                </div>
                <div className="tableWrap">
                  <table id="tableAntecedenciaNac" className="rankTable">
                    <thead>
                      <tr>
                        <th>Antecedência</th>
                        <th>Volume</th>
                        <th>% Share</th>
                        <th>Tarifa Média</th>
                      </tr>
                    </thead>
                    <tbody></tbody>
                  </table>
                </div>
              </div>
            </div>
            <div className="panel" id="antIntPanel">
              <div className="panelHeader">
                <h2><i className="fas fa-clock"></i>Análise de Antecedência - Internacional</h2>
              </div>
              <div className="panelBody">
                <div className="chartWrap chartTall">
                  <canvas id="chartAntecedenciaInt"></canvas>
                </div>
                <div className="tableWrap">
                  <table id="tableAntecedenciaInt" className="rankTable">
                    <thead>
                      <tr>
                        <th>Antecedência</th>
                        <th>Volume</th>
                        <th>% Share</th>
                        <th>Tarifa Média</th>
                      </tr>
                    </thead>
                    <tbody></tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Cias Aéreas */}
        <div className="grid">
          <div className="sectionTitle">
            <span>✈️ Cias. Aéreas (ApelidoFornecedor) – <span id="ciasScope">Geral</span></span>
          </div>
          <div className="splitGrid" id="ciasSplit">
            <div className="panel" id="ciasNacPanel">
              <div className="panelHeader">
                <h2><i className="fas fa-plane-departure"></i>Ranking de Cias. Aéreas Nacionais (Top 10)</h2>
              </div>
              <div className="panelBody">
                <div className="tableWrap">
                  <table id="tableCiasNac" className="rankTable">
                    <thead>
                      <tr>
                        <th>Cia. Aérea</th>
                        <th>Valor</th>
                        <th>Tarifa Média</th>
                        <th>Share %</th>
                        <th>Rep.</th>
                      </tr>
                    </thead>
                    <tbody></tbody>
                    <tfoot></tfoot>
                  </table>
                </div>
                <div className="chartWrap chartSmall">
                  <canvas id="chartCiasNac"></canvas>
                </div>
              </div>
            </div>
            <div className="panel" id="ciasIntPanel">
              <div className="panelHeader">
                <h2><i className="fas fa-plane-arrival"></i>Ranking de Cias. Aéreas Internacionais (Top 10)</h2>
              </div>
              <div className="panelBody">
                <div className="tableWrap">
                  <table id="tableCiasInt" className="rankTable">
                    <thead>
                      <tr>
                        <th>Cia. Aérea</th>
                        <th>Valor</th>
                        <th>Tarifa Média</th>
                        <th>Share %</th>
                        <th>Rep.</th>
                      </tr>
                    </thead>
                    <tbody></tbody>
                    <tfoot></tfoot>
                  </table>
                </div>
                <div className="chartWrap chartSmall">
                  <canvas id="chartCiasInt"></canvas>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Centro de Custo */}
        <div className="grid">
          <div className="sectionTitle">
            <span>💼 Centro de Custo – <span id="centroScope">Geral</span></span>
          </div>
          <div className="panel">
            <div className="panelHeader">
              <h2><i className="fas fa-briefcase"></i>Centro de Custo (Total / Nacional / Internacional)</h2>
            </div>
            <div className="panelBody">
              <div className="tableWrap tall">
                <table id="tableCentroFull" className="rankTable">
                  <thead>
                    <tr>
                      <th rowSpan={2}>Centro de Custo</th>
                      <th colSpan={3}>Total</th>
                      <th colSpan={3} className="colNac">Nacional</th>
                      <th colSpan={3} className="colInt">Internacional</th>
                    </tr>
                    <tr>
                      <th>Total</th>
                      <th>Share %</th>
                      <th>Rep.</th>
                      <th className="colNac">Total</th>
                      <th className="colNac">% Total</th>
                      <th className="colNac">Tarifa Média</th>
                      <th className="colInt">Total</th>
                      <th className="colInt">% Total</th>
                      <th className="colInt">Tarifa Média</th>
                    </tr>
                  </thead>
                  <tbody></tbody>
                  <tfoot></tfoot>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* Top Clientes & Viajantes */}
        <div className="grid">
          <div className="sectionTitle">
            <span>🏢 Top Clientes &amp; 👤 Viajantes – <span id="reqPassScope">Geral</span></span>
          </div>
          <div className="splitGrid" id="reqPassSplit">
            <div className="panel">
              <div className="panelHeader">
                <h2><i className="fas fa-building"></i>Top Clientes (Total)</h2>
              </div>
              <div className="panelBody">
                <div className="tableWrap tall">
                  <table id="tableTopClientes" className="rankTable">
                    <thead>
                      <tr>
                        <th>Cliente</th>
                        <th>Valor</th>
                        <th>Tarifa Média</th>
                        <th>Bilhetes</th>
                        <th>Share %</th>
                        <th>Rep.</th>
                      </tr>
                    </thead>
                    <tbody></tbody>
                    <tfoot></tfoot>
                  </table>
                </div>
              </div>
            </div>
            <div className="panel">
              <div className="panelHeader">
                <h2><i className="fas fa-user"></i>Viajantes (Total)</h2>
              </div>
              <div className="panelBody">
                <div className="tableWrap tall">
                  <table id="tablePassageiro" className="rankTable">
                    <thead>
                      <tr>
                        <th>Passageiro</th>
                        <th>Valor</th>
                        <th>Tarifa Média</th>
                        <th>Bilhetes</th>
                        <th>Share %</th>
                        <th>Rep.</th>
                      </tr>
                    </thead>
                    <tbody></tbody>
                    <tfoot></tfoot>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Comparativo Tarifa Média */}
        <div className="grid">
          <div className="sectionTitle">
            <span>📊 Comparativo Tarifa Média – <span id="tarifaDiaSemanaScope">Geral</span></span>
          </div>
          <div className="splitGrid" id="tarifaSemanaSplit">
            <div className="panel">
              <div className="panelHeader">
                <h2><i className="fas fa-chart-bar"></i>Tarifa media por dia da semana (Cliente vs Geral)</h2>
              </div>
              <div className="panelBody">
                <div className="chartWrap">
                  <canvas id="chartTarifaDiaSemana"></canvas>
                </div>
                <div className="tableWrap">
                  <table id="tableTarifaDiaSemana" className="rankTable">
                    <thead>
                      <tr>
                        <th>Dia</th>
                        <th id="tarifaDiaSemanaClienteTh">Cliente</th>
                        <th>Geral</th>
                      </tr>
                    </thead>
                    <tbody></tbody>
                  </table>
                </div>
              </div>
            </div>
            <div className="panel">
              <div className="panelHeader">
                <h2><i className="fas fa-circle-notch"></i>Participacao por dia da semana (Qtd Bilhetes)</h2>
              </div>
              <div className="panelBody">
                <div className="chartWrap">
                  <canvas id="chartParticipacaoDiaSemana"></canvas>
                </div>
                <div className="tableWrap">
                  <table id="tableParticipacaoDiaSemana" className="rankTable">
                    <thead>
                      <tr>
                        <th>Dia</th>
                        <th>Qtd Bilhetes</th>
                        <th>% Particip.</th>
                      </tr>
                    </thead>
                    <tbody></tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal: mapear coluna */}
      <div className="modal hidden" id="fieldModal">
        <div className="modalCard">
          <div className="modalTitle">Coluna não encontrada</div>
          <div className="modalText" id="fieldModalText"></div>
          <label className="modalLabel" htmlFor="fieldSelect">Escolha o nome correto:</label>
          <select id="fieldSelect"></select>
          <div className="modalActions">
            <button className="modalBtn ghost" id="fieldCancelBtn">Cancelar</button>
            <button className="modalBtn" id="fieldOkBtn">Salvar</button>
          </div>
        </div>
      </div>

      {/* Modal: selecionar colunas */}
      <div className="modal hidden" id="columnsModal">
        <div className="modalCard columns-modal">
          <div className="modalTitle">Selecionar colunas do relatório</div>
          <div className="modalText">Escolha as colunas para exportar o relatório.</div>
          <div className="columns-toolbar">
            <input type="text" id="columnsSearch" placeholder="Buscar coluna..." />
            <div className="columns-actions">
              <button className="modalBtn ghost" id="columnsSelectAllBtn">Todos</button>
              <button className="modalBtn ghost" id="columnsSelectNoneBtn">Nenhum</button>
            </div>
          </div>
          <div className="columns-list" id="columnsList"></div>
          <div className="modalActions">
            <button className="modalBtn ghost" id="columnsCancelBtn">Cancelar</button>
            <button className="modalBtn" id="columnsExportBtn">Exportar relatório</button>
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
