import React, { useCallback, useEffect } from "react";
import PropTypes from "prop-types";
import { Drawer, Spin, Table } from "antd";
import { getServices, trackEvent } from "api/services/radar-mp.service.js";
import LoadError from "components/radar-mp/LoadError.jsx";
import { STATUS, TEXTS, formatServiceSource, getErrorMessage } from "views/radar-mp/helpers.js";
import { useLoadState } from "views/radar-mp/use-load-state.js";

const TEXT = TEXTS.services;

const COLUMNS = [
  { title: TEXT.columns.product, dataIndex: "product", key: "product" },
  { title: TEXT.columns.version, dataIndex: "version", key: "version" },
  { title: TEXT.columns.updatedAt, dataIndex: "updatedAt", key: "updatedAt" },
  { title: TEXT.columns.source, key: "source", render: (_, service) => formatServiceSource(service.source) },
];

/**
 * Panel lateral de solo lectura con la versión actual de cada producto de un cliente (D-V50).
 * Se monta al abrirse y se desmonta al cerrarse; quien lo abre devuelve el foco a su botón.
 * @component
 * @example
 * <ServicesDrawer clientId="c1" clientName="Cliente Alfa" onClose={closeDrawer} />
 * @param {object} props
 * @param {string} props.clientId Cliente cuyos servicios se consultan.
 * @param {string} props.clientName Nombre para el título.
 * @param {function(): void} props.onClose Se llama con el botón de cierre, Esc o clic fuera.
 */
function ServicesDrawer({ clientId, clientName, onClose }) {
  const loader = useCallback(() => getServices(clientId), [clientId]);
  const { status, data, error, reload } = useLoadState(loader);

  // D-V53: un evento por apertura, aunque se reintente la carga.
  useEffect(() => {
    trackEvent("services_opened", { clientId });
  }, [clientId]);

  let content = <Spin tip={TEXTS.loading} />;
  if (status === STATUS.ERROR) {
    content = <LoadError message={getErrorMessage(error)} onRetry={reload} />;
  } else if (status === STATUS.READY) {
    content = (
      <Table
        rowKey="product"
        columns={COLUMNS}
        dataSource={data.services}
        pagination={false}
        locale={{ emptyText: TEXT.empty }}
      />
    );
  }

  return (
    <Drawer
      className="radar-mp-overlay radar-mp-services-drawer"
      title={TEXT.title(clientName)}
      visible
      width={640}
      placement="right"
      onClose={onClose}
    >
      <p className="radar-mp-subtitle">{TEXT.subtitle}</p>
      <div className="radar-mp-services-body">{content}</div>
    </Drawer>
  );
}

ServicesDrawer.propTypes = {
  clientId: PropTypes.string.isRequired,
  clientName: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default ServicesDrawer;
