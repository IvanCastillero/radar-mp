/** Error de service con el estado HTTP y un mensaje en español para mostrar. */
export class ServiceError extends Error {
  /**
   * @param {string} functionName Función del service que falló.
   * @param {number} status Estado HTTP.
   * @param {string} apiMessage Texto para el usuario; la vista nunca muestra error.message.
   * @param {string} [details] Detalle técnico (por ejemplo, el campo inválido); no se muestra en pantalla.
   */
  constructor(functionName, status, apiMessage, details) {
    super(`${functionName} falló con estado ${status}`);
    this.name = "ServiceError";
    this.status = status;
    this.apiMessage = apiMessage;
    this.details = details;
    /** true si la solicitud no obtuvo respuesta por una falla de red (no por tiempo agotado). */
    this.network = false;
  }
}
