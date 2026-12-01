import React, { useState } from "react";
import { Button, Spin, Table, notification } from "antd";
import { exportCostSummary, getCostSummary, isBackendEnabled } from "api/services/radar-mp.service.js";
import LoadError from "components/radar-mp/LoadError.jsx";
import { STATUS, TEXTS, getErrorMessage } from "views/radar-mp/helpers.js";
import { useLoadState } from "views/radar-mp/use-load-state.js";

const TEXT = TEXTS.cost.summary;
const COLUMN_TEXTS = TEXT.columns;
const TOTAL_KEY = "total";

// Los números vienen del service para que coincidan con el CSV; aquí solo se dan formato.
const COLUMNS = [
  { title: COLUMN_TEXTS.clientName, dataIndex: "clientName", key: "clientName" },
  {
    title: COLUMN_TEXTS.highRated,
    key: "highRated",
    render: (_, row) => TEXT.highRated(row.highRatedCount, row.highTotalCount),
  },
  {
    title: COLUMN_TEXTS.credibleWouldUse,
    key: "credibleWouldUse",
    render: (_, row) => (row.credibleWouldUsePercentage === null
      ? TEXT.noData
      : TEXT.credibleWouldUse(row.credibleWouldUseCount, row.credibleWouldUsePercentage)),
  },
  { title: COLUMN_TEXTS.credibleWouldNotUse, dataIndex: "credibleWouldNotUseCount", key: "credibleWouldNotUseCount" },
  { title: COLUMN_TEXTS.notCredible, dataIndex: "notCredibleCount", key: "notCredibleCount" },
  { title: COLUMN_TEXTS.adjusted, dataIndex: "adjustedCount", key: "adjustedCount" },
];

// Descarga por el service: createObjectURL, enlace con download y liberación diferida de la URL.
function downloadBlob(fileName, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  // Algunos navegadores cancelan la descarga si la URL se revoca en el mismo ciclo del clic.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/**
 * Sección «Calculadora del costo de no actuar» del resumen: señal de ASM-02 por cliente y en total,
 * y exportación de calificaciones, motivos y ajustes. Va debajo del resumen del v2.
 * @component
 * @example
 * <CostSummarySection />
 */
function CostSummarySection() {
  const { status, data, error, reload } = useLoadState(getCostSummary);
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      const { fileName, blob } = await exportCostSummary();
      downloadBlob(fileName, blob);
    } catch (exportError) {
      notification.error({
        message: (exportError && exportError.apiMessage) || TEXT.exportError,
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

  const hasActivity = data.total.highRatedCount > 0 || data.total.adjustedCount > 0;
  const rows = [
    ...data.clients.map((row) => ({ ...row, rowKey: row.clientId })),
    { ...data.total, clientName: TEXT.totalRow, rowKey: TOTAL_KEY },
  ];

  return (
    <section className="radar-mp-card radar-mp-cost-summary">
      <h2>{TEXT.title}</h2>
      <p className="radar-mp-subtitle">{TEXT.subtitle}</p>
      {hasActivity ? (
        <Table rowKey="rowKey" columns={COLUMNS} dataSource={rows} pagination={false} />
      ) : (
        <div className="radar-mp-state">{TEXT.empty}</div>
      )}
      {/* Con backend las respuestas ya se guardaron solas: no hay exportación (D-V11). */}
      {!isBackendEnabled() && (
        <div className="radar-mp-toolbar">
          <Button type="primary" loading={exporting} onClick={handleExport}>
            {TEXT.export}
          </Button>
        </div>
      )}
    </section>
  );
}

export default CostSummarySection;
