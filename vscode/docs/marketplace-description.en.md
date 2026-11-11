# Jaewon K9s — VS Code Marketplace description

Jaewon K9s is a free extension that launches K9s in the VS Code integrated terminal and lets you select a local or remote Kubernetes context first. It is independently improved and distributed for free by jaewon, a developer from South Korea.

## Version 0.1.11

On Windows, launches with a UTF-8 console and narrow ambiguous-character widths for intact borders, with full colors enabled by default. The README also explains the K9s `noIcons: true` option for hiding command and search prompt icons.

## Features

- Search local and remote kubeconfig contexts in one picker and review each context's type, current status, cluster, and API endpoint.
- Pass the selected context explicitly to K9s to avoid unintentionally using the default context.
- Scroll over the precise zoom control in the K9s sidebar to change the font size by 1px. Small deltas accumulate and rapid bursts are limited. Enter an exact size or use +/− and Reset. Native Ctrl+wheel zoom is disabled by default; if you explicitly enabled `terminal.integrated.mouseWheelZoom`, turn it off in Settings. Font size changes apply to all integrated terminals.
- Configure the kubectl/K9s executable paths and an optional kubeconfig file.
- Localized commands and settings for Korean, English, Japanese, and Simplified Chinese.

## Requirements

Requires VS Code 1.90 or later and the contexts you want to use. After extension installation, startup activation automatically downloads missing K9s and kubectl from official sources, verifies SHA-256, and installs them in extension storage. Initial setup needs internet access, without administrator privileges or PATH changes. Windows, macOS, and Linux x64/arm64 are supported; existing installations and custom paths take priority. Remote connectivity depends on the host's network, VPN, authentication plugins, and credentials.

Scroll over the precise zoom control in the K9s sidebar to change the font size by 1px. Small deltas accumulate and rapid bursts are limited. Enter an exact size or use +/− and Reset. Native Ctrl+wheel zoom is disabled by default; if you explicitly enabled `terminal.integrated.mouseWheelZoom`, turn it off in Settings. Font size changes apply to all integrated terminals.

## Privacy and security

Context discovery runs locally on the host. The extension does not upload or persist kubeconfig contents. It passes the selected context to K9s and relies on the user's local Kubernetes authentication configuration. Connect only to trusted clusters.

## Author and license

This extension is independently improved and shared for free by jaewon, a developer from South Korea, to make everyday Kubernetes work a little more convenient. You are welcome to use it for personal or company projects, and the MIT License lets you inspect, modify, and redistribute its source. The extension does not bundle K9s or represent the K9s project. K9s and Kubernetes trademarks and licenses remain with their respective owners.
