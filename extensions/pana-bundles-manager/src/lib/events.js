// Reads the current value of the form control that emitted an event.
//
// Defined as a standalone helper (param typed `any` via JSDoc) on purpose:
// inline handlers get `e` contextually typed as a DOM event, where
// `e.target` is `EventTarget | null` and has no `value` — which makes the
// Polaris type-checker reject `e.target.value`. This indirection reads the
// value as valid plain JS (no TS cast that would break the esbuild bundle)
// while still type-checking cleanly.
/** @param {any} event */
export function targetValue(event) {
  return event.target.value;
}
