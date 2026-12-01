import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import Button from './Button.jsx';
import Modal from './Modal.jsx';

const TONE_META = {
  primary: { icon: Info, iconTone: 'primary', variant: 'primary' },
  success: { icon: CheckCircle2, iconTone: 'success', variant: 'primary' },
  warning: { icon: AlertTriangle, iconTone: 'warning', variant: 'primary' },
  danger: { icon: ShieldAlert, iconTone: 'danger', variant: 'danger' },
  info: { icon: Info, iconTone: 'info', variant: 'primary' },
};

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  busy = false,
  children,
  onCancel,
  onConfirm,
}) {
  const meta = TONE_META[tone] || TONE_META.primary;

  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      description={description}
      icon={meta.icon}
      iconTone={meta.iconTone}
      busy={busy}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant={meta.variant} onClick={onConfirm} loading={busy} disabled={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Modal>
  );
}
