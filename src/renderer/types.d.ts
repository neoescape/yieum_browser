// Electron WebviewTag type definition for renderer
interface WebviewTag extends HTMLElement {
  src: string;
  partition: string;
  allowpopups: boolean;

  canGoBack(): boolean;
  canGoForward(): boolean;
  goBack(): void;
  goForward(): void;
  reload(): void;
  stop(): void;
  getURL(): string;
  getTitle(): string;
  isLoading(): boolean;

  addEventListener(event: string, callback: (e: Event) => void): void;
}

declare namespace Electron {
  type WebviewTag = globalThis.WebviewTag;
}
