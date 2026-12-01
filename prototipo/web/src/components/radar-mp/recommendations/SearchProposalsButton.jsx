import React, { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Button, notification } from "antd";
import { searchProposals, trackEvent } from "api/services/radar-mp.service.js";
import { TEXTS, formatSearchDate } from "views/radar-mp/helpers.js";

/**
 * Botón «Buscar propuestas» (simulacro) y fecha de la última búsqueda. No cambia la lista.
 * @component
 * @example
 * <SearchProposalsButton clientId="c1" clientName="Cliente Alfa" lastSearchAt="2026-11-04T13:00:00.000Z" />
 * @param {object} props
 * @param {string} props.clientId Cliente de la lista.
 * @param {string} props.clientName Nombre para el aviso.
 * @param {string|null} props.lastSearchAt Fecha ISO de la última búsqueda, o null.
 */
function SearchProposalsButton({ clientId, clientName, lastSearchAt }) {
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
        description: TEXTS.search.doneDescription,
      });
      if (isMounted.current) {
        setSearchedAt(result.searchedAt);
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
};

SearchProposalsButton.defaultProps = {
  lastSearchAt: null,
};

export default SearchProposalsButton;
