# Yieum Browser

A lightweight, cross-platform web browser built with Electron and TypeScript.

![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-blue)
![License](https://img.shields.io/badge/license-MIT-green)

## Features

- **Dark Theme** - Eye-friendly dark UI design
- **Auto-hide Toolbar** - Maximizes screen space, shows on mouse hover at top
- **Multi-tab Browsing** - Up to 5 tabs with easy navigation
- **Password Manager** - Built-in password storage with master password encryption
- **URL Autocomplete** - 7-day browsing history for quick access
- **Session Persistence** - Cookies and login sessions are preserved
- **Google Login Support** - Compatible with Google OAuth
- **Low-spec Mode** - Optimized for systems with 4GB RAM or less
- **Cross-platform** - Works on macOS, Windows, and Linux

## Installation

### Pre-built Binaries

Download the latest release from the [Releases](https://github.com/neoescape/yieum_browser/releases) page.

### Build from Source

```bash
# Clone the repository
git clone https://github.com/neoescape/yieum_browser.git
cd yieum_browser

# Install dependencies
npm install

# Run in development mode
npm run dev

# Build for your platform
npm run build:mac    # macOS
npm run build:win    # Windows
npm run build:linux  # Linux
```

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl/Cmd + T` | New tab |
| `Ctrl/Cmd + W` | Close tab |
| `Ctrl/Cmd + L` | Focus address bar |
| `Ctrl/Cmd + R` | Reload page |
| `Alt + ←` | Go back |
| `Alt + →` | Go forward |
| `F5` | Reload page |

## Tech Stack

- **Framework**: Electron
- **Language**: TypeScript
- **UI**: HTML/CSS (Custom dark theme)
- **Build**: electron-builder

## Project Structure

```
yieum-browser/
├── src/
│   ├── main/           # Main process (Electron)
│   ├── renderer/       # Renderer process (UI)
│   │   ├── components/ # UI components
│   │   └── styles/     # CSS styles
│   └── preload/        # Preload scripts
├── assets/             # Icons and images
└── release/            # Build output
```

## Low-spec Mode

For systems with limited resources, run with the `--low-spec` flag:

```bash
./Yieum\ Browser --low-spec
```

This disables hardware acceleration and enables memory optimization features:
- Memory usage monitoring
- Automatic unloading of inactive tabs
- Periodic cache cleanup

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Author

[neoescape](https://github.com/neoescape)
