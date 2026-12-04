import React from "react";
import PropTypes from "prop-types";
import { Form, Input, Modal } from "antd";
import { TEXTS } from "views/radar-mp/helpers.js";

const TEXT = TEXTS.cost.rating;

/** Límites del motivo de la calificación (el service vuelve a validarlos). */
export const RATING_REASON_MIN = 10;
export const RATING_REASON_MAX = 300;

// Se mide el texto sin espacios a los lados, igual que el service.
function validateLength(rule, value, callback) {
  const length = (value || "").trim().length;
  // Vacío o solo espacios ya lo reporta la regla required; así el mensaje no sale dos veces.
  if (length === 0) {
    callback();
    return;
  }
  if (length > RATING_REASON_MAX) {
    callback(TEXT.reasonTooLong);
    return;
  }
  callback(length < RATING_REASON_MIN ? TEXT.reasonInvalid : undefined);
}

/**
 * Modal para escribir por qué el rango no convence («Creíble, pero no lo usaría» o «No creíble»).
 * @component
 * @example
 * <RatingReasonModal visible title="Marcar como «No creíble»" confirmLoading={false} onCancel={close} onSubmit={save} />
 * @param {object} props
 * @param {boolean} props.visible Si el modal está abierto.
 * @param {string} props.title Título del modal.
 * @param {boolean} props.confirmLoading Mientras se guarda.
 * @param {function(): void} props.onCancel Cierra sin guardar.
 * @param {function(string): void} props.onSubmit Recibe el motivo sin espacios a los lados.
 * @param {object} props.form Inyectado por Form.create.
 */
function RatingReasonModal({ visible, title, confirmLoading, onCancel, onSubmit, form }) {
  const { getFieldDecorator, validateFields, resetFields } = form;

  const handleCancel = () => {
    resetFields();
    onCancel();
  };

  const handleOk = () => {
    validateFields((errors, values) => {
      if (errors) {
        return;
      }
      // No se limpia el campo: si el guardado falla, el motivo escrito debe seguir ahí (CA-V19).
      // Al cerrarse con éxito, destroyOnClose desmonta el campo y el modal reabre vacío.
      onSubmit(values.reason.trim());
    });
  };

  return (
    <Modal
      className="radar-mp-overlay"
      title={title}
      visible={visible}
      confirmLoading={confirmLoading}
      destroyOnClose
      okText={TEXT.save}
      cancelText={TEXT.cancel}
      onOk={handleOk}
      onCancel={handleCancel}
    >
      <Form layout="vertical">
        <Form.Item label={TEXT.reasonLabel} extra={TEXT.reasonHelp}>
          {getFieldDecorator("reason", {
            rules: [
              { required: true, whitespace: true, message: TEXT.reasonInvalid },
              { validator: validateLength },
            ],
          })(<Input.TextArea rows={3} aria-label={TEXT.reasonLabel} />)}
        </Form.Item>
      </Form>
    </Modal>
  );
}

RatingReasonModal.propTypes = {
  visible: PropTypes.bool.isRequired,
  title: PropTypes.string.isRequired,
  confirmLoading: PropTypes.bool.isRequired,
  onCancel: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  form: PropTypes.shape({
    getFieldDecorator: PropTypes.func.isRequired,
    validateFields: PropTypes.func.isRequired,
    resetFields: PropTypes.func.isRequired,
  }).isRequired,
};

export default Form.create({ name: "ratingReason" })(RatingReasonModal);
