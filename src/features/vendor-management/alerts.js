import { vendorClasses } from "./vendorStyles.js";
import Swal from "sweetalert2";

const managementAlert = Swal.mixin({
  background: "#fffaf6",
  color: "#201b17",
  confirmButtonColor: "#cf6e38",
  cancelButtonColor: "#e9e0d8",
  reverseButtons: true,
  buttonsStyling: false,
  customClass: {
    popup: vendorClasses("vm-alert"),
    title: vendorClasses("vm-alert-title"),
    htmlContainer: vendorClasses("vm-alert-content"),
    actions: vendorClasses("vm-alert-actions"),
    confirmButton: vendorClasses("vm-alert-confirm"),
    cancelButton: vendorClasses("vm-alert-cancel"),
    input: vendorClasses("vm-alert-input"),
    inputLabel: vendorClasses("vm-alert-label"),
    validationMessage: vendorClasses("vm-alert-validation"),
  },
});

export async function confirmManagementAction(t, { title, text, reason = false, danger = false, confirmLabel = "Confirm" }) {
  const result = await managementAlert.fire({
    icon: danger ? "warning" : "question",
    titleText: title,
    text,
    showCancelButton: true,
    confirmButtonText: t(confirmLabel),
    cancelButtonText: t("Cancel"),
    focusCancel: danger,
    input: reason ? "textarea" : undefined,
    inputLabel: reason ? t("Reason") : undefined,
    inputPlaceholder: reason ? t("Explain why you are making this change…") : undefined,
    inputAttributes: reason ? { maxlength: "1000", "aria-label": t("Reason") } : undefined,
    inputValidator: reason ? value => !value?.trim() ? t("A reason is required.") : undefined : undefined,
  });
  return { confirmed: result.isConfirmed, reason: result.isConfirmed && reason ? result.value.trim() : "" };
}

export async function confirmDiscardChanges(t, title = "Discard unsaved changes?") {
  const result = await confirmManagementAction(t, {
    title: t(title),
    text: t("Your unsaved edits will be lost. Saved information will stay unchanged."),
    danger: true,
    confirmLabel: "Discard changes",
  });
  return result.confirmed;
}

export function managementErrorMessage(error, t) {
  const message = String(error?.message || error || "").trim();
  if (/Variable ['"]?\$.*invalid value|String cannot represent|Expected type|Unknown argument|Cannot query field|must not have a selection|must have a selection/i.test(message)) {
    return t("The server could not accept these changes. Refresh the page and try again. If this continues, contact support.");
  }
  return message || t("Unable to save changes.");
}

export function showManagementError(t, error, title = "Unable to save changes.") {
  return managementAlert.fire({
    icon: "error",
    titleText: t(title),
    text: managementErrorMessage(error, t),
    confirmButtonText: t("Got it"),
  });
}

export function showManagementSuccess(t, message) {
  return managementAlert.fire({
    toast: true,
    position: "top-end",
    icon: "success",
    titleText: message || t("Changes saved successfully."),
    showConfirmButton: false,
    timer: 3000,
    timerProgressBar: true,
    customClass: { popup: vendorClasses("vm-alert vm-alert-toast"), title: vendorClasses("vm-alert-toast-title") },
    didOpen: popup => {
      popup.addEventListener("mouseenter", Swal.stopTimer);
      popup.addEventListener("mouseleave", Swal.resumeTimer);
    },
  });
}