import React, { useState } from "react";
import { Button, Spin, Table, notification } from "antd";
import { exportSessionSummary, getSessionSummary, isBackendEnabled } from "api/services/radar-mp.service.js";
import LoadError from "components/radar-mp/LoadError.jsx";
import { STATUS, TEXTS, getErrorMessage } from "views/radar-mp/helpers.js";
import { useLoadState } from "views/radar-mp/use-load-state.js";

const COLUMN_TEXTS = TEXTS.summary.columns;

const COLUMNS = [
  { title: COLUMN_TEXTS.clientName, dataIndex: "clientName", key: "clientName" },
  {
    title: COLUMN_TEXTS.classified,
    key: "classified",
    render: (_, row) => `${row.classifiedCount} de ${row.totalCount}`,
  },
  {
    // El porcentaje lo calcula el service para que coincida con el CSV.
    title: COLUMN_TEXTS.correct,
    key: "correct",
    render: (_, row) => (row.correctPercentage === null ? TEXTS.summary.noData : `${row.correctPercentage}%`),
  },
  { title: COLUMN_TEXTS.toClient, dataIndex: "toClientCount", key: "toClientCount" },
  { title: COLUMN_TEXTS.toSales, dataIndex: "toSalesCount", key: "toSalesCount" },
];

// Descarga por el service: createObjectURL, enlace con download y liberación de la URL.
// Nunca window.open, que no lleva el token en el MVP.
function downloadBlob(fileName, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  // Se libera en el siguiente ciclo: algunos navegadores cancelan la descarga si la URL
  // se revoca en el mismo ciclo del clic.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/**
 * Pestaña «Resumen de la sesión»: señales de ASM-01 por cliente y exportación a CSV.
 * @component
 * @example
 * <SummaryTab />
 */
function SummaryTab() {
  const { status, data, error, reload } = useLoadState(getSessionSummary);
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      const { fileName, blob } = await exportSessionSummary();
      downloadBlob(fileName, blob);
    } catch (exportError) {
      notification.error({
        message: (exportError && exportError.apiMessage) || TEXTS.summary.exportError,
        className: "radar-mp-overlay",
      });
    } finally {
      setExporting(false);
    }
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
  const hasClassified = data.some((row) => row.classifiedCount > 0);
  if (!hasClassified) {
    return <div className="radar-mp-state">{TEXTS.summary.empty}</div>;
  }
  return (
    <section className="radar-mp-card">
      <h2>{TEXTS.summary.title}</h2>
      <p className="radar-mp-subtitle">{isBackendEnabled() ? TEXTS.summary.subtitleSaved : TEXTS.summary.subtitle}</p>
      <Table rowKey="clientId" columns={COLUMNS} dataSource={data} pagination={{ pageSize: 10 }} />
      <div className="radar-mp-toolbar">
        <span className="radar-mp-subtitle">{TEXTS.summary.note}</span>
        {/* Con backend las respuestas ya se guardaron solas: no hay exportación (D-V11). */}
        {!isBackendEnabled() && (
          <Button type="primary" loading={exporting} onClick={handleExport}>
            {TEXTS.summary.export}
          </Button>
        )}
      </div>
    </section>
  );
}

export default SummaryTab;
