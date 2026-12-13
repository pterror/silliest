<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from "vue";

/**
 * A modal layer that is open for as long as it is mounted: render it with
 * `v-if` and unmount it on `close`. Escape closes only the topmost modal,
 * focus moves into the dialog and returns to the opener on close, and the
 * page behind does not scroll.
 *
 * Clicking the dialog's own box rather than its content (including the
 * backdrop) closes it, so content that should not close on click must cover
 * the dialog's box.
 */
const props = withDefaults(
  defineProps<{
    /** Accessible name of the dialog. */
    label: string;
    /**
     * Whether to render the built-in close button. Content that hides it
     * must provide its own visible close control.
     */
    closeButton?: boolean;
  }>(),
  { closeButton: true },
);
const emit = defineEmits<{
  /** The user closed the dialog; the parent should unmount it. */
  close: [];
}>();

const dialog = useTemplateRef<HTMLDialogElement>("dialog");
let unmounting = false;
let pointerDownOnDialog = false;

onMounted(() => {
  dialog.value?.showModal();
});

onBeforeUnmount(() => {
  unmounting = true;
  // Closing (rather than just removing) the dialog returns focus to the opener.
  if (dialog.value?.open) dialog.value.close();
});

const onClose = () => {
  if (!unmounting) emit("close");
};

const onPointerDown = (event: PointerEvent) => {
  pointerDownOnDialog = event.target === event.currentTarget;
};

// Both ends of the click must be on the dialog's box, so a drag that starts
// in the content (e.g. selecting text) does not close it.
const onClick = (event: MouseEvent) => {
  if (pointerDownOnDialog && event.target === event.currentTarget) {
    dialog.value?.close();
  }
  pointerDownOnDialog = false;
};
</script>

<template>
  <dialog
    ref="dialog"
    class="ModalDialog"
    :aria-label="props.label"
    @close="onClose"
    @pointerdown="onPointerDown"
    @click="onClick"
  >
    <slot />
    <button
      v-if="props.closeButton"
      type="button"
      class="modal-dialog-close"
      aria-label="Close"
      title="Close (Esc)"
      @click="dialog?.close()"
    >
      &times;
    </button>
  </dialog>
</template>

<style>
html:has(dialog:modal) {
  overflow: hidden;
}

/* Zero specificity so that styles given by consumers always win. */
:where(.ModalDialog) {
  padding: 0;
  border: none;
  max-width: none;
  max-height: none;
  background: none;
  color: inherit;
  overscroll-behavior: contain;
}
</style>

<style scoped>
.modal-dialog-close {
  position: absolute;
  top: 10px;
  right: 10px;
  display: grid;
  place-items: center;
  width: 1.5em;
  height: 1.5em;
  padding: 0;
  font-size: 1.5em;
  line-height: 1;
  border-radius: 50%;
  background-color: var(--bg-secondary-opaque);
  cursor: pointer;
}
</style>
