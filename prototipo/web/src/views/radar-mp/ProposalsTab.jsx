import React, { useCallback, useEffect, useState } from "react";
import { useHistory, useLocation } from "react-router-dom";
import PropTypes from "prop-types";
import { Button, Popover, Radio, Select, Spin, Table, Tag, notification } from "antd";
import {
  getClients,
  getCostAssumptions,
  getCostEstimates,
  getRecommendations,
  saveCostAdjustment,
  saveCostRating,
  trackEvent,
} from "api/services/radar-mp.service.js";
import LoadError from "components/radar-mp/LoadError.jsx";
import AssumptionsTableModal from "components/radar-mp/cost/AssumptionsTableModal.jsx";
import CostAssumptionsDrawer from "components/radar-mp/cost/CostAssumptionsDrawer.jsx";
import CostCell from "components/radar-mp/cost/CostCell.jsx";
import CostRatingSelect from "components/radar-mp/cost/CostRatingSelect.jsx";
import ClassificationSelect from "components/radar-mp/recommendations/ClassificationSelect.jsx";
import PriorityTag from "components/radar-mp/recommendations/PriorityTag.jsx";
import SearchProposalsButton from "components/radar-mp/recommendations/SearchProposalsButton.jsx";
import { ASSUMPTION_KEYS, formatPair } from "helpers/radar-mp/calculate-cost.js";
import {
  ASSUMPTION_UNITS, PRIORITIES, STATUS, TAB_KEYS, TEXTS, buildSearch, filterAndSortRows, formatSource, getErrorMessage,
  getSdlParam, normalizeSearchText,
} from "views/radar-mp/helpers.js";
import { useLoadState } from "views/radar-mp/use-load-state.js";

const TEXT = TEXTS.proposals;
const COST_TEXT = TEXTS.cost;
const FILTER_TEXT = TEXT.filters;

const priorityModifier = (priority) => (PRIORITIES[priority] ? PRIORITIES[priority].cssModifier : "neutral");

const samePair = (a, b) => (a === null || b === null ? a === b : a[0] === b[0] && a[1] === b[1]);
// Par por par en el orden de ASSUMPTION_KEYS: el orden de las claves del objeto no importa.
const sameAssumptions = (a, b) => ASSUMPTION_KEYS.every((key) => samePair(a[key], b[key]));

/**
 * Columna «Propuesta»: posición, prioridad y razón, «Nueva», texto, riesgo, fuentes y la fuente más reciente (CA-08, D-V42).
 * React escapa el texto: un <b> o un <script> se ve literal.
 */
function renderProposal(row) {
  const { recommendation } = row;
  return (
    <div>
      <div className="radar-mp-proposal-head">
        <span className="radar-mp-proposal-position">{TEXT.position(row.position)}</span>
        <PriorityTag priority={row.priority} />
        <span className="radar-mp-risk">{row.priorityReason}</span>
      </div>
      <div className="radar-mp-rec-text">
        {recommendation.isNew && <Tag className="radar-mp-tag radar-mp-tag--new">{TEXT.newTag}</Tag>}
        {row.text}
      </div>
      <div className={`radar-mp-risk-box radar-mp-risk-box--${priorityModifier(row.priority)}`}>{row.risk}</div>
      <div className="radar-mp-sources">{TEXT.sources(recommendation.sources.map(formatSource).join(", "))}</div>
      {recommendation.latestSourceDate && (
        <div className="radar-mp-sources">{TEXT.latestSource(recommendation.latestSourceDate)}</div>
      )}
    </div>
  );
}

/** Columna «Si no se actúa»: costo para el cliente, línea de GBM, categoría y ajuste (CA-C03). */
function renderNoAction(row, onAdjust) {
  if (row.notApplicable) {
    return <div className="radar-mp-cost-category">{COST_TEXT.notApplicable}</div>;
  }
  if (!row.estimate) {
    return <div className="radar-mp-cost-category">{COST_TEXT.noCategory}</div>;
  }
  return (
    <div>
      <CostCell cost={row.estimate.clientCost} failure={row.estimate.failure} gbmCost={row.estimate.gbmCost} />
      <div className="radar-mp-cost-category">{COST_TEXT.category(row.categoryLabel)}</div>
      <div className="radar-mp-cost-actions">
        <Button type="link" className="radar-mp-cost-link" onClick={() => onAdjust(row.id)}>
          {COST_TEXT.adjust}
        </Button>
        {row.adjustedFields.length > 0 && (
          <Tag className="radar-mp-tag radar-mp-cost-adjusted">{COST_TEXT.adjustedRow}</Tag>
        )}
      </div>
    </div>
  );
}

/** Columna «Tu evaluación»: las dos preguntas, una encima de la otra (CA-C22). */
function renderEvaluation(row, { onClassificationSaved, onRatingSaved }) {
  return (
    <div className="radar-mp-evaluation">
      <div className="radar-mp-evaluation__question">
        <span className="radar-mp-evaluation__label">{TEXT.questions.classification}</span>
        <ClassificationSelect recommendation={row.recommendation} onSaved={onClassificationSaved} />
      </div>
      <div className="radar-mp-evaluation__question">
        <span className="radar-mp-evaluation__label">{TEXT.questions.costRating}</span>
        <CostRatingSelect
          recommendationId={row.id}
          rating={row.rating}
          disabled={!row.estimate}
          onSave={saveCostRating}
          onSaved={onRatingSaved}
        />
      </div>
    </div>
  );
}

/**
 * Ancho fijo de cada columna, en px (D-C29). La tabla se desplaza de lado cuando la tarjeta es
 * más angosta que la suma, en lugar de encimar el texto de una celda sobre la siguiente.
 */
export const COLUMN_WIDTHS = { proposal: 280, product: 160, noAction: 240, action: 200, evaluation: 220 };
const TABLE_SCROLL_X = Object.values(COLUMN_WIDTHS).reduce((sum, width) => sum + width, 0);

// Sin columna «Balance» desde la 5.4 (D-C30): la proporción queda solo en el panel de ajuste.
function buildColumns(handlers) {
  return [
    {
      title: TEXT.columns.proposal,
      key: "proposal",
      width: COLUMN_WIDTHS.proposal,
      render: (_, row) => renderProposal(row),
    },
    {
      title: TEXT.columns.product,
      key: "product",
      width: COLUMN_WIDTHS.product,
      render: (_, row) => row.recommendation.product || TEXT.noProduct,
    },
    {
      title: TEXT.columns.noAction,
      key: "noAction",
      width: COLUMN_WIDTHS.noAction,
      render: (_, row) => renderNoAction(row, handlers.onAdjust),
    },
    {
      title: TEXT.columns.action,
      key: "action",
      width: COLUMN_WIDTHS.action,
      render: (_, row) => (row.estimate ? <CostCell cost={row.estimate.actionCost} /> : null),
    },
    {
      title: TEXT.columns.evaluation,
      key: "evaluation",
      width: COLUMN_WIDTHS.evaluation,
      render: (_, row) => renderEvaluation(row, handlers),
    },
  ];
}

/**
 * Pestaña «Propuestas y costo»: une la lista de propuestas (F01) con la calculadora del costo de
 * no actuar (F02). Por fila, el SDL contesta «¿Qué harías?» y «¿El costo es creíble?».
 * El cliente viene de ?client= y el panel de ajuste abierto, de ?rec=.
 * @component
 * @example
 * <ProposalsTab filters={filters} onFiltersChange={handleFiltersChange} onClassificationSaved={handleClassification} onCostRowSaved={handleCost} />
 * @param {object} props
 * @param {{ priority: string, sort: string, product: string }} props.filters Filtros vigentes; viven en `Index` (D-V40).
 * @param {function(object): void} props.onFiltersChange Recibe solo los filtros que cambian, por ejemplo `{ sort: "newest" }`.
 * @param {function(object): void} [props.onClassificationSaved] Recibe la propuesta tras clasificarla.
 * @param {function(object): void} [props.onCostRowSaved] Recibe la fila tras guardar un ajuste o una calificación.
 */
function ProposalsTab({ filters, onFiltersChange, onClassificationSaved, onCostRowSaved }) {
  const history = useHistory();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const clientParam = params.get("client");
  const recParam = params.get("rec");
  const sdl = getSdlParam(location.search);
  const [tableVisible, setTableVisible] = useState(false);
  // Filas de costo actualizadas en esta visita (por id); reemplazan a las de la carga.
  const [savedCostRows, setSavedCostRows] = useState({});

  const loadData = useCallback(async () => {
    const [clients, assumptionsTable] = await Promise.all([getClients(), getCostAssumptions()]);
    const known = clients.find((client) => client.id === clientParam);
    // Sin ?client= o con un id que no está en la lista, se usa el primero por nombre.
    const clientId = known ? known.id : (clients[0] && clients[0].id) || null;
    if (!clientId) {
      return { clients, assumptionsTable, clientId, proposals: null, costs: null };
    }
    const [proposals, costs] = await Promise.all([getRecommendations(clientId), getCostEstimates(clientId)]);
    return { clients, assumptionsTable, clientId, proposals, costs };
  }, [clientParam]);

  const { status, data, error, reload } = useLoadState(loadData);

  useEffect(() => {
    setSavedCostRows({});
  }, [data]);

  // Un evento por cliente mostrado: depende del id y no de data, para no repetirlo en cada render.
  const shownClientId = data ? data.clientId : null;
  useEffect(() => {
    if (shownClientId) {
      trackEvent("client_opened", { clientId: shownClientId });
    }
  }, [shownClientId]);

  // D-V48: si el producto elegido no existe en el cliente mostrado, el filtro vuelve a «all» sin evento.
  const currentProduct = filters.product;
  useEffect(() => {
    if (currentProduct === "all" || !data || !data.proposals) {
      return;
    }
    if (!data.proposals.recommendations.some((item) => item.product === currentProduct)) {
      onFiltersChange({ product: "all" });
    }
  }, [data, currentProduct, onFiltersChange]);

  const keepCostRow = useCallback((row) => {
    setSavedCostRows((previous) => ({ ...previous, [row.id]: row }));
    if (onCostRowSaved) {
      onCostRowSaved(row);
    }
  }, [onCostRowSaved]);

  const clientId = data ? data.clientId : null;
  const openAdjust = useCallback((id) => {
    // replace: «Atrás» no debe reabrir el panel (CA-C11).
    history.replace({ search: buildSearch(TAB_KEYS.PROPOSALS, clientId, id, sdl) });
  }, [history, clientId, sdl]);

  if (status === STATUS.LOADING) {
    return (
      <div className="radar-mp-state">
        <Spin tip={TEXTS.loading} />
      </div>
    );
  }
  if (status === STATUS.ERROR) {
    return <LoadError message={getErrorMessage(error)} onRetry={reload} />;
  }

  // Las dos listas tienen el mismo orden y la misma posición; se unen por id (sección C4.2).
  const proposalsById = new Map((data.proposals ? data.proposals.recommendations : []).map((item) => [item.id, item]));
  const rows = (data.costs ? data.costs.recommendations : [])
    .filter((row) => proposalsById.has(row.id))
    .map((row) => ({ ...(savedCostRows[row.id] || row), recommendation: proposalsById.get(row.id) }));
  const visibleRows = filterAndSortRows(rows, filters);
  const current = data.clients.find((client) => client.id === data.clientId);
  const clientName = current ? current.name : "";
  const hourlyCost = data.costs ? data.costs.hourlyCost : null;
  const openRow = rows.find((row) => row.id === recParam && row.estimate);
  // D-V48: los productos son los de las propuestas del cliente mostrado, sin repetir y por nombre.
  const productNames = Array.from(new Set(rows.map((row) => row.recommendation.product).filter(Boolean)))
    .sort((a, b) => a.localeCompare(b, "es"));
  const hasProductFilter = filters.product !== "all";
  const hasPriorityFilter = filters.priority !== "all";
  const clearFilters = () => onFiltersChange({ product: "all", priority: "all" });
  let emptyText = TEXT.empty;
  if (rows.length > 0 && hasProductFilter) {
    emptyText = (
      <div>
        <p>{TEXT.emptyFilters}</p>
        <Button onClick={clearFilters}>{FILTER_TEXT.clear}</Button>
      </div>
    );
  } else if (rows.length > 0 && hasPriorityFilter) {
    emptyText = TEXT.emptyPriority(filters.priority);
  }

  const goToClient = (id) => history.push({ search: buildSearch(TAB_KEYS.PROPOSALS, id, undefined, sdl) });

  // D-V43: elegir el mismo valor otra vez no cambia nada ni registra nada.
  const changeFilter = (filter, value) => {
    if (value !== filters[filter]) {
      trackEvent("filter_changed", { tab: TAB_KEYS.PROPOSALS, filter, value });
      onFiltersChange({ [filter]: value });
    }
  };

  // D-V49: el evento dice solo si hay un producto elegido, nunca su nombre.
  const changeProduct = (product) => {
    if (product !== filters.product) {
      trackEvent("filter_changed", { tab: TAB_KEYS.PROPOSALS, filter: "product", value: product === "all" ? "all" : "selected" });
      onFiltersChange({ product });
    }
  };

  const closeAdjust = async (assumptions) => {
    history.replace({ search: buildSearch(TAB_KEYS.PROPOSALS, data.clientId, undefined, sdl) });
    if (sameAssumptions(assumptions, openRow.assumptions)) {
      return;
    }
    try {
      keepCostRow(await saveCostAdjustment(openRow.id, assumptions));
    } catch (saveError) {
      notification.error({
        message: (saveError && saveError.apiMessage) || COST_TEXT.drawer.saveError,
        className: "radar-mp-overlay",
      });
    }
  };

  const columns = buildColumns({ onAdjust: openAdjust, onClassificationSaved, onRatingSaved: keepCostRow });

  return (
    <section className="radar-mp-card">
      <h2>{TEXT.title(clientName)}</h2>
      <p className="radar-mp-subtitle">{TEXT.subtitle}</p>
      {/* radar-mp-toolbar se conserva junto a la clase de la barra: las pruebas de las versiones anteriores la usan. */}
      <div className="radar-mp-toolbar radar-mp-filter-bar">
        <label className="radar-mp-filter-field radar-mp-filter-field--client">
          <span className="radar-mp-filter-label">{TEXT.clientLabel}</span>
          <Select
            showSearch
            value={data.clientId || undefined}
            onChange={goToClient}
            filterOption={(input, option) => normalizeSearchText(option.props.children).includes(normalizeSearchText(input))}
            dropdownClassName="radar-mp-overlay"
            style={{ minWidth: 200 }}
            aria-label={TEXT.clientLabel}
          >
            {data.clients.map((client) => (
              <Select.Option key={client.id} value={client.id}>
                {client.name}
              </Select.Option>
            ))}
          </Select>
        </label>
        {productNames.length > 0 && (
          <label className="radar-mp-filter-field radar-mp-filter-field--product">
            <span className="radar-mp-filter-label">{FILTER_TEXT.productLabel}</span>
            <Select
              showSearch
              value={filters.product}
              onChange={changeProduct}
              filterOption={(input, option) => normalizeSearchText(option.props.children).includes(normalizeSearchText(input))}
              dropdownClassName="radar-mp-overlay"
              style={{ minWidth: 200 }}
              aria-label={FILTER_TEXT.productLabel}
            >
              <Select.Option value="all">{FILTER_TEXT.allProducts}</Select.Option>
              {productNames.map((name) => (
                <Select.Option key={name} value={name}>{name}</Select.Option>
              ))}
            </Select>
          </label>
        )}
        <div className="radar-mp-filter-field radar-mp-filter-field--priority" role="group" aria-labelledby="radar-mp-priority-label">
          <span className="radar-mp-filter-label" id="radar-mp-priority-label">{FILTER_TEXT.priorityLabel}</span>
          <Radio.Group value={filters.priority} onChange={(event) => changeFilter("priority", event.target.value)}>
            {Object.entries(FILTER_TEXT.priorityOptions).map(([value, label]) => (
              <Radio.Button key={value} value={value}>{label}</Radio.Button>
            ))}
          </Radio.Group>
        </div>
        <label className="radar-mp-filter-field radar-mp-filter-field--sort">
          <span className="radar-mp-filter-label">{FILTER_TEXT.sortLabel}</span>
          <Select
            value={filters.sort}
            onChange={(value) => changeFilter("sort", value)}
            dropdownClassName="radar-mp-overlay"
            style={{ minWidth: 200 }}
            aria-label={FILTER_TEXT.sortLabel}
          >
            {Object.entries(FILTER_TEXT.sortOptions).map(([value, label]) => (
              <Select.Option key={value} value={value}>{label}</Select.Option>
            ))}
          </Select>
        </label>
        {data.proposals && (
          <Popover
            content={<p className="radar-mp-criterion-text">{data.proposals.criterion}</p>}
            trigger="click"
            overlayClassName="radar-mp-overlay"
          >
            <Button type="link" className="radar-mp-cost-link">{TEXT.criterionLink}</Button>
          </Popover>
        )}
      </div>
      {data.clientId && (
        <SearchProposalsButton
          key={data.clientId}
          clientId={data.clientId}
          clientName={clientName}
          lastSearchAt={data.proposals ? data.proposals.lastSearchAt : null}
          onSearched={reload}
        />
      )}
      <p className="radar-mp-cost-notice">
        {`${COST_TEXT.notice} `}
        <Button type="link" className="radar-mp-cost-link" onClick={() => setTableVisible(true)}>
          {COST_TEXT.viewTable}
        </Button>
        {" · "}
        <Popover
          content={(
            <ol className="radar-mp-cost-guide">
              {COST_TEXT.howToReadPoints.map((point) => <li key={point}>{point}</li>)}
            </ol>
          )}
          title={COST_TEXT.howToRead}
          trigger="click"
          placement="bottomLeft"
          overlayClassName="radar-mp-overlay"
        >
          <Button type="link" className="radar-mp-cost-link">{COST_TEXT.howToRead}</Button>
        </Popover>
      </p>
      {data.costs && (
        <p className={hourlyCost ? "radar-mp-subtitle" : "radar-mp-cost-warning"}>
          {hourlyCost
            ? COST_TEXT.hourlyCost(formatPair(hourlyCost, ASSUMPTION_UNITS.hourlyCost))
            : COST_TEXT.hourlyCostMissing}
        </p>
      )}
      <Table
        rowKey="id"
        rowClassName={(row) => `radar-mp-row radar-mp-row--${priorityModifier(row.priority)}`}
        columns={columns}
        dataSource={visibleRows}
        // La paginación solo reparte la lista en páginas; no la recorta.
        pagination={{ pageSize: 10, showTotal: TEXT.total }}
        // En pantallas angostas la tabla se desplaza de lado en vez de cortar «Tu evaluación».
        scroll={{ x: TABLE_SCROLL_X }}
        locale={{ emptyText }}
      />
      <AssumptionsTableModal
        visible={tableVisible}
        table={data.assumptionsTable}
        onClose={() => setTableVisible(false)}
      />
      {openRow && <CostAssumptionsDrawer key={openRow.id} row={openRow} onClose={closeAdjust} />}
    </section>
  );
}

ProposalsTab.propTypes = {
  filters: PropTypes.shape({ priority: PropTypes.string, sort: PropTypes.string, product: PropTypes.string }).isRequired,
  onFiltersChange: PropTypes.func.isRequired,
  onClassificationSaved: PropTypes.func,
  onCostRowSaved: PropTypes.func,
};

ProposalsTab.defaultProps = {
  onClassificationSaved: undefined,
  onCostRowSaved: undefined,
};

export default ProposalsTab;
