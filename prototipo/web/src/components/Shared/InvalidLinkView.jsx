import React from "react";
import { Result } from "antd";

/** Texto fijo de la spec (V4): no reproduce el código que llegó en la URL. */
const INVALID_LINK_TEXT = "Este enlace no es válido. Pide tu enlace a quien te invitó.";

/**
 * Vista de «enlace no válido»: el código del SDL falta, tiene otro formato o no tiene conjunto de datos.
 * No lleva pestañas ni acciones; el SDL debe pedir su enlace a quien lo invitó.
 * @component
 * @example
 * <InvalidLinkView />
 */
function InvalidLinkView() {
  return <Result status="warning" title={INVALID_LINK_TEXT} />;
}

export default InvalidLinkView;
