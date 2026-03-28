/**
 * Lyrical — Design Tokens
 * Dark-mode first palette inspired by Spotify's lyric view
 * with Duolingo-style accent colors for gamification.
 */

export const Colors = {
    // ─── Backgrounds ──────────────────────────────────────────
    bg: {
        primary: '#0A0A0F',       // near-black canvas
        secondary: '#12121A',     // card / elevated surface
        tertiary: '#1A1A28',      // input fields / subtle surface
        overlay: 'rgba(0,0,0,0.72)', // modal backdrop
    },

    // ─── Text ─────────────────────────────────────────────────
    text: {
        primary: '#F0F0F5',       // high-contrast white
        secondary: '#9898AD',     // muted / inactive lyrics
        tertiary: '#5A5A72',      // placeholder / hint
        accent: '#1DB954',        // Spotify green for active
        glow: '#58D68D',          // lighter green for glow effects
    },

    // ─── Accents ──────────────────────────────────────────────
    accent: {
        green: '#1DB954',         // primary CTA / active lyric
        greenDark: '#148F3F',
        purple: '#8B5CF6',        // XP / gamification
        purpleLight: '#A78BFA',
        pink: '#EC4899',          // streak / hearts
        amber: '#F59E0B',         // coins / rewards
        cyan: '#06B6D4',          // info / translation
    },

    // ─── Gradients (as arrays for LinearGradient) ─────────────
    gradient: {
        hero: ['#0A0A0F', '#1A1028', '#0A0A0F'] as const,
        card: ['rgba(139,92,246,0.12)', 'rgba(29,185,84,0.08)'] as const,
        activeLine: ['rgba(29,185,84,0.0)', 'rgba(29,185,84,0.15)', 'rgba(29,185,84,0.0)'] as const,
        bottomSheet: ['#16162A', '#0F0F1A'] as const,
    },

    // ─── Borders & Dividers ───────────────────────────────────
    border: {
        subtle: 'rgba(255,255,255,0.06)',
        medium: 'rgba(255,255,255,0.12)',
        accent: 'rgba(29,185,84,0.40)',
    },
} as const;

export const Spacing = {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
} as const;

export const FontSize = {
    caption: 11,
    small: 13,
    body: 15,
    subtitle: 17,
    h3: 20,
    title: 22,
    h2: 26,
    hero: 28,
    display: 34,
} as const;

export const BorderRadius = {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    full: 999,
} as const;
