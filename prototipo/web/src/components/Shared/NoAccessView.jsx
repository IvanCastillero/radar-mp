import React from "react";
import PropTypes from "prop-types";
import { Result } from "antd";

/**
 * Vista de «sin acceso». Sustituye al componente compartido del Hub.
 * @component
 * @example
 * <NoAccessView title="No tiene acceso a este módulo" description="Solicítelo a su líder." />
 * @param {object} props
 * @param {string} props.title Título.
 * @param {string} props.description Explicación.
 */
function NoAccessView({ title, description }) {
  return <Result status="403" title={title} subTitle={description} />;
}

NoAccessView.propTypes = {
  title: PropTypes.string.isRequired,
  description: PropTypes.string.isRequired,
};

export default NoAccessView;
