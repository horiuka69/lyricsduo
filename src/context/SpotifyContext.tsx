import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import * as AuthSession from 'expo-auth-session';
import {
    spotifyDiscovery,
    SPOTIFY_SCOPES,
    getRedirectUri,
    SpotifyTokens,
    refreshAccessToken,
} from '../services/spotifyAuth';
import { ENV } from '../config/env';

// ─── Context Shape ────────────────────────────────────────────

interface SpotifyContextType {
    /** Whether the user is authenticated with Spotify */
    isAuthenticated: boolean;
    /** The current access token (null if not authed) */
    accessToken: string | null;
    /** Whether we are in the process of authenticating */
    isLoading: boolean;
    /** The redirect URI (needed for Spotify Dashboard config) */
    redirectUri: string;
    /** Initiate Spotify login */
    login: () => Promise<void>;
    /** Log out / clear tokens */
    logout: () => void;
    /** Manually trigger a token refresh */
    refreshSpotifyToken: () => Promise<string | null>;
    /** Error message if auth failed */
    error: string | null;
}

const SpotifyContext = createContext<SpotifyContextType>({
    isAuthenticated: false,
    accessToken: null,
    isLoading: false,
    redirectUri: '',
    login: async () => { },
    logout: () => { },
    refreshSpotifyToken: async () => null,
    error: null,
});

export const useSpotify = () => useContext(SpotifyContext);

// ─── Provider ─────────────────────────────────────────────────

export const SpotifyProvider: React.FC<{ children: React.ReactNode }> = ({
    children,
}) => {
    const [tokens, setTokens] = useState<SpotifyTokens | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const redirectUri = getRedirectUri();
    const clientId = ENV.SPOTIFY_CLIENT_ID;

    // ─── Auth Request (PKCE) ─────────────────────────────────
    // We join scopes into a single string to ensure consistent formatting
    const scopeString = SPOTIFY_SCOPES.join(' ');

    const [request, response, promptAsync] = AuthSession.useAuthRequest(
        {
            clientId,
            scopes: SPOTIFY_SCOPES,
            usePKCE: true,
            redirectUri,
            extraParams: {
                show_dialog: 'true',
                // Enforce the scopes in the raw query param just in case
                scope: scopeString,
            },
        },
        spotifyDiscovery
    );

    useEffect(() => {
        if (request) {
            console.log('[SpotifyAuth] Final scope string:', scopeString);
            console.log('[SpotifyAuth] Redirect URI:', redirectUri);
        }
    }, [request, redirectUri]);

    // ─── Handle Auth Response ────────────────────────────────
    useEffect(() => {
        if (!response) return;

        if (response.type === 'success') {
            // PKCE code flow: response has params.code, NOT authentication
            const code = response.params?.code;

            if (code && request?.codeVerifier) {
                // Exchange authorization code for access + refresh tokens
                AuthSession.exchangeCodeAsync(
                    {
                        clientId,
                        code,
                        redirectUri,
                        extraParams: {
                            code_verifier: request.codeVerifier,
                        },
                    },
                    spotifyDiscovery
                )
                    .then((tokenResponse) => {
                        setTokens({
                            accessToken: tokenResponse.accessToken,
                            refreshToken: tokenResponse.refreshToken ?? undefined,
                            expiresAt: tokenResponse.expiresIn
                                ? Date.now() + tokenResponse.expiresIn * 1000
                                : undefined,
                        });
                        setError(null);
                    })
                    .catch((err: any) => {
                        console.error('Token exchange failed:', err);
                        setError(err.message ?? 'Token exchange failed');
                    })
                    .finally(() => {
                        setIsLoading(false);
                    });
                return; // Don't setIsLoading(false) yet — waiting for exchange
            } else if (response.authentication) {
                // Fallback: some flows return tokens directly
                const { accessToken, refreshToken, expiresIn } = response.authentication;
                setTokens({
                    accessToken,
                    refreshToken: refreshToken ?? undefined,
                    expiresAt: expiresIn ? Date.now() + expiresIn * 1000 : undefined,
                });
                setError(null);
            }
        } else if (response.type === 'error') {
            setError(response.error?.message ?? 'Authentication failed');
        }

        setIsLoading(false);
    }, [response]);

    // ─── Token Refresh ───────────────────────────────────────
    useEffect(() => {
        if (!tokens?.expiresAt || !tokens.refreshToken) return;

        const timeUntilExpiry = tokens.expiresAt - Date.now();
        // Refresh 7 minutes before expiry for safety
        const refreshIn = Math.max(timeUntilExpiry - 7 * 60 * 1000, 0);

        const timer = setTimeout(async () => {
            try {
                console.log('[SpotifyAuth] Executing silent token refresh...');
                const newTokens = await refreshAccessToken(
                    tokens.refreshToken!,
                    clientId
                );
                setTokens(newTokens);
            } catch (err) {
                console.error('Token refresh failed:', err);
                // If refresh fails, we don't clear immediately, we wait for next attempt
            }
        }, refreshIn);

        return () => clearTimeout(timer);
    }, [tokens?.expiresAt, tokens?.refreshToken]);

    // ─── Actions ─────────────────────────────────────────────
    const login = useCallback(async () => {
        if (!clientId) {
            setError(
                'Spotify Client ID is not configured. Edit src/config/env.ts'
            );
            return;
        }

        setIsLoading(true);
        setError(null);

        try {
            await promptAsync();
        } catch (err: any) {
            setError(err.message ?? 'Failed to start Spotify login');
            setIsLoading(false);
        }
    }, [promptAsync, clientId]);

    const logout = useCallback(() => {
        setTokens(null);
        setError(null);
    }, []);

    const refreshSpotifyToken = useCallback(async () => {
        if (!tokens?.refreshToken) return null;
        try {
            console.log('[SpotifyAuth] Manual refresh requested...');
            const newTokens = await refreshAccessToken(tokens.refreshToken, clientId);
            setTokens(newTokens);
            return newTokens.accessToken;
        } catch (err: any) {
            console.error('Manual token refresh failed:', err.message);
            if (err.message?.includes('revoked') || err.message?.includes('expired')) {
                console.log('[SpotifyAuth] Refresh token is dead. Logging out.');
                setTokens(null);
            }
            return null;
        }
    }, [tokens?.refreshToken, clientId]);

    return (
        <SpotifyContext.Provider
            value={{
                isAuthenticated: !!tokens?.accessToken,
                accessToken: tokens?.accessToken ?? null,
                isLoading,
                redirectUri,
                login,
                logout,
                refreshSpotifyToken,
                error,
            }}
        >
            {children}
        </SpotifyContext.Provider>
    );
};

export default SpotifyContext;
