import { HistoryManager } from './history.js';
export class AddressBar {
    constructor(callbacks) {
        this.autocompleteDropdown = null;
        this.isNavigating = false;
        this.selectedIndex = -1;
        this.suggestions = [];
        this.urlInput = document.getElementById('url-input');
        this.backBtn = document.getElementById('btn-back');
        this.forwardBtn = document.getElementById('btn-forward');
        this.reloadBtn = document.getElementById('btn-reload');
        this.newTabBtn = document.getElementById('btn-new-tab');
        this.onNavigate = callbacks.onNavigate;
        this.onBack = callbacks.onBack;
        this.onForward = callbacks.onForward;
        this.onReload = callbacks.onReload;
        this.onNewTab = callbacks.onNewTab;
        this.historyManager = new HistoryManager();
        this.createAutocompleteDropdown();
        this.setupEventListeners();
    }
    createAutocompleteDropdown() {
        this.autocompleteDropdown = document.createElement('div');
        this.autocompleteDropdown.id = 'autocomplete-dropdown';
        this.autocompleteDropdown.className = 'hidden';
        // Insert after url-input
        this.urlInput.parentElement?.appendChild(this.autocompleteDropdown);
    }
    setupEventListeners() {
        // URL input - Enter key to navigate (use keyup to handle IME properly)
        this.urlInput.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                this.selectNext();
            }
            else if (e.key === 'ArrowUp') {
                e.preventDefault();
                this.selectPrev();
            }
            else if (e.key === 'Escape') {
                this.hideAutocomplete();
            }
        });
        this.urlInput.addEventListener('keyup', (e) => {
            if (e.key === 'Enter' && !e.isComposing) {
                if (this.selectedIndex >= 0 && this.suggestions[this.selectedIndex]) {
                    this.selectSuggestion(this.suggestions[this.selectedIndex]);
                }
                else {
                    this.navigate();
                }
                this.hideAutocomplete();
            }
            else if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Escape') {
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
    showSuggestions() {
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
    renderSuggestions() {
        if (!this.autocompleteDropdown)
            return;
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
    selectSuggestion(entry) {
        this.urlInput.value = entry.url;
        this.hideAutocomplete();
        this.navigate();
    }
    selectNext() {
        if (this.suggestions.length === 0)
            return;
        this.selectedIndex = (this.selectedIndex + 1) % this.suggestions.length;
        this.renderSuggestions();
    }
    selectPrev() {
        if (this.suggestions.length === 0)
            return;
        this.selectedIndex = this.selectedIndex <= 0
            ? this.suggestions.length - 1
            : this.selectedIndex - 1;
        this.renderSuggestions();
    }
    hideAutocomplete() {
        this.autocompleteDropdown?.classList.add('hidden');
        this.selectedIndex = -1;
    }
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    navigate() {
        if (this.isNavigating)
            return;
        let url = this.urlInput.value.trim();
        console.log('Navigate called with:', url);
        if (!url)
            return;
        this.isNavigating = true;
        this.hideAutocomplete();
        // Add protocol if missing
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            // Check if it looks like a URL
            if (url.includes('.') && !url.includes(' ')) {
                url = 'https://' + url;
            }
            else {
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
    setUrl(url) {
        this.urlInput.value = url;
    }
    setNavigationState(canGoBack, canGoForward) {
        this.backBtn.disabled = !canGoBack;
        this.forwardBtn.disabled = !canGoForward;
    }
    focus() {
        this.urlInput.focus();
        this.urlInput.select();
    }
    // Called when a page loads successfully
    addToHistory(url, title) {
        this.historyManager.addEntry(url, title);
    }
}
