export class TabManager {
    constructor(tabsContainer, onTabChange, onTabClose) {
        this.tabs = [];
        this.activeTabId = null;
        this.MAX_TABS = 5;
        this.tabsContainer = tabsContainer;
        this.onTabChange = onTabChange;
        this.onTabClose = onTabClose;
    }
    createTab(url = 'https://www.google.com') {
        // Limit to MAX_TABS
        if (this.tabs.length >= this.MAX_TABS) {
            // Activate last tab instead of creating new one
            const lastTab = this.tabs[this.tabs.length - 1];
            this.setActiveTab(lastTab.id);
            return lastTab;
        }
        const tab = {
            id: this.generateId(),
            title: 'New Tab',
            url: url,
            isLoading: true,
        };
        this.tabs.push(tab);
        this.renderTab(tab);
        this.setActiveTab(tab.id);
        return tab;
    }
    closeTab(tabId) {
        const index = this.tabs.findIndex((t) => t.id === tabId);
        if (index === -1)
            return;
        // Remove tab from array
        this.tabs.splice(index, 1);
        // Remove tab element
        const tabElement = this.tabsContainer.querySelector(`[data-tab-id="${tabId}"]`);
        tabElement?.remove();
        // Notify for webview cleanup
        this.onTabClose(tabId);
        // If no tabs left, create a new one
        if (this.tabs.length === 0) {
            this.createTab();
            return;
        }
        // If closed tab was active, activate another
        if (this.activeTabId === tabId) {
            const newActiveIndex = Math.min(index, this.tabs.length - 1);
            this.setActiveTab(this.tabs[newActiveIndex].id);
        }
    }
    setActiveTab(tabId) {
        const tab = this.tabs.find((t) => t.id === tabId);
        if (!tab)
            return;
        this.activeTabId = tabId;
        // Update tab elements
        this.tabsContainer.querySelectorAll('.tab').forEach((el) => {
            el.classList.toggle('active', el.getAttribute('data-tab-id') === tabId);
        });
        this.onTabChange(tab);
    }
    updateTab(tabId, updates) {
        const tab = this.tabs.find((t) => t.id === tabId);
        if (!tab)
            return;
        Object.assign(tab, updates);
        this.updateTabElement(tab);
    }
    getActiveTab() {
        return this.tabs.find((t) => t.id === this.activeTabId) || null;
    }
    getTab(tabId) {
        return this.tabs.find((t) => t.id === tabId);
    }
    getAllTabs() {
        return [...this.tabs];
    }
    renderTab(tab) {
        const tabElement = document.createElement('div');
        tabElement.className = 'tab';
        tabElement.setAttribute('data-tab-id', tab.id);
        tabElement.innerHTML = `
      <img class="tab-favicon" src="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>" alt="">
      <span class="tab-title">${this.escapeHtml(tab.title)}</span>
      <button class="tab-close" title="Close Tab">✕</button>
    `;
        // Tab click to activate
        tabElement.addEventListener('click', (e) => {
            if (!e.target.classList.contains('tab-close')) {
                this.setActiveTab(tab.id);
            }
        });
        // Close button
        const closeBtn = tabElement.querySelector('.tab-close');
        closeBtn?.addEventListener('click', (e) => {
            e.stopPropagation();
            this.closeTab(tab.id);
        });
        this.tabsContainer.appendChild(tabElement);
    }
    updateTabElement(tab) {
        const tabElement = this.tabsContainer.querySelector(`[data-tab-id="${tab.id}"]`);
        if (!tabElement)
            return;
        const titleEl = tabElement.querySelector('.tab-title');
        const faviconEl = tabElement.querySelector('.tab-favicon');
        if (titleEl) {
            titleEl.textContent = tab.title || 'New Tab';
        }
        if (faviconEl && tab.favicon) {
            faviconEl.src = tab.favicon;
            faviconEl.onerror = () => {
                faviconEl.src = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>";
            };
        }
    }
    generateId() {
        return `tab-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}
