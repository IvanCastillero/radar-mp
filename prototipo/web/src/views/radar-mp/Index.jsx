import React, { useCallback, useEffect, useState } from "react";
import { useHistory, useLocation } from "react-router-dom";
import { Spin, Tabs } from "antd";
import { getMe } from "api/services/radar-mp.service.js";
import LoadError from "components/radar-mp/LoadError.jsx";
import ModuleHeader from "components/radar-mp/ModuleHeader.jsx";
import NoAccessView from "components/Shared/NoAccessView.jsx";
import ClientsTab from "views/radar-mp/ClientsTab.jsx";
import CostSummarySection from "views/radar-mp/CostSummarySection.jsx";
import ProposalsTab from "views/radar-mp/ProposalsTab.jsx";
import SummaryTab from "views/radar-mp/SummaryTab.jsx";
import {
  STATUS, TAB_ALIASES, TAB_KEYS, TAB_TITLES, TEXTS, buildSearch, getErrorMessage,
} from "views/radar-mp/helpers.js";
import "views/radar-mp/radar-mp.css";

const ROLE_SDL = "SDL";
const AVAILABLE_TABS = [TAB_KEYS.CLIENTS, TAB_KEYS.PROPOSALS, TAB_KEYS.SUMMARY];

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
  const hasSessionData = classifiedIds.size > 0 || costActivityIds.size > 0;

  useEffect(() => {
    let isMounted = true;
    setStatus(STATUS.LOADING);
    getMe()
      .then((me) => {
        if (isMounted) {
          setStatus(me.role === ROLE_SDL ? STATUS.READY : STATUS.DENIED);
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

  // Clasificaciones, calificaciones y ajustes viven solo en memoria: se pide confirmación
  // antes de cerrar o recargar.
  useEffect(() => {
    if (!hasSessionData) {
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

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  const rawTab = new URLSearchParams(location.search).get("tab");
  // «costo» (versión 3) abre «Propuestas y costo» sin reescribir la URL (CA-12).
  const tabParam = Object.prototype.hasOwnProperty.call(TAB_ALIASES, rawTab) ? TAB_ALIASES[rawTab] : rawTab;
  const activeTab = AVAILABLE_TABS.includes(tabParam) ? tabParam : TAB_KEYS.CLIENTS;

  const changeTab = (key) => history.push({ search: buildSearch(key) });

  if (status === STATUS.LOADING) {
    return (
      <div className="radar-mp-root">
        <ModuleHeader />
        <div className="radar-mp-state">
          <Spin tip={TEXTS.loading} />
        </div>
      </div>
    );
  }
  if (status === STATUS.ERROR) {
    return (
      <div className="radar-mp-root">
        <ModuleHeader />
        <LoadError message={getErrorMessage(error)} onRetry={retry} />
      </div>
    );
  }
  if (status === STATUS.DENIED) {
    return (
      <div className="radar-mp-root">
        <ModuleHeader />
        <NoAccessView title={TEXTS.noAccessTitle} description={TEXTS.noAccessDescription} />
      </div>
    );
  }

  return (
    <div className="radar-mp-root">
      <ModuleHeader />
      {/* destroyInactiveTabPane: al volver a una pestaña se recarga su lista. */}
      <Tabs activeKey={activeTab} onChange={changeTab} destroyInactiveTabPane className="radar-mp-tabs">
        <Tabs.TabPane tab={TAB_TITLES[TAB_KEYS.CLIENTS]} key={TAB_KEYS.CLIENTS}>
          <ClientsTab />
        </Tabs.TabPane>
        <Tabs.TabPane tab={TAB_TITLES[TAB_KEYS.PROPOSALS]} key={TAB_KEYS.PROPOSALS}>
          <ProposalsTab
            onClassificationSaved={handleClassificationSaved}
            onCostRowSaved={handleCostRowSaved}
          />
        </Tabs.TabPane>
        <Tabs.TabPane tab={TAB_TITLES[TAB_KEYS.SUMMARY]} key={TAB_KEYS.SUMMARY}>
          <SummaryTab />
          <CostSummarySection />
        </Tabs.TabPane>
      </Tabs>
    </div>
  );
}

export default Index;
