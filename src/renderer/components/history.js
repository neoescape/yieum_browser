const STORAGE_KEY = 'yieum_history';
const RETENTION_DAYS = 7;
export class HistoryManager {
    constructor() {
        this.history = [];
        this.loadHistory();
        this.cleanOldEntries();
    }
    loadHistory() {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                this.history = JSON.parse(stored);
            }
        }
        catch (e) {
            console.error('Failed to load history:', e);
            this.history = [];
        }
    }
    saveHistory() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.history));
        }
        catch (e) {
            console.error('Failed to save history:', e);
        }
    }
    cleanOldEntries() {
        const cutoffTime = Date.now() - (RETENTION_DAYS * 24 * 60 * 60 * 1000);
        this.history = this.history.filter(entry => entry.visitedAt > cutoffTime);
        this.saveHistory();
    }
    addEntry(url, title) {
        // Skip empty, about:blank, data: URLs
        if (!url || url === 'about:blank' || url.startsWith('data:')) {
            return;
        }
        // Remove existing entry with same URL
        this.history = this.history.filter(entry => entry.url !== url);
        // Add new entry at the beginning
        this.history.unshift({
            url,
            title: title || url,
            visitedAt: Date.now()
        });
        // Keep only last 100 entries
        if (this.history.length > 100) {
            this.history = this.history.slice(0, 100);
        }
        this.saveHistory();
    }
    search(query) {
        if (!query || query.length < 1) {
            // Return recent 5 entries
            return this.history.slice(0, 5);
        }
        const lowerQuery = query.toLowerCase();
        return this.history
            .filter(entry => entry.url.toLowerCase().includes(lowerQuery) ||
            entry.title.toLowerCase().includes(lowerQuery))
            .slice(0, 8); // Max 8 suggestions
    }
    getRecentEntries(count = 5) {
        return this.history.slice(0, count);
    }
}
