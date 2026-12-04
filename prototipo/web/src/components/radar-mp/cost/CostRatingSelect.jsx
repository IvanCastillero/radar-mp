import React, { useState } from "react";
import PropTypes from "prop-types";
import { Select, notification } from "antd";
import RatingReasonModal from "components/radar-mp/cost/RatingReasonModal.jsx";
import { TEXTS } from "views/radar-mp/helpers.js";

const TEXT = TEXTS.cost;
const REASON_REQUIRED = ["credibleWouldNotUse", "notCredible"];

/**
 * Selector de la calificación del rango. «Creíble y lo usaría» y «Sin calificar» se guardan
 * al elegir; las otras dos piden un motivo. No llama al service: guarda con onSave.
 * @component
 * @example
 * <CostRatingSelect recommendationId="r01" rating="pending" onSave={saveCostRating} onSaved={update} />
 * @param {object} props
 * @param {string} props.recommendationId Id de la propuesta.
 * @param {string} props.rating Calificación guardada.
 * @param {boolean} [props.disabled] Sin rango calculado no se califica.
 * @param {function(string, object): Promise<object>} props.onSave Guarda y devuelve la fila actualizada.
 * @param {function(object): void} [props.onSaved] Recibe la fila actualizada.
 */
function CostRatingSelect({ recommendationId, rating, disabled, onSave, onSaved }) {
  const [value, setValue] = useState(rating);
  const [saving, setSaving] = useState(false);
  const [pendingValue, setPendingValue] = useState(null);

  // El valor mostrado solo cambia cuando el service confirma: así un error o
  // un «Cancelar» dejan el selector en el valor anterior.
  const save = async (selected, reason) => {
    const payload = reason === undefined ? { rating: selected } : { rating: selected, reason };
    setSaving(true);
    try {
      const updated = await onSave(recommendationId, payload);
      setValue(updated.rating);
      setPendingValue(null);
      notification.success({ message: TEXT.rating.saved, className: "radar-mp-overlay" });
      if (onSaved) {
        onSaved(updated);
      }
    } catch (error) {
      // CA-V19: el modal sigue abierto con el texto escrito y el selector conserva el valor anterior.
      notification.error({
        message: (error && error.apiMessage) || TEXT.rating.saveError,
        className: "radar-mp-overlay",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (selected) => {
    if (REASON_REQUIRED.includes(selected)) {
      setPendingValue(selected);
      return;
    }
    save(selected);
  };

  return (
    <>
      <Select
        value={value}
        onChange={handleChange}
        disabled={disabled || saving}
        dropdownClassName="radar-mp-overlay"
        style={{ minWidth: 190 }}
        aria-label={TEXTS.proposals.questions.costRating}
      >
        {Object.keys(TEXT.ratings).map((key) => (
          <Select.Option key={key} value={key}>
            {TEXT.ratings[key]}
          </Select.Option>
        ))}
      </Select>
      <RatingReasonModal
        visible={pendingValue !== null}
        title={TEXT.rating.modalTitle(TEXT.ratings[pendingValue || value])}
        confirmLoading={saving}
        onCancel={() => setPendingValue(null)}
        onSubmit={(reason) => save(pendingValue, reason)}
      />
    </>
  );
}

CostRatingSelect.propTypes = {
  recommendationId: PropTypes.string.isRequired,
  rating: PropTypes.string.isRequired,
  disabled: PropTypes.bool,
  onSave: PropTypes.func.isRequired,
  onSaved: PropTypes.func,
};

CostRatingSelect.defaultProps = {
  disabled: false,
  onSaved: undefined,
};

export default CostRatingSelect;
