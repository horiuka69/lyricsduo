/**
 * ┌──────────────────────────────────────────────────────────┐
 * │  Lyrical — Configuration                                │
 * │                                                         │
 * │  Fill in your API keys below to enable integrations.    │
 * │  See README for setup instructions.                     │
 * └──────────────────────────────────────────────────────────┘
 */

export const ENV = {
    /**
     * Spotify Client ID
     * Get it from: https://developer.spotify.com/dashboard
     * 1. Create an app → copy the Client ID
     * 2. Add redirect URIs in the Spotify Dashboard:
     *    - lyrical://callback
     *    - exp://10.0.0.202:8081  (your local Expo Go IP — may differ)
     */
    SPOTIFY_CLIENT_ID: '991ee01c27fd476381791adabebc3328',

    /**
     * Google Gemini API Key (free tier available!)
     * Get it from: https://aistudio.google.com/apikey
     */
    GEMINI_API_KEY: 'AIzaSyAEj3FLPA1fz_gk8LT3Brb3Hv7yivTgYdU',
} as const;
