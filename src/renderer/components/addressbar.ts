import { HistoryManager, HistoryEntry } from './history.js';

export class AddressBar {
  private urlInput: HTMLInputElement;
  private backBtn: HTMLButtonElement;
  private forwardBtn: HTMLButtonElement;
  private reloadBtn: HTMLButtonElement;
  private newTabBtn: HTMLButtonElement;
  private autocompleteDropdown: HTMLElement | null = null;

  private onNavigate: (url: string) => void;
  private onBack: () => void;
  private onForward: () => void;
  private onReload: () => void;
  private onNewTab: () => void;

  private isNavigating: boolean = false;
  private historyManager: HistoryManager;
  private selectedIndex: number = -1;
  private suggestions: HistoryEntry[] = [];

  constructor(
    callbacks: {
      onNavigate: (url: string) => void;
      onBack: () => void;
      onForward: () => void;
      onReload: () => void;
      onNewTab: () => void;
    }
  ) {
    this.urlInput = document.getElementById('url-input') as HTMLInputElement;
    this.backBtn = document.getElementById('btn-back') as HTMLButtonElement;
    this.forwardBtn = document.getElementById('btn-forward') as HTMLButtonElement;
    this.reloadBtn = document.getElementById('btn-reload') as HTMLButtonElement;
    this.newTabBtn = document.getElementById('btn-new-tab') as HTMLButtonElement;

    this.onNavigate = callbacks.onNavigate;
    this.onBack = callbacks.onBack;
    this.onForward = callbacks.onForward;
    this.onReload = callbacks.onReload;
    this.onNewTab = callbacks.onNewTab;

    this.historyManager = new HistoryManager();
    this.createAutocompleteDropdown();
    this.setupEventListeners();
  }

  private createAutocompleteDropdown(): void {
    this.autocompleteDropdown = document.createElement('div');
    this.autocompleteDropdown.id = 'autocomplete-dropdown';
    this.autocompleteDropdown.className = 'hidden';

    // Insert after url-input
    this.urlInput.parentElement?.appendChild(this.autocompleteDropdown);
  }

  private setupEventListeners(): void {
    // URL input - Enter key to navigate (use keyup to handle IME properly)
    this.urlInput.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.selectNext();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.selectPrev();
      } else if (e.key === 'Escape') {
        this.hideAutocomplete();
      }
    });

    this.urlInput.addEventListener('keyup', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        if (this.selectedIndex >= 0 && this.suggestions[this.selectedIndex]) {
          this.selectSuggestion(this.suggestions[this.selectedIndex]);
        } else {
          this.navigate();
        }
        this.hideAutocomplete();
      } else if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Escape') {
        this.showSuggestions();
      }
    });

    // Show suggestions on focus
    this.urlInput.addEventListener('focus', () => {
      this.urlInput.select();
      this.showSuggestions();
    });

    // Hide on blur (with delay for click)
    this.urlInput.addEventListener('blur', () => {
      setTimeout(() => this.hideAutocomplete(), 200);
    });

    // Navigation buttons
    this.backBtn.addEventListener('click', () => this.onBack());
    this.forwardBtn.addEventListener('click', () => this.onForward());
    this.reloadBtn.addEventListener('click', () => this.onReload());
    this.newTabBtn.addEventListener('click', () => this.onNewTab());
  }

  private showSuggestions(): void {
    const query = this.urlInput.value.trim();
    this.suggestions = this.historyManager.search(query);
    this.selectedIndex = -1;

    if (this.suggestions.length === 0) {
      this.hideAutocomplete();
      return;
    }

    this.renderSuggestions();
    this.autocompleteDropdown?.classList.remove('hidden');
  }

  private renderSuggestions(): void {
    if (!this.autocompleteDropdown) return;

    this.autocompleteDropdown.innerHTML = this.suggestions
      .map((entry, index) => `
        <div class="autocomplete-item ${index === this.selectedIndex ? 'selected' : ''}" data-index="${index}">
          <span class="autocomplete-title">${this.escapeHtml(entry.title)}</span>
          <span class="autocomplete-url">${this.escapeHtml(entry.url)}</span>
        </div>
      `)
      .join('');

    // Add click handlers
    this.autocompleteDropdown.querySelectorAll('.autocomplete-item').forEach((item) => {
      item.addEventListener('click', () => {
        const index = parseInt(item.getAttribute('data-index') || '0', 10);
        if (this.suggestions[index]) {
          this.selectSuggestion(this.suggestions[index]);
        }
      });
    });
  }

  private selectSuggestion(entry: HistoryEntry): void {
    this.urlInput.value = entry.url;
    this.hideAutocomplete();
    this.navigate();
  }

  private selectNext(): void {
    if (this.suggestions.length === 0) return;
    this.selectedIndex = (this.selectedIndex + 1) % this.suggestions.length;
    this.renderSuggestions();
  }

  private selectPrev(): void {
    if (this.suggestions.length === 0) return;
    this.selectedIndex = this.selectedIndex <= 0
      ? this.suggestions.length - 1
      : this.selectedIndex - 1;
    this.renderSuggestions();
  }

  private hideAutocomplete(): void {
    this.autocompleteDropdown?.classList.add('hidden');
    this.selectedIndex = -1;
  }

  private escapeHtml(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  private navigate(): void {
    if (this.isNavigating) return;

    let url = this.urlInput.value.trim();
    console.log('Navigate called with:', url);
    if (!url) return;

    this.isNavigating = true;
    this.hideAutocomplete();

    // Add protocol if missing
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      // Check if it looks like a URL
      if (url.includes('.') && !url.includes(' ')) {
        url = 'https://' + url;
      } else {
        // Treat as Google search
        url = 'https://www.google.com/search?q=' + encodeURIComponent(url);
      }
    }

    console.log('Final URL:', url);
    this.onNavigate(url);

    // Reset flag after a short delay
    setTimeout(() => {
      this.isNavigating = false;
    }, 500);
  }

  setUrl(url: string): void {
    this.urlInput.value = url;
  }

  setNavigationState(canGoBack: boolean, canGoForward: boolean): void {
    this.backBtn.disabled = !canGoBack;
    this.forwardBtn.disabled = !canGoForward;
  }

  focus(): void {
    this.urlInput.focus();
    this.urlInput.select();
  }

  // Called when a page loads successfully
  addToHistory(url: string, title: string): void {
    this.historyManager.addEntry(url, title);
  }
}
