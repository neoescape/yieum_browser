import { Tab } from './tabs';

// Webview element type
interface WebviewElement extends HTMLElement {
  src: string;
  partition: string;
  allowpopups: boolean;
  canGoBack(): boolean;
  canGoForward(): boolean;
  goBack(): void;
  goForward(): void;
  reload(): void;
  stop(): void;
  loadURL(url: string): Promise<void>;
  getURL(): string;
  getTitle(): string;
  isLoading(): boolean;
}

// Electron webview event types
interface WebviewNavigateEvent extends Event {
  url: string;
  isMainFrame?: boolean;
}

interface WebviewTitleEvent extends Event {
  title: string;
}

interface WebviewFaviconEvent extends Event {
  favicons: string[];
}

interface WebviewNewWindowEvent extends Event {
  url: string;
}

interface WebviewLoadFailEvent extends Event {
  errorCode: number;
  errorDescription: string;
}

export class WebViewManager {
  private container: HTMLElement;
  private webviews: Map<string, WebviewElement> = new Map();
  private activeWebviewId: string | null = null;
  private readyWebviews: Set<string> = new Set();
  private pendingNavigation: Map<string, string> = new Map();

  private onTitleUpdate: (tabId: string, title: string) => void;
  private onUrlUpdate: (tabId: string, url: string) => void;
  private onFaviconUpdate: (tabId: string, favicon: string) => void;
  private onLoadingChange: (tabId: string, isLoading: boolean) => void;
  private onNavigationChange: (tabId: string, canGoBack: boolean, canGoForward: boolean) => void;

  // Public callback for URL changes (for password manager)
  public onUrlChange: ((url: string) => void) | null = null;

  constructor(
    container: HTMLElement,
    callbacks: {
      onTitleUpdate: (tabId: string, title: string) => void;
      onUrlUpdate: (tabId: string, url: string) => void;
      onFaviconUpdate: (tabId: string, favicon: string) => void;
      onLoadingChange: (tabId: string, isLoading: boolean) => void;
      onNavigationChange: (tabId: string, canGoBack: boolean, canGoForward: boolean) => void;
    }
  ) {
    this.container = container;
    this.onTitleUpdate = callbacks.onTitleUpdate;
    this.onUrlUpdate = callbacks.onUrlUpdate;
    this.onFaviconUpdate = callbacks.onFaviconUpdate;
    this.onLoadingChange = callbacks.onLoadingChange;
    this.onNavigationChange = callbacks.onNavigationChange;
  }

  createWebview(tab: Tab): WebviewElement {
    // Check if webview already exists for this tab
    const existing = this.webviews.get(tab.id);
    if (existing) {
      return existing;
    }

    const webview = document.createElement('webview') as WebviewElement;
    webview.setAttribute('data-tab-id', tab.id);

    // Enable features for web compatibility (including Google login)
    webview.setAttribute('allowpopups', 'true');
    webview.setAttribute('webpreferences', 'contextIsolation=yes');

    // Set partition for session persistence
    webview.setAttribute('partition', 'persist:yieum');

    this.setupWebviewEvents(webview, tab.id);
    this.container.appendChild(webview);
    this.webviews.set(tab.id, webview);

    // Set initial URL directly
    webview.src = tab.url;

    return webview;
  }

  private setupWebviewEvents(webview: WebviewElement, tabId: string): void {
    // Track when webview is ready
    webview.addEventListener('dom-ready', () => {
      console.log('Webview dom-ready:', tabId);
      this.readyWebviews.add(tabId);

      // Execute pending navigation if any
      const pendingUrl = this.pendingNavigation.get(tabId);
      if (pendingUrl && pendingUrl !== webview.src) {
        console.log('Executing pending navigation:', pendingUrl);
        this.pendingNavigation.delete(tabId);
        webview.src = pendingUrl;
      }
    });

    webview.addEventListener('did-start-loading', () => {
      this.onLoadingChange(tabId, true);
      this.showLoadingOverlay(true);
    });

    webview.addEventListener('did-stop-loading', () => {
      this.onLoadingChange(tabId, false);
      this.updateNavigationState(tabId);
      this.showLoadingOverlay(false);
    });

    webview.addEventListener('page-title-updated', (e: Event) => {
      const event = e as WebviewTitleEvent;
      this.onTitleUpdate(tabId, event.title);
    });

    webview.addEventListener('did-navigate', (e: Event) => {
      const event = e as WebviewNavigateEvent;
      this.onUrlUpdate(tabId, event.url);
      this.updateNavigationState(tabId);
      // Notify password manager
      if (this.activeWebviewId === tabId && this.onUrlChange) {
        this.onUrlChange(event.url);
      }
    });

    webview.addEventListener('did-navigate-in-page', (e: Event) => {
      const event = e as WebviewNavigateEvent;
      if (event.isMainFrame) {
        this.onUrlUpdate(tabId, event.url);
        this.updateNavigationState(tabId);
      }
    });

    webview.addEventListener('page-favicon-updated', (e: Event) => {
      const event = e as WebviewFaviconEvent;
      if (event.favicons && event.favicons.length > 0) {
        this.onFaviconUpdate(tabId, event.favicons[0]);
      }
    });

    // Handle new window requests (navigate in current tab instead of popup)
    webview.addEventListener('new-window', (e: Event) => {
      e.preventDefault();
      const event = e as WebviewNewWindowEvent;
      // Navigate in current webview instead of opening new window
      webview.src = event.url;
    });

    // Handle errors
    webview.addEventListener('did-fail-load', (e: Event) => {
      const event = e as WebviewLoadFailEvent;
      this.showLoadingOverlay(false);
      // Ignore aborted loads (-3) and cancelled loads (-1)
      if (event.errorCode !== -3 && event.errorCode !== -1) {
        console.error('Load failed:', event.errorCode, event.errorDescription);
        // Show error page
        const failedUrl = webview.src || '';
        this.showErrorPage(webview, event.errorCode, event.errorDescription, failedUrl);
      }
    });
  }

  private showLoadingOverlay(show: boolean): void {
    const overlay = document.getElementById('loading-overlay');
    if (overlay) {
      overlay.classList.toggle('hidden', !show);
    }
  }

  private showErrorPage(webview: WebviewElement, errorCode: number, errorDescription: string, url: string): void {
    // Determine error message based on error code
    let title = 'Page could not be loaded';
    let message = errorDescription;
    let hint = '';

    if (errorCode === -2 || errorCode === -7 || errorCode === -118) {
      // ERR_FAILED, ERR_TIMED_OUT, ERR_CONNECTION_TIMED_OUT
      title = 'Cannot connect to site';
      message = 'This site may not support HTTPS secure connections.';
      hint = 'Yieum Browser only allows HTTPS connections for your security.';
    } else if (errorCode === -105) {
      // ERR_NAME_NOT_RESOLVED
      title = 'Site not found';
      message = 'The domain name could not be resolved.';
      hint = 'Please check the URL and try again.';
    } else if (errorCode === -106) {
      // ERR_INTERNET_DISCONNECTED
      title = 'No internet connection';
      message = 'Please check your network connection.';
    } else if (errorCode === -102) {
      // ERR_CONNECTION_REFUSED
      title = 'Connection refused';
      message = 'The server refused the connection.';
    }

    const errorHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #1a1a1a;
            color: #e0e0e0;
            display: flex;
            align-items: center;
            justify-content: center;
            height: 100vh;
            margin: 0;
            text-align: center;
          }
          .error-container {
            max-width: 500px;
            padding: 40px;
          }
          h1 { color: #ff4757; font-size: 48px; margin-bottom: 10px; }
          h2 { color: #e0e0e0; font-size: 20px; margin-bottom: 15px; }
          p { color: #a0a0a0; font-size: 14px; margin-bottom: 8px; }
          .hint { color: #808080; font-size: 12px; margin-top: 15px; }
          .error-code {
            background: #2d2d2d;
            padding: 10px 20px;
            border-radius: 8px;
            display: inline-block;
            margin-top: 20px;
            font-size: 12px;
            color: #606060;
          }
        </style>
      </head>
      <body>
        <div class="error-container">
          <h1>:(</h1>
          <h2>${title}</h2>
          <p>${message}</p>
          ${hint ? `<p class="hint">${hint}</p>` : ''}
          <div class="error-code">ERR_CODE: ${errorCode}</div>
        </div>
      </body>
      </html>
    `;
    webview.src = 'data:text/html;charset=utf-8,' + encodeURIComponent(errorHtml);
  }

  private updateNavigationState(tabId: string): void {
    const webview = this.webviews.get(tabId);
    if (webview) {
      try {
        const canGoBack = webview.canGoBack();
        const canGoForward = webview.canGoForward();
        this.onNavigationChange(tabId, canGoBack, canGoForward);
      } catch (e) {
        // Webview not ready yet, ignore
        this.onNavigationChange(tabId, false, false);
      }
    }
  }

  setActiveWebview(tabId: string): void {
    // Hide all webviews
    this.webviews.forEach((wv, id) => {
      wv.classList.toggle('active', id === tabId);
    });
    this.activeWebviewId = tabId;

    // Update navigation state for active webview
    this.updateNavigationState(tabId);
  }

  removeWebview(tabId: string): void {
    const webview = this.webviews.get(tabId);
    if (webview) {
      webview.remove();
      this.webviews.delete(tabId);
      this.readyWebviews.delete(tabId);
      this.pendingNavigation.delete(tabId);
    }
  }

  navigate(url: string): void {
    console.log('WebViewManager.navigate:', url);
    if (!this.activeWebviewId) {
      console.log('No active webview');
      return;
    }

    const webview = this.webviews.get(this.activeWebviewId);
    if (!webview) {
      console.log('Webview not found');
      return;
    }

    // Ensure webview is visible
    webview.classList.add('active');
    // Hide welcome hint
    document.getElementById('welcome-hint')?.classList.add('hidden');

    // Get current URL (what's actually loaded)
    let currentUrl = '';
    try {
      currentUrl = webview.getURL();
    } catch (e) {
      currentUrl = webview.src;
    }

    console.log('Current URL:', currentUrl, 'New URL:', url);

    // Skip if same URL
    if (currentUrl === url) {
      console.log('Same URL, reloading');
      webview.reload();
      return;
    }

    // Show loading overlay immediately
    this.showLoadingOverlay(true);

    // Always stop current loading before navigating
    try {
      console.log('Stopping current load');
      webview.stop();
    } catch (e) {
      // Ignore
    }

    // Navigate using src attribute
    console.log('Setting src to:', url);
    webview.src = url;
  }

  goBack(): void {
    if (this.activeWebviewId) {
      const webview = this.webviews.get(this.activeWebviewId);
      if (webview && webview.canGoBack()) {
        webview.goBack();
      }
    }
  }

  goForward(): void {
    if (this.activeWebviewId) {
      const webview = this.webviews.get(this.activeWebviewId);
      if (webview && webview.canGoForward()) {
        webview.goForward();
      }
    }
  }

  reload(): void {
    if (this.activeWebviewId) {
      const webview = this.webviews.get(this.activeWebviewId);
      if (webview) {
        webview.reload();
      }
    }
  }

  getActiveWebview(): WebviewElement | null {
    if (this.activeWebviewId) {
      return this.webviews.get(this.activeWebviewId) || null;
    }
    return null;
  }

  // Memory optimization: unload inactive tabs
  unloadInactiveTabs(keepActiveOnly: boolean = false): void {
    if (!keepActiveOnly) return;

    this.webviews.forEach((webview, tabId) => {
      if (tabId !== this.activeWebviewId) {
        // Store URL and unload
        const url = webview.src;
        webview.src = 'about:blank';
        webview.setAttribute('data-original-url', url);
      }
    });
  }

  // Reload a previously unloaded tab
  reloadUnloadedTab(tabId: string): void {
    const webview = this.webviews.get(tabId);
    if (webview) {
      const originalUrl = webview.getAttribute('data-original-url');
      if (originalUrl) {
        webview.src = originalUrl;
        webview.removeAttribute('data-original-url');
      }
    }
  }
}
