import { TabManager } from './components/tabs.js';
import { AddressBar } from './components/addressbar.js';
import { WebViewManager } from './components/webview.js';
import { PasswordManager } from './components/password-manager.js';
class YieumBrowser {
    constructor() {
        this.lowSpecMode = false;
        // Initialize WebView Manager
        this.webviewManager = new WebViewManager(document.getElementById('webview-container'), {
            onTitleUpdate: (tabId, title) => {
                this.tabManager.updateTab(tabId, { title });
                if (this.tabManager.getActiveTab()?.id === tabId) {
                    document.title = `${title} - Yieum Browser`;
                    // Add to history when title is updated
                    const tab = this.tabManager.getTab(tabId);
                    if (tab && tab.url) {
                        this.addressBar.addToHistory(tab.url, title);
                    }
                }
            },
            onUrlUpdate: (tabId, url) => {
                this.tabManager.updateTab(tabId, { url });
                if (this.tabManager.getActiveTab()?.id === tabId) {
                    this.addressBar.setUrl(url);
                }
            },
            onFaviconUpdate: (tabId, favicon) => {
                this.tabManager.updateTab(tabId, { favicon });
            },
            onLoadingChange: (tabId, isLoading) => {
                this.tabManager.updateTab(tabId, { isLoading });
                // Hide welcome hint when loading starts
                if (isLoading) {
                    document.getElementById('welcome-hint')?.classList.add('hidden');
                }
            },
            onNavigationChange: (tabId, canGoBack, canGoForward) => {
                if (this.tabManager.getActiveTab()?.id === tabId) {
                    this.addressBar.setNavigationState(canGoBack, canGoForward);
                }
            },
        });
        // Initialize Tab Manager
        this.tabManager = new TabManager(document.getElementById('tabs'), (tab) => this.onTabChange(tab), (tabId) => this.webviewManager.removeWebview(tabId));
        // Initialize Address Bar
        this.addressBar = new AddressBar({
            onNavigate: (url) => this.webviewManager.navigate(url),
            onBack: () => this.webviewManager.goBack(),
            onForward: () => this.webviewManager.goForward(),
            onReload: () => this.webviewManager.reload(),
            onNewTab: () => this.createNewTab(),
        });
        this.passwordManager = new PasswordManager();
        this.setupWindowControls();
        this.setupKeyboardShortcuts();
        this.setupNewWindowHandler();
        this.setupToolbarAutoHide();
        this.setupPasswordManager();
        this.checkLowSpecMode();
        // Create initial tab
        this.createNewTab();
    }
    setupPasswordManager() {
        const passwordBtn = document.getElementById('btn-password');
        const passwordDialog = document.getElementById('password-dialog');
        const dialogClose = document.getElementById('password-dialog-close');
        const dialogBody = document.getElementById('password-dialog-body');
        passwordBtn?.addEventListener('click', () => {
            this.showPasswordDialog();
        });
        dialogClose?.addEventListener('click', () => {
            passwordDialog?.classList.add('hidden');
        });
        passwordDialog?.addEventListener('click', (e) => {
            if (e.target === passwordDialog) {
                passwordDialog.classList.add('hidden');
            }
        });
        // Check for saved passwords on URL change
        this.webviewManager.onUrlChange = (url) => {
            this.updatePasswordButtonState(url);
        };
    }
    showPasswordDialog() {
        const dialog = document.getElementById('password-dialog');
        const dialogBody = document.getElementById('password-dialog-body');
        const dialogTitle = document.getElementById('password-dialog-title');
        if (!dialog || !dialogBody || !dialogTitle)
            return;
        if (!this.passwordManager.hasMasterPassword()) {
            // First time setup
            dialogTitle.textContent = 'Set Master Password';
            dialogBody.innerHTML = `
        <div class="password-form">
          <div class="password-form-group">
            <label>Create a master password to protect your saved passwords</label>
            <input type="password" id="master-password" placeholder="Master password">
          </div>
          <div class="password-form-group">
            <input type="password" id="master-password-confirm" placeholder="Confirm password">
          </div>
          <div class="password-form-buttons">
            <button class="btn-primary" id="btn-set-master">Set Password</button>
          </div>
        </div>
      `;
            document.getElementById('btn-set-master')?.addEventListener('click', () => {
                const password = document.getElementById('master-password').value;
                const confirm = document.getElementById('master-password-confirm').value;
                if (password.length < 4) {
                    alert('Password must be at least 4 characters');
                    return;
                }
                if (password !== confirm) {
                    alert('Passwords do not match');
                    return;
                }
                this.passwordManager.setMasterPassword(password);
                this.showPasswordDialog(); // Refresh dialog
            });
        }
        else if (!this.passwordManager.isPasswordManagerUnlocked()) {
            // Need to unlock
            dialogTitle.textContent = 'Unlock Password Manager';
            dialogBody.innerHTML = `
        <div class="password-form">
          <div class="password-form-group">
            <label>Enter your master password</label>
            <input type="password" id="unlock-password" placeholder="Master password">
          </div>
          <div class="password-form-buttons">
            <button class="btn-primary" id="btn-unlock">Unlock</button>
          </div>
        </div>
      `;
            document.getElementById('btn-unlock')?.addEventListener('click', () => {
                const password = document.getElementById('unlock-password').value;
                if (this.passwordManager.unlock(password)) {
                    this.showPasswordDialog(); // Refresh dialog
                }
                else {
                    alert('Incorrect password');
                }
            });
        }
        else {
            // Show password manager
            dialogTitle.textContent = 'Password Manager';
            this.renderPasswordList(dialogBody);
        }
        dialog.classList.remove('hidden');
    }
    renderPasswordList(container) {
        const entries = this.passwordManager.getAllEntries();
        const currentTab = this.tabManager.getActiveTab();
        const currentUrl = currentTab?.url || '';
        let html = `
      <div class="password-form" style="margin-bottom: 16px;">
        <div class="password-form-group">
          <label>Save password for current site</label>
          <input type="text" id="save-username" placeholder="Username or email">
        </div>
        <div class="password-form-group">
          <input type="password" id="save-password" placeholder="Password">
        </div>
        <div class="password-form-buttons">
          <button class="btn-primary" id="btn-save-password">Save Password</button>
          <button class="btn-secondary" id="btn-lock">Lock</button>
        </div>
      </div>
    `;
        if (entries.length > 0) {
            html += `<div class="password-list">`;
            for (const entry of entries) {
                html += `
          <div class="password-item" data-id="${entry.id}">
            <div class="password-item-info">
              <div class="password-item-domain">${entry.domain}</div>
              <div class="password-item-username">${entry.username}</div>
            </div>
            <div class="password-item-actions">
              <button class="password-item-btn copy" title="Copy password">📋</button>
              <button class="password-item-btn delete" title="Delete">🗑</button>
            </div>
          </div>
        `;
            }
            html += `</div>`;
        }
        else {
            html += `<div class="empty-state">No saved passwords yet</div>`;
        }
        container.innerHTML = html;
        // Save password button
        document.getElementById('btn-save-password')?.addEventListener('click', () => {
            const username = document.getElementById('save-username').value.trim();
            const password = document.getElementById('save-password').value;
            if (!username || !password) {
                alert('Please enter both username and password');
                return;
            }
            if (this.passwordManager.savePassword(currentUrl, username, password)) {
                this.renderPasswordList(container);
                this.updatePasswordButtonState(currentUrl);
            }
        });
        // Lock button
        document.getElementById('btn-lock')?.addEventListener('click', () => {
            this.passwordManager.lock();
            document.getElementById('password-dialog')?.classList.add('hidden');
        });
        // Delete buttons
        container.querySelectorAll('.password-item-btn.delete').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const item = e.target.closest('.password-item');
                const id = item?.getAttribute('data-id');
                if (id && confirm('Delete this password?')) {
                    this.passwordManager.deletePassword(id);
                    this.renderPasswordList(container);
                }
            });
        });
        // Copy buttons
        container.querySelectorAll('.password-item-btn.copy').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const item = e.target.closest('.password-item');
                const domain = item?.querySelector('.password-item-domain')?.textContent;
                const username = item?.querySelector('.password-item-username')?.textContent;
                if (domain && username) {
                    const passwords = this.passwordManager.getPasswordsForUrl(`https://${domain}`);
                    const match = passwords.find(p => p.username === username);
                    if (match) {
                        navigator.clipboard.writeText(match.password);
                        alert('Password copied to clipboard');
                    }
                }
            });
        });
    }
    updatePasswordButtonState(url) {
        const btn = document.getElementById('btn-password');
        if (!btn)
            return;
        if (this.passwordManager.isPasswordManagerUnlocked()) {
            const passwords = this.passwordManager.getPasswordsForUrl(url);
            if (passwords.length > 0) {
                btn.classList.add('has-password');
                btn.textContent = '🔓';
            }
            else {
                btn.classList.remove('has-password');
                btn.textContent = '🔒';
            }
        }
        else {
            btn.classList.remove('has-password');
            btn.textContent = '🔒';
        }
    }
    setupToolbarAutoHide() {
        const toolbar = document.getElementById('toolbar');
        const hoverTrigger = document.getElementById('hover-trigger');
        let hideTimeout = null;
        const showToolbar = () => {
            if (hideTimeout) {
                clearTimeout(hideTimeout);
                hideTimeout = null;
            }
            toolbar?.classList.remove('hidden');
        };
        const hideToolbar = () => {
            hideTimeout = window.setTimeout(() => {
                toolbar?.classList.add('hidden');
            }, 500);
        };
        // Show when mouse enters trigger zone
        hoverTrigger?.addEventListener('mouseenter', showToolbar);
        // Show when mouse is over toolbar
        toolbar?.addEventListener('mouseenter', showToolbar);
        // Start hide timer when mouse leaves toolbar
        toolbar?.addEventListener('mouseleave', hideToolbar);
    }
    onTabChange(tab) {
        const existingWebview = document.querySelector(`webview[data-tab-id="${tab.id}"]`);
        if (!existingWebview) {
            this.webviewManager.createWebview(tab);
        }
        else {
            this.webviewManager.reloadUnloadedTab(tab.id);
        }
        this.webviewManager.setActiveWebview(tab.id);
        this.addressBar.setUrl(tab.url);
        document.title = `${tab.title} - Yieum Browser`;
    }
    createNewTab(url) {
        const tab = this.tabManager.createTab(url || 'https://www.google.com');
        this.webviewManager.createWebview(tab);
        this.webviewManager.setActiveWebview(tab.id);
    }
    setupWindowControls() {
        document.getElementById('btn-minimize')?.addEventListener('click', () => {
            window.electronAPI.minimize();
        });
        document.getElementById('btn-maximize')?.addEventListener('click', () => {
            window.electronAPI.maximize();
        });
        document.getElementById('btn-close')?.addEventListener('click', () => {
            window.electronAPI.close();
        });
    }
    setupKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            // Ctrl/Cmd + T: New tab
            if ((e.ctrlKey || e.metaKey) && e.key === 't') {
                e.preventDefault();
                this.createNewTab();
            }
            // Ctrl/Cmd + W: Close tab
            if ((e.ctrlKey || e.metaKey) && e.key === 'w') {
                e.preventDefault();
                const activeTab = this.tabManager.getActiveTab();
                if (activeTab) {
                    this.tabManager.closeTab(activeTab.id);
                }
            }
            // Ctrl/Cmd + L: Focus address bar
            if ((e.ctrlKey || e.metaKey) && e.key === 'l') {
                e.preventDefault();
                this.addressBar.focus();
            }
            // Ctrl/Cmd + R: Reload
            if ((e.ctrlKey || e.metaKey) && e.key === 'r') {
                e.preventDefault();
                this.webviewManager.reload();
            }
            // Alt + Left: Back
            if (e.altKey && e.key === 'ArrowLeft') {
                e.preventDefault();
                this.webviewManager.goBack();
            }
            // Alt + Right: Forward
            if (e.altKey && e.key === 'ArrowRight') {
                e.preventDefault();
                this.webviewManager.goForward();
            }
            // F5: Reload
            if (e.key === 'F5') {
                e.preventDefault();
                this.webviewManager.reload();
            }
        });
    }
    setupNewWindowHandler() {
        window.addEventListener('open-new-tab', ((e) => {
            this.createNewTab(e.detail.url);
        }));
    }
    checkLowSpecMode() {
        this.lowSpecMode = localStorage.getItem('lowSpecMode') === 'true';
        if (this.lowSpecMode) {
            this.enableLowSpecMode();
        }
    }
    enableLowSpecMode() {
        const memoryMonitor = document.getElementById('memory-monitor');
        if (memoryMonitor) {
            memoryMonitor.classList.remove('hidden');
            this.startMemoryMonitoring();
        }
    }
    startMemoryMonitoring() {
        const updateMemory = async () => {
            try {
                const usage = await window.electronAPI.getMemoryUsage();
                const usedMB = Math.round(usage.heapUsed / 1024 / 1024);
                const memoryEl = document.getElementById('memory-usage');
                if (memoryEl) {
                    memoryEl.textContent = `${usedMB} MB`;
                }
                if (usedMB > 500 && this.tabManager.getAllTabs().length > 1) {
                    this.webviewManager.unloadInactiveTabs(true);
                }
            }
            catch (error) {
                console.error('Failed to get memory usage:', error);
            }
        };
        setInterval(updateMemory, 5000);
        updateMemory();
    }
}
// Initialize browser when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    document.body.classList.add(`platform-${window.electronAPI.platform}`);
    new YieumBrowser();
});
