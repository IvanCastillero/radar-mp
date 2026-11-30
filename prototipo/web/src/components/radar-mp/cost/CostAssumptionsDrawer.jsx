import React, { useState } from "react";
import PropTypes from "prop-types";
import { Button, Drawer, Form, InputNumber, Tag } from "antd";
import CostCell from "components/radar-mp/cost/CostCell.jsx";
import {
  ASSUMPTION_KEYS,
  calculateCost,
  formatApproxUsd,
  formatRatio,
  normalizeAssumptions,
  validateAssumptions,
} from "helpers/radar-mp/calculate-cost.js";
import { TEXTS } from "views/radar-mp/helpers.js";

const TEXT = TEXTS.cost.drawer;

const isBlank = (value) => value === null || value === undefined || value === "";
const blankToNull = (value) => (isBlank(value) ? null : value);

/**
 * Pasa los campos del formulario (<clave>Min y <clave>Max) a pares [min, max].
 * @param {Object<string, *>} values Valores de getFieldsValue.
 * @returns {Object<string, Array>}
 */
function toPairs(values) {
  const pairs = {};
  ASSUMPTION_KEYS.forEach((key) => {
    pairs[key] = [blankToNull(values[`${key}Min`]), blankToNull(values[`${key}Max`])];
  });
  return pairs;
}

/**
 * Pasa los supuestos a los campos del formulario.
 * @param {Object<string, (number[]|null)>} assumptions
 * @returns {Object<string, (number|undefined)>}
 */
function toFields(assumptions) {
  const fields = {};
  ASSUMPTION_KEYS.forEach((key) => {
    const pair = assumptions[key];
    fields[`${key}Min`] = pair ? pair[0] : undefined;
    fields[`${key}Max`] = pair ? pair[1] : undefined;
  });
  return fields;
}

function samePair(a, b) {
  const left = a && !isBlank(a[0]) && !isBlank(a[1]) ? a : null;
  if (left === null || b === null) {
    return left === b;
  }
  return left[0] === b[0] && left[1] === b[1];
}

/**
 * Filas del formulario: un supuesto por fila con su mínimo, su máximo, la marca «Ajustado»
 * y el mensaje de error debajo.
 * @component
 * @example
 * <AssumptionsForm initialAssumptions={row.assumptions} tableAssumptions={row.tableAssumptions} onReset={reset} />
 * @param {object} props
 * @param {object} props.initialAssumptions Valores efectivos al abrir.
 * @param {object} props.tableAssumptions Valores de la tabla, para marcar los ajustados y restablecer.
 * @param {function(object): void} props.onReset Recibe los valores de la tabla.
 * @param {object} props.form Inyectado por Form.create.
 */
function AssumptionsFormFields({ initialAssumptions, tableAssumptions, onReset, form }) {
  const { getFieldDecorator, getFieldsValue, setFieldsValue } = form;
  const initialFields = toFields(initialAssumptions);
  const currentPairs = toPairs({ ...initialFields, ...getFieldsValue() });
  const { errors } = validateAssumptions(currentPairs);

  const handleReset = () => {
    setFieldsValue(toFields(tableAssumptions));
    onReset(tableAssumptions);
  };

  return (
    <Form layout="vertical" className="radar-mp-cost-form">
      <div className="radar-mp-cost-form__head" aria-hidden="true">
        <span>{TEXT.columns.assumption}</span>
        <span>{TEXT.columns.min}</span>
        <span>{TEXT.columns.max}</span>
      </div>
      {ASSUMPTION_KEYS.map((key) => {
        const label = TEXT.fields[key];
        const max = key === "probability" ? 100 : undefined;
        const adjusted = !samePair(currentPairs[key], tableAssumptions[key]);
        return (
          <Form.Item
            key={key}
            className="radar-mp-cost-form__row"
            label={(
              <span>
                {label}
                {adjusted && <Tag className="radar-mp-tag radar-mp-cost-adjusted">{TEXT.adjustedField}</Tag>}
              </span>
            )}
            validateStatus={errors[key] ? "error" : ""}
            help={errors[key] || ""}
            extra={TEXTS.cost.assumptionHelp[key]}
          >
            <div className="radar-mp-cost-form__pair">
              {getFieldDecorator(`${key}Min`, { initialValue: initialFields[`${key}Min`] })(
                <InputNumber min={0} max={max} aria-label={`${label} ${TEXT.columns.min}`} />,
              )}
              {getFieldDecorator(`${key}Max`, { initialValue: initialFields[`${key}Max`] })(
                <InputNumber min={0} max={max} aria-label={`${label} ${TEXT.columns.max}`} />,
              )}
            </div>
          </Form.Item>
        );
      })}
      <Button onClick={handleReset}>{TEXT.reset}</Button>
    </Form>
  );
}

AssumptionsFormFields.propTypes = {
  initialAssumptions: PropTypes.object.isRequired,
  tableAssumptions: PropTypes.object.isRequired,
  onReset: PropTypes.func.isRequired,
  form: PropTypes.shape({
    getFieldDecorator: PropTypes.func.isRequired,
    getFieldsValue: PropTypes.func.isRequired,
    setFieldsValue: PropTypes.func.isRequired,
  }).isRequired,
};

// El recálculo ocurre en onValuesChange (D-C10): un valor válido actualiza el resultado
// al instante; uno inválido no se aplica y el resultado anterior se mantiene.
const AssumptionsForm = Form.create({
  name: "costAssumptions",
  onValuesChange: (props, changedValues, allValues) => props.onValidChange(allValues),
})(AssumptionsFormFields);

/**
 * Pérdida esperada ÷ inversión como dato neutro, sin palabras de veredicto (D-C30): el número y
 * una explicación, o por qué no se puede calcular. Solo se ve en este panel, nunca en la tabla.
 * @component
 * @example
 * <RatioNote estimate={calculateCost(assumptions)} />
 * @param {object} props
 * @param {object} props.estimate Resultado de calculateCost.
 */
function RatioNote({ estimate }) {
  const ratioText = TEXTS.cost.ratio;
  if (estimate.clientCostMissing) {
    return <span className="radar-mp-cost-part">{ratioText.clientCostMissing}</span>;
  }
  if (estimate.balance.ratio === null) {
    return <span className="radar-mp-cost-part">{ratioText.noInvestment}</span>;
  }
  const ratio = formatRatio(estimate.balance.ratio);
  return (
    <div className="radar-mp-cost-cell">
      <div className="radar-mp-cost-total">{ratio}</div>
      <div className="radar-mp-cost-part">
        {ratioText.explanation(ratio, formatApproxUsd(estimate.failure.impact.central))}
      </div>
    </div>
  );
}

RatioNote.propTypes = {
  estimate: PropTypes.shape({
    clientCostMissing: PropTypes.bool.isRequired,
    balance: PropTypes.shape({ ratio: PropTypes.number }).isRequired,
    failure: PropTypes.shape({ impact: PropTypes.shape({ central: PropTypes.number.isRequired }) }).isRequired,
  }).isRequired,
};

/**
 * Panel lateral para ajustar los nueve supuestos de una propuesta. Recalcula en pantalla con
 * calculateCost y, al cerrar, entrega los últimos valores válidos para que la vista los guarde.
 * @component
 * @example
 * <CostAssumptionsDrawer row={row} onClose={(assumptions) => save(row.id, assumptions)} />
 * @param {object} props
 * @param {object} props.row Fila de getCostEstimates (con assumptions y tableAssumptions).
 * @param {function(object): void} props.onClose Recibe los últimos supuestos válidos.
 */
function CostAssumptionsDrawer({ row, onClose }) {
  const [draft, setDraft] = useState(row.assumptions);
  const result = calculateCost(draft);

  const handleValidChange = (allValues) => {
    const pairs = toPairs({ ...toFields(draft), ...allValues });
    if (validateAssumptions(pairs).valid) {
      setDraft(normalizeAssumptions(pairs));
    }
  };

  return (
    <Drawer
      className="radar-mp-overlay"
      title={TEXT.title}
      visible
      width={480}
      placement="right"
      destroyOnClose
      onClose={() => onClose(draft)}
    >
      <p className="radar-mp-subtitle">{`${row.text} · ${row.categoryLabel}`}</p>
      <dl className="radar-mp-cost-result radar-mp-cost-result--stacked" aria-live="polite">
        <dt>{TEXT.result.noAction}</dt>
        <dd data-testid="drawer-no-action-cost">
          <CostCell cost={result.clientCost} failure={result.failure} gbmCost={result.gbmCost} />
        </dd>
        <dt>{TEXT.result.action}</dt>
        <dd data-testid="drawer-action-cost"><CostCell cost={result.actionCost} /></dd>
        <dt>{TEXT.result.ratio}</dt>
        <dd data-testid="drawer-ratio"><RatioNote estimate={result} /></dd>
      </dl>
      <AssumptionsForm
        initialAssumptions={row.assumptions}
        tableAssumptions={row.tableAssumptions}
        onValidChange={handleValidChange}
        onReset={(table) => setDraft(table)}
      />
      <p className="radar-mp-subtitle">{TEXT.note}</p>
      <Button type="primary" onClick={() => onClose(draft)}>{TEXT.close}</Button>
    </Drawer>
  );
}

CostAssumptionsDrawer.propTypes = {
  row: PropTypes.shape({
    text: PropTypes.string.isRequired,
    categoryLabel: PropTypes.string.isRequired,
    assumptions: PropTypes.object.isRequired,
    tableAssumptions: PropTypes.object.isRequired,
  }).isRequired,
  onClose: PropTypes.func.isRequired,
};

export default CostAssumptionsDrawer;
