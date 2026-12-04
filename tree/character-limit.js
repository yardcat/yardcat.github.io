export function bindCharacterLimit(input, counter, maxLength, onChange) {
  let composing = false;
  let confirmingWithEnter = false;

  function sync() {
    if (composing) return input.value;
    const chars = Array.from(input.value);
    if (chars.length > maxLength) input.value = chars.slice(0, maxLength).join('');
    counter.textContent = `${Math.min(chars.length, maxLength)} / ${maxLength}`;
    input.setCustomValidity('');
    onChange();
    return input.value;
  }

  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => {
    composing = false;
    // Some browsers dispatch the final input event after compositionend.
    setTimeout(sync, 0);
  });
  input.addEventListener('input', event => {
    if (!event.isComposing) sync();
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      // Safari can dispatch the confirming Enter after compositionend.
      confirmingWithEnter = composing || event.isComposing || event.keyCode === 229;
    }
  });
  input.addEventListener('keyup', event => {
    if (event.key === 'Enter') confirmingWithEnter = false;
  });
  input.addEventListener('blur', () => { confirmingWithEnter = false; });

  return { sync, canSubmit: () => !composing && !confirmingWithEnter };
}
