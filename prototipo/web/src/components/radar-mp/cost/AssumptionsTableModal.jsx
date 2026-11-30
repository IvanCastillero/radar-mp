import React from "react";
import PropTypes from "prop-types";
import { Button, Modal, Table } from "antd";
import { CATEGORY_ASSUMPTION_KEYS, formatPair } from "helpers/radar-mp/calculate-cost.js";
import { ASSUMPTION_UNITS, TEXTS } from "views/radar-mp/helpers.js";

const TEXT = TEXTS.cost.table;

const COLUMNS = [
  { title: TEXT.columns.label, dataIndex: "label", key: "label" },
  {
    // Qué cubre cada categoría (D-C26); el texto vive en helpers.js, no en los datos.
    title: TEXT.columns.description,
    key: "description",
    width: 280,
    render: (_, category) => TEXTS.cost.categoryDescriptions[category.key] || "",
  },
  ...CATEGORY_ASSUMPTION_KEYS.map((key) => ({
    title: TEXT.columns[key],
    key,
    render: (_, category) => formatPair(category[key], ASSUMPTION_UNITS[key]),
  })),
];

/**
 * Tabla de supuestos por categoría, de solo lectura y marcada como provisional. Cada valor lleva
 * su unidad (CA-C24); la tabla dice qué cubre cada categoría y qué significa cada columna (CA-C30).
 * @component
 * @example
 * <AssumptionsTableModal visible table={assumptions} onClose={close} />
 * @param {object} props
 * @param {boolean} props.visible Si el modal está abierto.
 * @param {{ globals: object, categories: object[] }} props.table Resultado de getCostAssumptions.
 * @param {function(): void} props.onClose Cierra el modal.
 */
function AssumptionsTableModal({ visible, table, onClose }) {
  return (
    <Modal
      className="radar-mp-overlay"
      title={TEXT.title}
      visible={visible}
      width={1200}
      onCancel={onClose}
      footer={<Button onClick={onClose}>{TEXT.close}</Button>}
    >
      <p>{TEXT.text}</p>
      <p className="radar-mp-subtitle">
        {TEXT.globals(
          formatPair(table.globals.offHoursRate, ASSUMPTION_UNITS.offHoursRate),
          formatPair(table.globals.actionRate, ASSUMPTION_UNITS.actionRate),
        )}
      </p>
      <Table rowKey="key" columns={COLUMNS} dataSource={table.categories} pagination={false} size="small" />
      <h4 className="radar-mp-cost-meaning-title">{TEXT.meaningTitle}</h4>
      <dl className="radar-mp-cost-meaning">
        {CATEGORY_ASSUMPTION_KEYS.map((key) => (
          <React.Fragment key={key}>
            <dt>{TEXT.columns[key]}</dt>
            <dd>{TEXTS.cost.assumptionHelp[key]}</dd>
          </React.Fragment>
        ))}
      </dl>
    </Modal>
  );
}

AssumptionsTableModal.propTypes = {
  visible: PropTypes.bool.isRequired,
  table: PropTypes.shape({
    globals: PropTypes.shape({
      offHoursRate: PropTypes.arrayOf(PropTypes.number).isRequired,
      actionRate: PropTypes.arrayOf(PropTypes.number).isRequired,
    }).isRequired,
    categories: PropTypes.arrayOf(PropTypes.object).isRequired,
  }).isRequired,
  onClose: PropTypes.func.isRequired,
};

export default AssumptionsTableModal;
