import React, { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Button, notification } from "antd";
import { searchProposals, trackEvent } from "api/services/radar-mp.service.js";
import { TEXTS, formatSearchDate } from "views/radar-mp/helpers.js";

/**
 * Botón «Buscar propuestas» (simulacro) y fecha de la última búsqueda. Si la búsqueda muestra
 * propuestas que estaban pendientes, avisa con `onSearched` para que la vista recargue la lista.
 * @component
 * @example
 * <SearchProposalsButton clientId="c1" clientName="Cliente Alfa" lastSearchAt="2026-11-04T13:00:00.000Z" />
 * @param {object} props
 * @param {string} props.clientId Cliente de la lista.
 * @param {string} props.clientName Nombre para el aviso.
 * @param {string|null} props.lastSearchAt Fecha ISO de la última búsqueda, o null.
 * @param {function} [props.onSearched] Se llama con el resultado cuando la búsqueda reveló propuestas.
 */
function SearchProposalsButton({ clientId, clientName, lastSearchAt, onSearched }) {
  const [searching, setSearching] = useState(false);
  const [searchedAt, setSearchedAt] = useState(lastSearchAt);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const handleSearch = async () => {
    trackEvent("search_clicked", { clientId });
    setSearching(true);
    try {
      const result = await searchProposals(clientId);
      notification.success({
        className: "radar-mp-overlay",
        message: TEXTS.search.done(result.newCount, result.clientName || clientName),
        description: result.revealedCount > 0 ? TEXTS.search.revealedDescription : TEXTS.search.doneDescription,
      });
      if (isMounted.current) {
        setSearchedAt(result.searchedAt);
      }
      if (result.revealedCount > 0 && onSearched) {
        onSearched(result);
      }
    } catch (error) {
      notification.error({
        message: (error && error.apiMessage) || TEXTS.search.error,
        className: "radar-mp-overlay",
      });
    } finally {
      if (isMounted.current) {
        setSearching(false);
      }
    }
  };

  return (
    <div className="radar-mp-search">
      <span className="radar-mp-search__date">{TEXTS.search.lastSearch(formatSearchDate(searchedAt))}</span>
      <Button type="primary" icon="search" loading={searching} onClick={handleSearch}>
        {searching ? TEXTS.search.searching : TEXTS.search.button}
      </Button>
      <span className="radar-mp-search__note">{TEXTS.search.simulated}</span>
    </div>
  );
}

SearchProposalsButton.propTypes = {
  clientId: PropTypes.string.isRequired,
  clientName: PropTypes.string.isRequired,
  lastSearchAt: PropTypes.string,
  onSearched: PropTypes.func,
};

SearchProposalsButton.defaultProps = {
  lastSearchAt: null,
  onSearched: undefined,
};

export default SearchProposalsButton;
