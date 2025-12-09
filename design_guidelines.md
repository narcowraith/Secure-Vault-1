# Design Guidelines: Encrypted File Storage Application

## Design Approach: Terminal Hacker Aesthetic
**Primary Inspiration**: Classic terminal interfaces (Unix/Linux CLI, retro hacker terminals from 80s/90s)
**Core Principle**: Blend nostalgic command-line aesthetics with modern web usability while maintaining bulletproof security and functionality.

## Typography System

**Font Family**: Monospace fonts exclusively
- Primary: 'JetBrains Mono', 'Fira Code', 'Courier New', monospace
- All text elements use monospace for authentic terminal feel
- Font sizes: text-xs (10px), text-sm (12px), text-base (14px), text-lg (16px), text-xl (18px), text-2xl (24px)
- Font weights: Keep minimal - font-normal (400) and font-bold (700) only
- Line height: leading-relaxed (1.625) for terminal-style readability

## Layout System

**Spacing Primitives**: Tailwind units of 1, 2, 4, 6, and 8
- Component padding: p-4, p-6
- Section margins: m-4, m-8
- Element spacing: gap-2, gap-4
- Terminal borders: border-2

**Container Strategy**:
- Full viewport height application: h-screen
- Fixed header/footer with scrollable content area
- Max content width: max-w-6xl for main terminal window
- Responsive: Full width on mobile, contained on desktop

## Core Component Library

### Authentication Screen
- Centered login terminal window (max-w-md)
- ASCII art logo/header at top
- WebAuthn/Trezor integration prompt styled as terminal command
- Loading states shown as animated "..." or terminal cursor
- Error messages displayed as terminal error output (e.g., "ERROR: Authentication failed")

### Main Application Layout
**Terminal Window Structure**:
- Header bar: Application title, user info, session timer (fixed top)
- Command prompt area: Breadcrumb navigation styled as file path (e.g., "/home/user/documents")
- Main content area: File listing in terminal table format
- Status bar: Connection status, encryption indicators (fixed bottom)

### File Browser Interface
**Terminal Directory Listing**:
- Table format with columns: [ICON] [FILENAME] [SIZE] [MODIFIED] [ACTIONS]
- Row hover: Subtle highlight with scan-line effect
- File type indicators: ASCII symbols (📁 → [DIR], 📄 → [FILE])
- Encrypted filename display with monospace alignment
- Actions as terminal commands: [VIEW] [DOWNLOAD] [DELETE]

### Upload Interface
**Terminal-Style Dropzone**:
- Large bordered drop area with dashed border
- ASCII art upload icon
- Terminal-style progress bars during upload (e.g., "████████░░ 80%")
- Real-time encryption status: "ENCRYPTING... AES-256-GCM"
- Completion message: "SUCCESS: File encrypted and stored"

### Modals/Dialogs
- Styled as terminal windows/popup boxes
- Border with header bar showing modal title
- Monospace text content
- Button options as terminal command format: [Y/N] or [CONFIRM]/[CANCEL]

## Terminal Effects & Visual Elements

**Scan-line Effect**: Subtle horizontal lines overlay across entire interface
**Cursor Animation**: Blinking block cursor on active input fields
**Text Shadow/Glow**: Subtle glow effect on text for CRT monitor authenticity
**ASCII Borders**: Use box-drawing characters for panels and sections
**Startup Animation**: Brief boot sequence on application load showing authentication steps

## Security Visual Indicators

**Encryption Status Icons**:
- 🔒 Locked (encrypted)
- 🔓 Processing
- ⚠️ Warning states
- ✓ Success confirmations

**Trezor Connection Indicator**:
- Fixed position indicator showing device connection status
- Pulsing animation when awaiting user confirmation on device
- Clear "CONNECTED" / "DISCONNECTED" states

**Audit Log Terminal**:
- Bottom panel or expandable section
- Scrolling terminal log of all operations
- Timestamp + Action format: "[2024-01-15 14:32:01] FILE_UPLOADED: document.pdf"
- Color-coded by severity (info, warning, error)

## Interactive States

**Button States**:
- Default: Outlined with terminal border
- Hover: Inverted colors with subtle glow
- Active: Slight scale down
- Disabled: Dimmed with strikethrough text

**Input Fields**:
- Bordered text inputs with inline cursor
- Focus state: Enhanced border brightness
- Validation: Terminal-style error messages below field

**Loading States**:
- Animated ASCII spinner or progress bar
- "LOADING..." with animated dots
- Terminal-style status messages

## Navigation

**File Path Breadcrumbs**: Displayed as Unix-style path (e.g., "/root/encrypted/documents")
**Back/Forward**: Arrow symbols or terminal commands like "[←BACK]"
**Menu**: Minimal top-right hamburger or terminal command list

## Responsive Behavior

**Desktop (lg:)**: Full terminal interface with all panels visible
**Tablet (md:)**: Collapsible sidebar, main content remains centered
**Mobile**: Stacked single-column layout, simplified file list, bottom action buttons

## Color Palette Note
Terminal theme with dark background and bright accent text as specified in requirements. Exact values to be determined in implementation phase.

## Critical Design Principles

1. **Authenticity Over Decoration**: Every element should feel functional, not decorative
2. **Information Density**: Display maximum useful information without clutter
3. **Security Transparency**: Always show encryption status and authentication state
4. **Minimal Animations**: Only functional animations (loading, status changes)
5. **Accessibility**: Ensure contrast ratios meet WCAG standards despite terminal aesthetic