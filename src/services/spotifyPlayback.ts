/**
 * Spotify Playback Engine (Hardened)
 * Cleaned and simplified playback control.
 */

export interface SpotifyDevice {
    id: string;
    is_active: boolean;
    is_private_session: boolean;
    is_restricted: boolean;
    name: string;
    type: string;
    volume_percent: number;
}

export interface SpotifyPlaybackState {
    device: SpotifyDevice;
    repeat_state: 'off' | 'track' | 'context';
    shuffle_state: boolean;
    is_playing: boolean;
    progress_ms: number;
    item: {
        id: string;
        name: string;
        uri: string;
        duration_ms: number;
        artists: { name: string }[];
        album: {
            name: string;
            images: { url: string }[];
        };
    } | null;
}

const PLAYER_URL = 'https://api.spotify.com/v1/me/player';
const FETCH_TIMEOUT = 30000; // 30 seconds timeout

const playerFetch = async (
    accessToken: string,
    endpoint: string,
    method: 'GET' | 'PUT' | 'POST' = 'GET',
    body?: any
): Promise<Response> => {
    // Determine path: blank for status, or /something for actions
    const path = endpoint ? (endpoint.startsWith('/') ? endpoint : `/${endpoint}`) : '';
    const url = `${PLAYER_URL}${path}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT);

    try {
        const res = await fetch(url, {
            method,
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
            },
            ...(body ? { body: JSON.stringify(body) } : {}),
            signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!res.ok && res.status !== 204) {
            const errorText = await res.text().catch(() => 'No error body');
            throw new Error(`Spotify API Error ${res.status}: ${errorText}`);
        }

        return res;
    } catch (err: any) {
        clearTimeout(timeoutId);
        if (err.name === 'AbortError') {
            throw new Error('Spotify API request timed out');
        }
        throw err;
    }
};

// ─── Control Methods ──────────────────────────────────────────

export const getPlaybackState = async (accessToken: string) => {
    const res = await playerFetch(accessToken, '', 'GET');
    if (res.status === 204 || !res.ok) return null;
    return res.json();
};

export const startPlayback = async (
    accessToken: string,
    uris: string[],
    deviceId?: string,
    positionMs?: number
) => {
    let endpoint = '/play';
    if (deviceId) endpoint += `?device_id=${deviceId}`;

    const body: any = { uris };
    if (positionMs !== undefined) body.position_ms = positionMs;

    const res = await playerFetch(accessToken, endpoint, 'PUT', body);
    return res.ok;
};

export const startContextPlayback = async (
    accessToken: string,
    contextUri: string,
    deviceId?: string,
    trackUri?: string
) => {
    let endpoint = '/play';
    if (deviceId) endpoint += `?device_id=${deviceId}`;

    const body: any = { context_uri: contextUri };
    if (trackUri) body.offset = { uri: trackUri };

    const res = await playerFetch(accessToken, endpoint, 'PUT', body);
    return res.ok;
};

export const pausePlayback = async (accessToken: string, deviceId?: string) => {
    const endpoint = deviceId ? `/pause?device_id=${deviceId}` : '/pause';
    const res = await playerFetch(accessToken, endpoint, 'PUT');
    return res.ok;
};

export const resumePlayback = async (accessToken: string, deviceId?: string) => {
    const endpoint = deviceId ? `/play?device_id=${deviceId}` : '/play';
    const res = await playerFetch(accessToken, endpoint, 'PUT');
    return res.ok;
};

export const skipToNext = async (accessToken: string, deviceId?: string) => {
    const endpoint = deviceId ? `/next?device_id=${deviceId}` : '/next';
    const res = await playerFetch(accessToken, endpoint, 'POST');
    return res.ok;
};

export const skipToPrevious = async (accessToken: string, deviceId?: string) => {
    const endpoint = deviceId ? `/previous?device_id=${deviceId}` : '/previous';
    const res = await playerFetch(accessToken, endpoint, 'POST');
    return res.ok;
};

export const setShuffle = async (accessToken: string, state: boolean) => {
    const res = await playerFetch(accessToken, `/shuffle?state=${state}`, 'PUT');
    return res.ok;
};

export const setRepeat = async (accessToken: string, state: string) => {
    const res = await playerFetch(accessToken, `/repeat?state=${state}`, 'PUT');
    return res.ok;
};

export const getDevices = async (accessToken: string) => {
    const res = await playerFetch(accessToken, '/devices', 'GET');
    if (!res.ok) return [];
    const data = await res.json();
    return data.devices || [];
};

export const seekPlayback = async (accessToken: string, positionMs: number) => {
    const res = await playerFetch(accessToken, `/seek?position_ms=${Math.floor(positionMs)}`, 'PUT');
    return res.ok;
};

export const transferPlayback = async (accessToken: string, deviceId: string, play: boolean = false) => {
    const res = await playerFetch(accessToken, '', 'PUT', {
        device_ids: [deviceId],
        play
    });
    return res.ok;
};

export const getQueue = async (accessToken: string) => {
    const res = await playerFetch(accessToken, '/queue', 'GET');
    if (!res.ok) return null;
    return res.json();
};
