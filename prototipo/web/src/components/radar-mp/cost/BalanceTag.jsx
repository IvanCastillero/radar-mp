import React from "react";
import PropTypes from "prop-types";
import { Tag, Tooltip } from "antd";
import { BALANCES, formatApproxUsd, formatRatio } from "helpers/radar-mp/calculate-cost.js";
import { TEXTS } from "views/radar-mp/helpers.js";

const TEXT = TEXTS.cost;

// Tono de cada balance con las clases de prioridad del v2: alto, neutro y bajo.
const TONES = {
  [BALANCES.NO_ACTION_HIGHER]: "high",
  [BALANCES.SIMILAR]: "neutral",
  [BALANCES.ACTION_HIGHER]: "low",
  [BALANCES.CLIENT_COST_MISSING]: "neutral",
};

/**
 * Balance entre el costo para el cliente si no se actúa y el costo de actuar (D-C18), con un
 * Tooltip que explica el cálculo. Se abre con el cursor o con el foco del teclado.
 * @component
 * @example
 * <BalanceTag estimate={row.estimate} />
 * @param {object} props
 * @param {object} props.estimate Resultado de calculateCost (balance, clientCost y actionCost).
 */
function BalanceTag({ estimate }) {
  const { balance, clientCost, actionCost, failure } = estimate;
  const ratio = balance.ratio === null ? null : formatRatio(balance.ratio);
  const label = balance.kind === BALANCES.NO_ACTION_HIGHER
    ? TEXT.balances.noActionHigher(ratio)
    : TEXT.balances[balance.kind];
  const explanation = balance.kind === BALANCES.CLIENT_COST_MISSING
    ? TEXT.balanceTooltipMissing
    : TEXT.balanceTooltip(
      formatApproxUsd(clientCost.central),
      formatApproxUsd(actionCost.central),
      ratio,
      formatApproxUsd(failure.impact.central),
    );

  return (
    <Tooltip title={explanation} trigger={["hover", "focus"]} overlayClassName="radar-mp-overlay">
      <Tag tabIndex={0} className={`radar-mp-tag radar-mp-tag--${TONES[balance.kind]} radar-mp-cost-balance`}>
        {label}
      </Tag>
    </Tooltip>
  );
}

BalanceTag.propTypes = {
  estimate: PropTypes.shape({
    balance: PropTypes.shape({
      kind: PropTypes.oneOf(Object.values(BALANCES)).isRequired,
      ratio: PropTypes.number,
    }).isRequired,
    clientCost: PropTypes.shape({ central: PropTypes.number.isRequired }),
    actionCost: PropTypes.shape({ central: PropTypes.number.isRequired }).isRequired,
    failure: PropTypes.shape({ impact: PropTypes.shape({ central: PropTypes.number.isRequired }) }).isRequired,
  }).isRequired,
};

export default BalanceTag;
