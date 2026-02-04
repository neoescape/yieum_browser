// Password entry interface
export interface PasswordEntry {
  id: string;
  domain: string;
  username: string;
  password: string; // encrypted
  createdAt: number;
  updatedAt: number;
}

const STORAGE_KEY = 'yieum_passwords';

export class PasswordManager {
  private passwords: PasswordEntry[] = [];
  private encryptionKey: string | null = null;
  private isUnlocked: boolean = false;

  constructor() {
    this.loadPasswords();
  }

  // Simple encryption using XOR + Base64 (for demo purposes)
  // In production, use Web Crypto API with AES-GCM
  private encrypt(text: string, key: string): string {
    let result = '';
    for (let i = 0; i < text.length; i++) {
      result += String.fromCharCode(text.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    }
    return btoa(result);
  }

  private decrypt(encoded: string, key: string): string {
    try {
      const text = atob(encoded);
      let result = '';
      for (let i = 0; i < text.length; i++) {
        result += String.fromCharCode(text.charCodeAt(i) ^ key.charCodeAt(i % key.length));
      }
      return result;
    } catch {
      return '';
    }
  }

  private loadPasswords(): void {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        this.passwords = JSON.parse(stored);
      }
    } catch (e) {
      console.error('Failed to load passwords:', e);
      this.passwords = [];
    }
  }

  private savePasswords(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.passwords));
    } catch (e) {
      console.error('Failed to save passwords:', e);
    }
  }

  // Check if master password is set
  hasMasterPassword(): boolean {
    return localStorage.getItem('yieum_master_hash') !== null;
  }

  // Set master password (first time setup)
  setMasterPassword(password: string): boolean {
    if (this.hasMasterPassword()) {
      return false;
    }
    // Store hash of master password
    const hash = this.simpleHash(password);
    localStorage.setItem('yieum_master_hash', hash);
    this.encryptionKey = password;
    this.isUnlocked = true;
    return true;
  }

  // Verify and unlock with master password
  unlock(password: string): boolean {
    const storedHash = localStorage.getItem('yieum_master_hash');
    if (!storedHash) {
      return false;
    }
    const hash = this.simpleHash(password);
    if (hash === storedHash) {
      this.encryptionKey = password;
      this.isUnlocked = true;
      return true;
    }
    return false;
  }

  // Lock the password manager
  lock(): void {
    this.encryptionKey = null;
    this.isUnlocked = false;
  }

  isPasswordManagerUnlocked(): boolean {
    return this.isUnlocked;
  }

  // Simple hash function (for demo - use proper crypto in production)
  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString(36);
  }

  private generateId(): string {
    return `pwd-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private extractDomain(url: string): string {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname;
    } catch {
      return url;
    }
  }

  // Save a new password
  savePassword(url: string, username: string, password: string): boolean {
    if (!this.isUnlocked || !this.encryptionKey) {
      return false;
    }

    const domain = this.extractDomain(url);
    const encryptedPassword = this.encrypt(password, this.encryptionKey);

    // Check if entry exists for this domain + username
    const existingIndex = this.passwords.findIndex(
      p => p.domain === domain && p.username === username
    );

    if (existingIndex >= 0) {
      // Update existing
      this.passwords[existingIndex].password = encryptedPassword;
      this.passwords[existingIndex].updatedAt = Date.now();
    } else {
      // Add new
      this.passwords.push({
        id: this.generateId(),
        domain,
        username,
        password: encryptedPassword,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
    }

    this.savePasswords();
    return true;
  }

  // Get passwords for a domain
  getPasswordsForUrl(url: string): { username: string; password: string }[] {
    if (!this.isUnlocked || !this.encryptionKey) {
      return [];
    }

    const domain = this.extractDomain(url);
    return this.passwords
      .filter(p => p.domain === domain)
      .map(p => ({
        username: p.username,
        password: this.decrypt(p.password, this.encryptionKey!)
      }));
  }

  // Get all saved domains
  getAllDomains(): string[] {
    return [...new Set(this.passwords.map(p => p.domain))];
  }

  // Delete a password entry
  deletePassword(id: string): boolean {
    const index = this.passwords.findIndex(p => p.id === id);
    if (index >= 0) {
      this.passwords.splice(index, 1);
      this.savePasswords();
      return true;
    }
    return false;
  }

  // Get all entries (for management UI)
  getAllEntries(): PasswordEntry[] {
    return this.passwords.map(p => ({
      ...p,
      password: '********' // Don't expose actual password
    }));
  }
}
