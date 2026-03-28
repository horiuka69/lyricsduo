/**
 * Spotify Web API Client (Hardened Core)
 * Re-implemented from scratch for maximum reliability.
 */

import { SPOTIFY_SCOPES } from './spotifyAuth';

const BASE_URL = 'https://api.spotify.com/v1';

// ─── Types ────────────────────────────────────────────────────

export interface SpotifyImage {
    url: string;
    width: number;
    height: number;
}

export interface SpotifyArtist {
    id: string;
    name: string;
}

export interface SpotifyAlbum {
    id: string;
    name: string;
    images: SpotifyImage[];
}

export interface SpotifyTrack {
    id: string;
    name: string;
    artists: SpotifyArtist[];
    album: SpotifyAlbum;
    duration_ms: number;
    uri: string;
    preview_url?: string | null;
}

export interface SpotifyPlaylist {
    id: string;
    name: string;
    description: string | null;
    images: SpotifyImage[];
    uri: string;
    owner?: { display_name: string };
    tracks?: { total: number };
}

export interface SpotifySearchResult {
    tracks: {
        items: SpotifyTrack[];
    };
}

export interface SpotifyUserProfile {
    id: string;
    display_name: string;
    product: string;
}

// ─── Hardened Fetch ───────────────────────────────────────────

const spotifyFetch = async <T>(
    endpoint: string,
    accessToken: string,
    params?: Record<string, string | number>
): Promise<T> => {
    // 1. Ensure absolute URL without double slashes
    const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    let url = `${BASE_URL}${path}`;

    // 2. Manual query builder for maximum compatibility
    if (params) {
        const queryStrings = Object.entries(params)
            .filter(([_, v]) => v !== undefined && v !== null)
            .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);

        if (queryStrings.length > 0) {
            url += '?' + queryStrings.join('&');
        }
    }

    // console.debug('[Spotify] Requesting:', url);
    console.log(`[Spotify-API-Debug] 🛰️ Fetching: ${url}`);

    const response = await fetch(url, {
        method: 'GET',
        headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Accept': 'application/json',
        },
    });

    if (!response.ok) {
        const errorText = await response.text().catch(() => 'No body');
        console.error(`[Spotify-API-Debug] 🚨 FAIL | GET ${path} | Status ${response.status} | Body: ${errorText}`);
        throw new Error(`Spotify API Error ${response.status}`);
    }

    return response.json() as Promise<T>;
};

// ─── API Methods ──────────────────────────────────────────────

/**
 * Search Tracks (Fixed implementation)
 */
export const searchTracks = async (
    query: string,
    accessToken: string
): Promise<SpotifyTrack[]> => {
    if (!query || !query.trim()) return [];

    const result = await spotifyFetch<SpotifySearchResult>('/search', accessToken, {
        q: query.trim(),
        type: 'track',
    });

    return result.tracks?.items || [];
};

/**
 * Get User Playlists
 */
export const getUserPlaylists = async (
    accessToken: string,
    limit = 50
): Promise<SpotifyPlaylist[]> => {
    const safeLimit = Math.floor(Math.max(1, Math.min(Number(limit) || 50, 50)));
    const result = await spotifyFetch<{ items: SpotifyPlaylist[] }>('/me/playlists', accessToken, {
        limit: String(safeLimit),
    });

    // Deduplicate
    const seen = new Set<string>();
    return (result.items || []).filter(p => {
        if (seen.has(p.id)) return false;
        seen.add(p.id);
        return true;
    });
};

/**
 * Get Playlist Tracks
 */
export const getPlaylistTracks = async (
    playlistId: string,
    accessToken: string
): Promise<SpotifyTrack[]> => {
    const result = await spotifyFetch<{ items: { track: SpotifyTrack }[] }>(
        `/playlists/${playlistId}/tracks`,
        accessToken
    );
    return (result.items || []).map(i => i.track).filter(Boolean);
};

/**
 * Get Recently Played
 */
export const getRecentlyPlayed = async (
    accessToken: string,
    limit = 20
): Promise<SpotifyTrack[]> => {
    const safeLimit = Math.floor(Math.max(1, Math.min(Number(limit) || 20, 50)));
    const result = await spotifyFetch<{ items: { track: SpotifyTrack }[] }>('/me/player/recently-played', accessToken, {
        limit: String(safeLimit),
    });

    // Deduplicate by track ID
    const seen = new Set<string>();
    return (result.items || [])
        .map(i => i.track)
        .filter(track => {
            if (seen.has(track.id)) return false;
            seen.add(track.id);
            return true;
        });
};

/**
 * Get user's top tracks.
 */
export const getTopTracks = async (
    accessToken: string,
    timeRange: 'short_term' | 'medium_term' | 'long_term' = 'short_term',
    limit = 20
): Promise<SpotifyTrack[]> => {
    const safeLimit = Math.floor(Math.max(1, Math.min(Number(limit) || 20, 50)));
    const result = await spotifyFetch<{ items: SpotifyTrack[] }>('/me/top/tracks', accessToken, {
        time_range: timeRange,
        limit: String(safeLimit),
    });

    // Deduplicate
    const seen = new Set<string>();
    return (result.items || []).filter(t => {
        if (seen.has(t.id)) return false;
        seen.add(t.id);
        return true;
    });
};

/**
 * Get Featured Playlists (Made For You)
 */
export const getFeaturedPlaylists = async (
    accessToken: string,
    limit = 20
): Promise<SpotifyPlaylist[]> => {
    try {
        const safeLimit = Math.floor(Math.max(1, Math.min(Number(limit) || 20, 50)));
        const result = await spotifyFetch<{ playlists: { items: SpotifyPlaylist[] } }>('/browse/featured-playlists', accessToken, {
            limit: String(safeLimit),
        });

        // Deduplicate
        const seen = new Set<string>();
        return (result.playlists?.items || []).filter(p => {
            if (seen.has(p.id)) return false;
            seen.add(p.id);
            return true;
        });
    } catch {
        return [];
    }
};

/**
 * Get User Profile
 */
export const getUserProfile = async (accessToken: string): Promise<SpotifyUserProfile> => {
    return spotifyFetch<SpotifyUserProfile>('/me', accessToken);
};

// ─── Formatting Helpers ─────────────────────────────────────

export const getTrackCoverUrl = (track: SpotifyTrack): string => {
    return track.album?.images?.[0]?.url || '';
};

export const getPlaylistCoverUrl = (playlist: SpotifyPlaylist): string => {
    return playlist.images?.[0]?.url || '';
};

export const getArtistNames = (track: SpotifyTrack): string => {
    return track.artists?.map(a => a.name).join(', ') || 'Unknown Artist';
};
