import React from "react";
import PropTypes from "prop-types";
import { formatApproxUsd, formatBetweenUsd } from "helpers/radar-mp/calculate-cost.js";
import { TEXTS } from "views/radar-mp/helpers.js";

const TEXT = TEXTS.cost;
const costShape = PropTypes.shape({
  low: PropTypes.number.isRequired,
  central: PropTypes.number.isRequired,
  high: PropTypes.number.isRequired,
});

/**
 * Un costo como lo ve el SDL: el valor central como cifra principal y el rango en texto pequeño
 * (D-C16). Opcionalmente, la línea interna del costo para GBM, que no se suma (D-C17).
 * Sin costo (falta el costo por hora del cliente) muestra el aviso en lugar de un monto.
 * @component
 * @example
 * <CostCell cost={estimate.clientCost} gbmCost={estimate.gbmCost} />
 * @param {object} props
 * @param {{ low: number, central: number, high: number }|null} props.cost Costo a mostrar; null si falta el dato.
 * @param {{ low: number, central: number, high: number }} [props.gbmCost] Si viene, se agrega la línea de GBM.
 */
function CostCell({ cost, gbmCost }) {
  return (
    <div className="radar-mp-cost-cell">
      {cost ? (
        <>
          <div className="radar-mp-cost-total">{formatApproxUsd(cost.central)}</div>
          <div className="radar-mp-cost-part">{formatBetweenUsd(cost)}</div>
        </>
      ) : (
        <div className="radar-mp-cost-warning">{TEXT.clientCostMissing}</div>
      )}
      {gbmCost && <div className="radar-mp-cost-part">{TEXT.gbmLine(formatApproxUsd(gbmCost.central))}</div>}
    </div>
  );
}

CostCell.propTypes = {
  cost: costShape,
  gbmCost: costShape,
};

CostCell.defaultProps = {
  cost: null,
  gbmCost: undefined,
};

export default CostCell;
