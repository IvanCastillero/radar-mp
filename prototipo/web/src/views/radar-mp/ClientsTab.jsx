import React from "react";
import { Link, useLocation } from "react-router-dom";
import { Spin, Table } from "antd";
import { getClients } from "api/services/radar-mp.service.js";
import LoadError from "components/radar-mp/LoadError.jsx";
import { STATUS, TAB_KEYS, TEXTS, buildSearch, formatSearchDate, getErrorMessage, getSdlParam } from "views/radar-mp/helpers.js";
import { useLoadState } from "views/radar-mp/use-load-state.js";

const COLUMN_TEXTS = TEXTS.clients.columns;

// El enlace de cada fila conserva el código del SDL (CA-V05), por eso las columnas se arman con él.
const buildColumns = (sdl) => [
  { title: COLUMN_TEXTS.name, dataIndex: "name", key: "name" },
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
 * Pestaña «Mis clientes»: tabla de clientes con enlace a sus propuestas.
 * @component
 * @example
 * <ClientsTab />
 */
function ClientsTab() {
  const location = useLocation();
  const { status, data, error, reload } = useLoadState(getClients);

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
  return (
    <section className="radar-mp-card">
      <h2>{TEXTS.clients.title}</h2>
      <p className="radar-mp-subtitle">{TEXTS.clients.subtitle}</p>
      <Table
        rowKey="id"
        columns={buildColumns(getSdlParam(location.search))}
        dataSource={data}
        pagination={{ pageSize: 10 }}
        locale={{ emptyText: TEXTS.clients.empty }}
      />
    </section>
  );
}

export default ClientsTab;
