import React, { useCallback, useEffect, useRef, useState } from "react";
import { useHistory, useLocation } from "react-router-dom";
import { Spin, Tabs } from "antd";
import { initClarity } from "api/services/clarity.js";
import { getMe, isBackendEnabled, trackEvent } from "api/services/radar-mp.service.js";
import FictitiousDataBanner from "components/radar-mp/FictitiousDataBanner.jsx";
import LoadError from "components/radar-mp/LoadError.jsx";
import ModuleHeader from "components/radar-mp/ModuleHeader.jsx";
import InvalidLinkView from "components/Shared/InvalidLinkView.jsx";
import NoAccessView from "components/Shared/NoAccessView.jsx";
import ClientsTab from "views/radar-mp/ClientsTab.jsx";
import CostSummarySection from "views/radar-mp/CostSummarySection.jsx";
import ProposalsTab from "views/radar-mp/ProposalsTab.jsx";
import SummaryTab from "views/radar-mp/SummaryTab.jsx";
import {
  DEFAULT_FILTERS, STATUS, TAB_ALIASES, TAB_KEYS, TAB_TITLES, TEXTS, buildSearch, getErrorMessage, getSdlParam,
} from "views/radar-mp/helpers.js";
import "views/radar-mp/radar-mp.css";

const ROLE_SDL = "SDL";
const AVAILABLE_TABS = [TAB_KEYS.CLIENTS, TAB_KEYS.PROPOSALS, TAB_KEYS.SUMMARY];

// Un getMe sin linkStatus (demo, session) cuenta como enlace válido.
function resolveStatus(me) {
  if (me.linkStatus === "invalid") {
    return STATUS.INVALID_LINK;
  }
  return me.role === ROLE_SDL ? STATUS.READY : STATUS.DENIED;
}

/**
 * Vista raíz del módulo Radar MP: resuelve el rol con getMe() antes de cualquier
 * otra llamada y muestra las pestañas, con la activa en ?tab=.
 * @component
 * @example
 * <Route path="/main/radar-mp" component={Index} />
 */
function Index() {
  const history = useHistory();
  const location = useLocation();
  const [status, setStatus] = useState(STATUS.LOADING);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  // Ids clasificadas en esta sesión. Vive aquí y no en los componentes para que
  // ninguno lea el almacén de datos simulados: ProposalsTab avisa por callback.
  const [classifiedIds, setClassifiedIds] = useState(() => new Set());
  // Propuestas con calificación o ajuste de costo en esta sesión (ProposalsTab avisa por callback).
  const [costActivityIds, setCostActivityIds] = useState(() => new Set());
  // D-V40: los filtros viven aquí para conservarse al cambiar de pestaña y de cliente. No van en la
  // URL ni en el almacenamiento: al recargar vuelven a los valores por defecto.
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const hasSessionData = classifiedIds.size > 0 || costActivityIds.size > 0;
  // site_opened se registra una sola vez por carga de la vista, aunque getMe se repita con «Reintentar».
  const siteOpenedRef = useRef(false);

  // D-V55: Clarity se carga una vez al montar y antes de site_opened; sin VITE_CLARITY_ID no hace nada.
  useEffect(() => {
    initClarity();
  }, []);

  useEffect(() => {
    let isMounted = true;
    setStatus(STATUS.LOADING);
    getMe()
      .then((me) => {
        if (isMounted) {
          setStatus(resolveStatus(me));
          if (me.linkStatus !== "invalid" && !siteOpenedRef.current) {
            siteOpenedRef.current = true;
            trackEvent("site_opened");
          }
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError(err);
          setStatus(STATUS.ERROR);
        }
      });
    return () => {
      isMounted = false;
    };
  }, [attempt]);

  // Sin backend, clasificaciones, calificaciones y ajustes viven solo en memoria: se pide
  // confirmación antes de cerrar o recargar. Con backend ya se guardaron solos (D-V11).
  useEffect(() => {
    if (!hasSessionData || isBackendEnabled()) {
      return undefined;
    }
    const confirmLeave = (event) => {
      event.preventDefault();
      // Algunos navegadores exigen asignar returnValue para mostrar el aviso.
      // eslint-disable-next-line no-param-reassign
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", confirmLeave);
    return () => window.removeEventListener("beforeunload", confirmLeave);
  }, [hasSessionData]);

  const handleClassificationSaved = useCallback((updated) => {
    setClassifiedIds((previous) => {
      const next = new Set(previous);
      if (updated.classification === "pending") {
        next.delete(updated.id);
      } else {
        next.add(updated.id);
      }
      return next;
    });
  }, []);

  const handleCostRowSaved = useCallback((row) => {
    setCostActivityIds((previous) => {
      const next = new Set(previous);
      if (row.rating === "pending" && row.adjustedFields.length === 0) {
        next.delete(row.id);
      } else {
        next.add(row.id);
      }
      return next;
    });
  }, []);

  // Cada pestaña avisa solo de los filtros que cambia; se mezclan con los vigentes.
  const handleFiltersChange = useCallback((changes) => {
    setFilters((previous) => ({ ...previous, ...changes }));
  }, []);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  const rawTab = new URLSearchParams(location.search).get("tab");
  // «costo» (versión 3) abre «Propuestas y costo» sin reescribir la URL (CA-12).
  const tabParam = Object.prototype.hasOwnProperty.call(TAB_ALIASES, rawTab) ? TAB_ALIASES[rawTab] : rawTab;
  const activeTab = AVAILABLE_TABS.includes(tabParam) ? tabParam : TAB_KEYS.CLIENTS;

  const changeTab = (key) => {
    trackEvent("tab_changed", { tab: key });
    history.push({ search: buildSearch(key, undefined, undefined, getSdlParam(location.search)) });
  };

  let content;
  if (status === STATUS.LOADING) {
    content = (
      <div className="radar-mp-state">
        <Spin tip={TEXTS.loading} />
      </div>
    );
  } else if (status === STATUS.ERROR) {
    content = <LoadError message={getErrorMessage(error)} onRetry={retry} />;
  } else if (status === STATUS.INVALID_LINK) {
    content = <InvalidLinkView />;
  } else if (status === STATUS.DENIED) {
    content = <NoAccessView title={TEXTS.noAccessTitle} description={TEXTS.noAccessDescription} />;
  } else {
    content = (
      /* destroyInactiveTabPane: al volver a una pestaña se recarga su lista. */
      <Tabs activeKey={activeTab} onChange={changeTab} destroyInactiveTabPane className="radar-mp-tabs">
        <Tabs.TabPane tab={TAB_TITLES[TAB_KEYS.CLIENTS]} key={TAB_KEYS.CLIENTS}>
          <ClientsTab filters={filters} onFiltersChange={handleFiltersChange} />
        </Tabs.TabPane>
        <Tabs.TabPane tab={TAB_TITLES[TAB_KEYS.PROPOSALS]} key={TAB_KEYS.PROPOSALS}>
          <ProposalsTab
            filters={filters}
            onFiltersChange={handleFiltersChange}
            onClassificationSaved={handleClassificationSaved}
            onCostRowSaved={handleCostRowSaved}
          />
        </Tabs.TabPane>
        <Tabs.TabPane tab={TAB_TITLES[TAB_KEYS.SUMMARY]} key={TAB_KEYS.SUMMARY}>
          <SummaryTab />
          <CostSummarySection />
        </Tabs.TabPane>
      </Tabs>
    );
  }

  // La franja va fuera de cualquier rama: debe verse en todos los estados (CA-V01).
  return (
    <div className="radar-mp-root">
      <FictitiousDataBanner />
      <ModuleHeader />
      {content}
    </div>
  );
}

export default Index;
