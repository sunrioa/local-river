import { beforeEach } from "vitest";

declare global {
  interface HTMLElement {
    empty(): void;
    addClass(className: string): void;
    createDiv(options?: { cls?: string; text?: string }): HTMLDivElement;
    createEl<K extends keyof HTMLElementTagNameMap>(
      tag: K,
      options?: { cls?: string; text?: string; attr?: Record<string, string> }
    ): HTMLElementTagNameMap[K];
  }
}

HTMLElement.prototype.empty = function empty(): void {
  this.innerHTML = "";
};

HTMLElement.prototype.addClass = function addClass(className: string): void {
  this.classList.add(...className.split(/\s+/).filter(Boolean));
};

HTMLElement.prototype.createDiv = function createDiv(options = {}): HTMLDivElement {
  const element = document.createElement("div");
  if (options.cls) element.className = options.cls;
  if (options.text) element.textContent = options.text;
  this.appendChild(element);
  return element;
};

HTMLElement.prototype.createEl = function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  options: { cls?: string; text?: string; attr?: Record<string, string> } = {}
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (options.cls) element.className = options.cls;
  if (options.text) element.textContent = options.text;
  for (const [key, value] of Object.entries(options.attr ?? {})) {
    element.setAttribute(key, value);
  }
  this.appendChild(element);
  return element;
};

beforeEach(() => {
  document.body.innerHTML = "";
});
