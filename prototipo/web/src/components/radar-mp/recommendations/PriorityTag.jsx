import React from "react";
import PropTypes from "prop-types";
import { Tag } from "antd";
import { PRIORITIES } from "views/radar-mp/helpers.js";

/**
 * Etiqueta de prioridad (Alta, Media o Baja) con los tokens de marca.
 * @component
 * @example
 * <PriorityTag priority="high" />
 * @param {object} props
 * @param {string} props.priority "high", "medium" o "low".
 */
function PriorityTag({ priority }) {
  const config = PRIORITIES[priority];
  if (!config) {
    return null;
  }
  return <Tag className={`radar-mp-tag radar-mp-tag--${config.cssModifier}`}>{config.label}</Tag>;
}

PriorityTag.propTypes = {
  priority: PropTypes.string.isRequired,
};

export default PriorityTag;
