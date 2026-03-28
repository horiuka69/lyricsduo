import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';

// Ensure the auth session completes properly in Expo Go
WebBrowser.maybeCompleteAuthSession();

/**
 * Spotify OAuth 2.0 PKCE Discovery Document
 * PKCE = no client secret needed (safe for mobile)
 */
export const spotifyDiscovery: AuthSession.DiscoveryDocument = {
    authorizationEndpoint: 'https://accounts.spotify.com/authorize',
    tokenEndpoint: 'https://accounts.spotify.com/api/token',
};

/**
 * Required Spotify scopes for Lyrical
 */
export const SPOTIFY_SCOPES = [
    'user-read-email',
    'user-read-private',
    'user-read-recently-played',
    'user-top-read',
    'user-read-playback-state',
    'user-read-currently-playing',
    'user-modify-playback-state',
    'user-library-read',
    'playlist-read-private',
    'playlist-read-collaborative',
    'streaming',
];

/**
 * Generates the redirect URI for the current environment.
 * In Expo Go, this is based on the local IP.
 * In prod builds, this uses the `lyrical://` scheme.
 */
export const getRedirectUri = () =>
    AuthSession.makeRedirectUri({
        scheme: 'lyrical',
        path: 'callback',
    });

/**
 * Token response type (subset we care about)
 */
export interface SpotifyTokens {
    accessToken: string;
    refreshToken?: string;
    expiresAt?: number; // epoch ms
}

/**
 * Exchange a code for tokens using the token endpoint.
 * This is handled automatically by expo-auth-session's useAuthRequest
 * when using PKCE, but we can also do it manually if needed.
 */
export const exchangeCodeForTokens = async (
    code: string,
    codeVerifier: string,
    clientId: string,
    redirectUri: string
): Promise<SpotifyTokens> => {
    const response = await fetch(spotifyDiscovery.tokenEndpoint!, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
            grant_type: 'authorization_code',
            code,
            redirect_uri: redirectUri,
            client_id: clientId,
            code_verifier: codeVerifier,
        }).toString(),
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error_description || 'Token exchange failed');
    }

    return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        expiresAt: Date.now() + data.expires_in * 1000,
    };
};

/**
 * Refresh an expired access token
 */
export const refreshAccessToken = async (
    refreshToken: string,
    clientId: string
): Promise<SpotifyTokens> => {
    const response = await fetch(spotifyDiscovery.tokenEndpoint!, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
            grant_type: 'refresh_token',
            refresh_token: refreshToken,
            client_id: clientId,
        }).toString(),
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error_description || 'Token refresh failed');
    }

    return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token ?? refreshToken,
        expiresAt: Date.now() + data.expires_in * 1000,
    };
};
