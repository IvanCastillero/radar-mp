import React from "react";
import { BrowserRouter, Redirect, Route, Switch } from "react-router-dom";
import RadarMpIndex from "views/radar-mp/Index.jsx";

/** Prefijo de ruta del layout del Hub. */
export const BASE_ROUTE = "/main";
const RADAR_MP_PATH = `${BASE_ROUTE}/radar-mp`;

/**
 * Enrutador del prototipo: la ruta del módulo y la redirección de «/» a ella.
 * @component
 */
function App() {
  return (
    <BrowserRouter>
      <Switch>
        <Route path={RADAR_MP_PATH} component={RadarMpIndex} />
        <Redirect exact from="/" to={RADAR_MP_PATH} />
      </Switch>
    </BrowserRouter>
  );
}

export default App;
