import React from "react";
import PropTypes from "prop-types";
import { formatApproxPercent, formatApproxUsd, formatScenarioUsd } from "helpers/radar-mp/calculate-cost.js";
import { TEXTS } from "views/radar-mp/helpers.js";

const TEXT = TEXTS.cost;
const costShape = PropTypes.shape({
  low: PropTypes.number.isRequired,
  central: PropTypes.number.isRequired,
  high: PropTypes.number.isRequired,
});

/**
 * Un costo como lo ve el SDL: el valor central como cifra principal y, en texto pequeño, el
 * desglose de la falla (D-C24), los escenarios bajo y alto (D-C25) y la línea interna del costo
 * para GBM, que no se suma (D-C17). Sin costo (falta el costo por hora del cliente) muestra el
 * aviso en lugar de un monto, y del desglose solo la probabilidad.
 * @component
 * @example
 * <CostCell cost={estimate.clientCost} failure={estimate.failure} gbmCost={estimate.gbmCost} />
 * @param {object} props
 * @param {{ low: number, central: number, high: number }|null} props.cost Costo a mostrar; null si falta el dato.
 * @param {{ probability: object, impact: (object|null) }} [props.failure] Si viene, se agrega el desglose.
 * @param {{ low: number, central: number, high: number }} [props.gbmCost] Si viene, se agrega la línea de GBM.
 */
function CostCell({ cost, failure, gbmCost }) {
  const failureLine = failure && TEXT.failureLine(
    formatApproxPercent(failure.probability.central),
    failure.impact ? formatApproxUsd(failure.impact.central) : null,
  );
  return (
    <div className="radar-mp-cost-cell">
      {cost
        ? <div className="radar-mp-cost-total">{formatApproxUsd(cost.central)}</div>
        : <div className="radar-mp-cost-warning">{TEXT.clientCostMissing}</div>}
      {failureLine && <div className="radar-mp-cost-part">{failureLine}</div>}
      {cost && <div className="radar-mp-cost-part">{formatScenarioUsd(cost)}</div>}
      {gbmCost && <div className="radar-mp-cost-part">{TEXT.gbmLine(formatApproxUsd(gbmCost.central))}</div>}
    </div>
  );
}

CostCell.propTypes = {
  cost: costShape,
  failure: PropTypes.shape({
    probability: costShape.isRequired,
    impact: costShape,
  }),
  gbmCost: costShape,
};

CostCell.defaultProps = {
  cost: null,
  failure: undefined,
  gbmCost: undefined,
};

export default CostCell;
