import React from "react";
import { Link, useLocation } from "react-router-dom";
import PropTypes from "prop-types";
import { Button, Input, Select, Spin, Table } from "antd";
import { getClients, trackEvent } from "api/services/radar-mp.service.js";
import LoadError from "components/radar-mp/LoadError.jsx";
import {
  COUNTRIES, DEFAULT_FILTERS, STATUS, TAB_KEYS, TEXTS, buildSearch, filterClients, formatSearchDate, getErrorMessage,
  getSdlParam,
} from "views/radar-mp/helpers.js";
import { useLoadState } from "views/radar-mp/use-load-state.js";

const COLUMN_TEXTS = TEXTS.clients.columns;
const FILTER_TEXTS = TEXTS.clients.filters;
const SEARCH_MAX_LENGTH = 60;

// El enlace de cada fila conserva el código del SDL (CA-V05), por eso las columnas se arman con él.
const buildColumns = (sdl) => [
  { title: COLUMN_TEXTS.name, dataIndex: "name", key: "name" },
  {
    title: COLUMN_TEXTS.country,
    key: "country",
    render: (_, client) => COUNTRIES[client.country] || TEXTS.clients.noCountry,
  },
  { title: COLUMN_TEXTS.segment, dataIndex: "segment", key: "segment" },
  { title: COLUMN_TEXTS.recommendationCount, dataIndex: "recommendationCount", key: "recommendationCount" },
  { title: COLUMN_TEXTS.highPriorityCount, dataIndex: "highPriorityCount", key: "highPriorityCount" },
  { title: COLUMN_TEXTS.newCount, dataIndex: "newCount", key: "newCount" },
  { title: COLUMN_TEXTS.pendingCount, dataIndex: "pendingCount", key: "pendingCount" },
  { title: COLUMN_TEXTS.lastSearchAt, key: "lastSearchAt", render: (_, client) => formatSearchDate(client.lastSearchAt) },
  {
    title: COLUMN_TEXTS.action,
    key: "action",
    render: (_, client) => (
      <Link to={buildSearch(TAB_KEYS.PROPOSALS, client.id, undefined, sdl)}>{TEXTS.clients.viewProposals}</Link>
    ),
  },
];

/**
 * Pestaña «Mis clientes»: barra de búsqueda y país, y tabla de clientes con enlace a sus propuestas.
 * Los filtros viven en `Index` (D-V40) para conservarse al cambiar de pestaña.
 * @component
 * @example
 * <ClientsTab filters={filters} onFiltersChange={handleFiltersChange} />
 * @param {object} props
 * @param {{ name: string, country: string }} props.filters Filtros vigentes.
 * @param {function(object): void} props.onFiltersChange Recibe solo los filtros que cambian, por ejemplo `{ country: "PA" }`.
 */
function ClientsTab({ filters, onFiltersChange }) {
  const location = useLocation();
  const { status, data, error, reload } = useLoadState(getClients);

  // D-V43: el nombre solo registra el paso de vacío a texto y de texto a vacío; nunca lo escrito.
  const changeName = (name) => {
    if ((filters.name === "") !== (name === "")) {
      trackEvent("filter_changed", { tab: TAB_KEYS.CLIENTS, filter: "name", value: name === "" ? "empty" : "text" });
    }
    onFiltersChange({ name });
  };

  const changeCountry = (country) => {
    if (country !== filters.country) {
      trackEvent("filter_changed", { tab: TAB_KEYS.CLIENTS, filter: "country", value: country });
      onFiltersChange({ country });
    }
  };

  const clearFilters = () => {
    changeName(DEFAULT_FILTERS.name);
    changeCountry(DEFAULT_FILTERS.country);
  };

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

  // Solo los países que tienen los clientes del conjunto, por nombre.
  const countryCodes = Array.from(new Set(data.map((client) => client.country).filter((code) => COUNTRIES[code])))
    .sort((a, b) => COUNTRIES[a].localeCompare(COUNTRIES[b], "es"));
  const visibleClients = filterClients(data, filters);
  const emptyText = data.length > 0 ? (
    <div>
      <p>{FILTER_TEXTS.noMatches}</p>
      <Button onClick={clearFilters}>{FILTER_TEXTS.clear}</Button>
    </div>
  ) : TEXTS.clients.empty;

  return (
    <section className="radar-mp-card">
      <h2>{TEXTS.clients.title}</h2>
      <p className="radar-mp-subtitle">{TEXTS.clients.subtitle}</p>
      {data.length > 0 && (
        <div className="radar-mp-filter-bar">
          <div className="radar-mp-filter-field">
            <label className="radar-mp-filter-label" htmlFor="radar-mp-client-search">{FILTER_TEXTS.searchLabel}</label>
            <Input
              id="radar-mp-client-search"
              allowClear
              maxLength={SEARCH_MAX_LENGTH}
              placeholder={FILTER_TEXTS.searchPlaceholder}
              value={filters.name}
              onChange={(event) => changeName(event.target.value)}
            />
          </div>
          {countryCodes.length > 0 && (
            <label className="radar-mp-filter-field">
              <span className="radar-mp-filter-label">{FILTER_TEXTS.countryLabel}</span>
              <Select
                value={filters.country}
                onChange={changeCountry}
                dropdownClassName="radar-mp-overlay"
                aria-label={FILTER_TEXTS.countryLabel}
              >
                <Select.Option value="all">{FILTER_TEXTS.allCountries}</Select.Option>
                {countryCodes.map((code) => (
                  <Select.Option key={code} value={code}>{COUNTRIES[code]}</Select.Option>
                ))}
              </Select>
            </label>
          )}
        </div>
      )}
      <Table
        rowKey="id"
        columns={buildColumns(getSdlParam(location.search))}
        dataSource={visibleClients}
        pagination={{ pageSize: 10 }}
        locale={{ emptyText }}
      />
    </section>
  );
}

ClientsTab.propTypes = {
  filters: PropTypes.shape({ name: PropTypes.string, country: PropTypes.string }).isRequired,
  onFiltersChange: PropTypes.func.isRequired,
};

export default ClientsTab;
