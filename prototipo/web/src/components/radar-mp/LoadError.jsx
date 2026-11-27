import React from "react";
import PropTypes from "prop-types";
import { Alert, Button } from "antd";
import { TEXTS } from "views/radar-mp/helpers.js";

/**
 * Aviso de error de carga con el botón «Reintentar».
 * @component
 * @example
 * <LoadError message="No se pudo cargar la información." onRetry={reload} />
 * @param {object} props
 * @param {string} props.message Texto (apiMessage del service).
 * @param {function(): void} props.onRetry Repite la última carga.
 */
function LoadError({ message, onRetry }) {
  return (
    <div className="radar-mp-state">
      <Alert type="error" role="alert" message={message} showIcon />
      <Button type="primary" onClick={onRetry} style={{ marginTop: 16 }}>
        {TEXTS.retry}
      </Button>
    </div>
  );
}

LoadError.propTypes = {
  message: PropTypes.string.isRequired,
  onRetry: PropTypes.func.isRequired,
};

export default LoadError;
