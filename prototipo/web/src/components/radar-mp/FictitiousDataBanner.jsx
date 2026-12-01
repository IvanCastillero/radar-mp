import React, { useEffect, useState } from "react";
import { Alert } from "antd";
import { TEXTS } from "views/radar-mp/helpers.js";

const NARROW_QUERY = "(max-width: 1023px)";

/**
 * Franja fija con el aviso de que todos los datos del sitio son ficticios.
 * Con menos de 1024 px de ancho agrega una segunda línea que recomienda usar computadora.
 * No se puede cerrar: debe verse en todos los estados de la vista.
 * @component
 * @example
 * <FictitiousDataBanner />
 */
function FictitiousDataBanner() {
  const [isNarrow, setIsNarrow] = useState(() => window.matchMedia(NARROW_QUERY).matches);

  useEffect(() => {
    const query = window.matchMedia(NARROW_QUERY);
    const handleChange = (event) => setIsNarrow(event.matches);
    setIsNarrow(query.matches);
    // addListener es la API antigua: se usa si el navegador no trae addEventListener.
    if (query.addEventListener) {
      query.addEventListener("change", handleChange);
      return () => query.removeEventListener("change", handleChange);
    }
    query.addListener(handleChange);
    return () => query.removeListener(handleChange);
  }, []);

  const message = (
    <>
      <div>{TEXTS.fictitiousBanner}</div>
      {isNarrow && <div>{TEXTS.desktopRecommended}</div>}
    </>
  );

  return (
    <Alert
      className="radar-mp-banner"
      type="warning"
      role="status"
      banner
      showIcon
      closable={false}
      message={message}
    />
  );
}

export default FictitiousDataBanner;
