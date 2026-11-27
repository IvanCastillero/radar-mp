import React from "react";
import gbmLogo from "assets/logos/gbm-logo-white.png";
import innovationStudioLogo from "assets/logos/innovation-studio-logo-black.png";
import { TEXTS } from "views/radar-mp/helpers.js";

/**
 * Encabezado del módulo con la marca GBM y la de Innovation Studio.
 * En el Hub este encabezado lo pone el layout; aquí existe porque el prototipo corre solo.
 * @component
 * @example
 * <ModuleHeader />
 */
function ModuleHeader() {
  return (
    <header className="radar-mp-header">
      <div className="radar-mp-header__brand">
        <img className="radar-mp-header__gbm" src={gbmLogo} alt="GBM" />
        <span className="radar-mp-header__divider" aria-hidden="true" />
        <div>
          <h1>{TEXTS.moduleTitle}</h1>
          <span className="radar-mp-header__caption">{TEXTS.moduleCaption}</span>
        </div>
      </div>
      <div className="radar-mp-header__aside">
        <span className="radar-mp-header__badge">{TEXTS.sampleDataBadge}</span>
        {/* El logo solo existe en negro: el CSS lo invierte a blanco sobre el azul. */}
        <img className="radar-mp-header__is" src={innovationStudioLogo} alt="Innovation Studio" />
      </div>
    </header>
  );
}

export default ModuleHeader;
