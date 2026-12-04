import React from "react";
import { BrowserRouter, HashRouter, Redirect, Route, Switch } from "react-router-dom";
import RadarMpIndex from "views/radar-mp/Index.jsx";

/** Prefijo de ruta del layout del Hub. */
export const BASE_ROUTE = "/main";
const RADAR_MP_PATH = `${BASE_ROUTE}/radar-mp`;

// El HTML compartible se abre como archivo (file://), sin servidor: la ruta va en el hash.
const Router = import.meta.env.VITE_RADAR_ROUTER === "hash" ? HashRouter : BrowserRouter;

/**
 * Enrutador del prototipo: la ruta del módulo y la redirección de «/» a ella.
 * @component
 */
function App() {
  return (
    <Router>
      <Switch>
        <Route path={RADAR_MP_PATH} component={RadarMpIndex} />
        <Redirect exact from="/" to={RADAR_MP_PATH} />
      </Switch>
    </Router>
  );
}

export default App;
