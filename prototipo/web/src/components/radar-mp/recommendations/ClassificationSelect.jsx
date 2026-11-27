import React, { useState } from "react";
import PropTypes from "prop-types";
import { Select, notification } from "antd";
import { saveClassification } from "api/services/radar-mp.service.js";
import ReasonModal from "components/radar-mp/recommendations/ReasonModal.jsx";
import { CLASSIFICATIONS, REASON_REQUIRED, TEXTS, getSaveErrorMessage } from "views/radar-mp/helpers.js";

/**
 * Selector de clasificación de una propuesta. «Llevar al cliente», «Llevar a comercial»
 * y «Sin clasificar» se guardan al elegir; «Incorrecta» y «Sin valor» piden un motivo en un modal.
 * @component
 * @example
 * <ClassificationSelect recommendation={item} onSaved={handleSaved} />
 * @param {object} props
 * @param {{ id: string, position: number, classification: string }} props.recommendation
 * @param {function(object): void} [props.onSaved] Recibe la propuesta actualizada.
 */
function ClassificationSelect({ recommendation, onSaved }) {
  const [value, setValue] = useState(recommendation.classification);
  const [saving, setSaving] = useState(false);
  const [pendingValue, setPendingValue] = useState(null);

  // El valor mostrado solo cambia cuando el service confirma: así un error o
  // un «Cancelar» dejan el selector en el valor anterior.
  const save = async (classification, reason) => {
    const payload = reason === undefined ? { classification } : { classification, reason };
    setSaving(true);
    try {
      const updated = await saveClassification(recommendation.id, payload);
      setValue(updated.classification);
      setPendingValue(null);
      notification.success({ message: TEXTS.classification.saved, className: "radar-mp-overlay" });
      if (onSaved) {
        onSaved(updated);
      }
    } catch (error) {
      notification.error({ message: getSaveErrorMessage(error), className: "radar-mp-overlay" });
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
        disabled={saving}
        dropdownClassName="radar-mp-overlay"
        style={{ minWidth: 170 }}
        aria-label={TEXTS.proposals.questions.classification}
      >
        {Object.keys(CLASSIFICATIONS).map((key) => (
          <Select.Option key={key} value={key}>
            {CLASSIFICATIONS[key]}
          </Select.Option>
        ))}
      </Select>
      <ReasonModal
        visible={pendingValue !== null}
        title={TEXTS.classification.modalTitle(CLASSIFICATIONS[pendingValue || value])}
        confirmLoading={saving}
        onCancel={() => setPendingValue(null)}
        onSubmit={(reason) => save(pendingValue, reason)}
      />
    </>
  );
}

ClassificationSelect.propTypes = {
  recommendation: PropTypes.shape({
    id: PropTypes.string.isRequired,
    classification: PropTypes.string.isRequired,
  }).isRequired,
  onSaved: PropTypes.func,
};

ClassificationSelect.defaultProps = {
  onSaved: undefined,
};

export default ClassificationSelect;
