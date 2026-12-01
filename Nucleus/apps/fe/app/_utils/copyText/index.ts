/*
 * Copies text to the clipboard on every site this product runs on, including
 * the customer's plain-http address, where the browser hides
 * `navigator.clipboard` (it needs a secure context). There the text is copied
 * through a hidden text area instead.
 */
export async function copyText(text: string): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (window.isSecureContext && navigator.clipboard) {
    return navigator.clipboard.writeText(text).then(
      () => true,
      () => copyThroughTextArea(text),
    );
  }
  return copyThroughTextArea(text);
}

function copyThroughTextArea(text: string): boolean {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.top = "-1000px";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  const copied = document.execCommand("copy");
  document.body.removeChild(area);
  return copied;
}
