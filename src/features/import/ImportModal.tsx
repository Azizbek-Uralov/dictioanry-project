import { Modal } from "../../components/ui/Modal";
import { ImportWizard } from "./components/ImportWizard";
import { IMPORT_ADAPTERS } from "./schema/adapters";
import type { ImportModalProps } from "./types";

export function ImportModal({
  open,
  onClose,
  scope,
  defaultDictionaryId,
  onSuccess,
}: ImportModalProps) {
  const title =
    scope === "bundle"
      ? "JSON import"
      : `${IMPORT_ADAPTERS[scope].label}: JSON import`;

  return (
    <Modal open={open} onClose={onClose} title={title} size="xl">
      {open && (
        <ImportWizard
          scope={scope}
          defaultDictionaryId={defaultDictionaryId}
          onSuccess={onSuccess}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
