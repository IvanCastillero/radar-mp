import { useCallback, useEffect, useState } from "react";
import { STATUS } from "views/radar-mp/helpers.js";

/**
 * Carga datos de una pestaña y expone los estados LOADING, READY y ERROR.
 * @param {function(): Promise<*>} loader Debe estar memorizada (useCallback): al cambiar, recarga.
 * @returns {{ status: string, data: *, error: *, reload: function(): void }}
 */
export function useLoadState(loader) {
  const [state, setState] = useState({ status: STATUS.LOADING, data: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isMounted = true;
    setState({ status: STATUS.LOADING, data: null, error: null });
    loader()
      .then((data) => {
        if (isMounted) {
          setState({ status: STATUS.READY, data, error: null });
        }
      })
      .catch((error) => {
        if (isMounted) {
          setState({ status: STATUS.ERROR, data: null, error });
        }
      });
    return () => {
      isMounted = false;
    };
  }, [loader, attempt]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  return { ...state, reload };
}
