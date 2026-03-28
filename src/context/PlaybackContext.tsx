import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { AppState, Linking, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
    getPlaybackState,
    startPlayback,
    startContextPlayback,
    pausePlayback,
    resumePlayback,
    seekPlayback,
    skipToNext,
    skipToPrevious,
    setShuffle,
    setRepeat,
    getDevices,
    transferPlayback,
} from '../services/spotifyPlayback';
import { useSpotify } from './SpotifyContext';

// ─── Types ────────────────────────────────────────────────────

export interface CurrentTrack {
    id: string;
    name: string;
    artistName: string;
    albumName: string;
    coverUrl: string;
    durationMs: number;
    uri: string;
}

interface PlaybackContextType {
    currentTrack: CurrentTrack | null;
    isPlaying: boolean;
    currentTimeMs: number;
    durationMs: number;
    shuffleState: boolean;
    repeatState: 'off' | 'context' | 'track';
    isConnected: boolean;
    deviceName: string;
    needsWakeup: boolean;
    isSyncing: boolean;

    play: (trackUri?: string, trackList?: string[], positionMs?: number) => Promise<void>;
    playContext: (contextUri: string, trackUri?: string) => Promise<void>;
    pause: () => Promise<void>;
    toggle: () => Promise<void>;
    skipNext: () => Promise<void>;
    skipPrevious: () => Promise<void>;
    seek: (ms: number) => void;
    toggleShuffle: () => Promise<void>;
    cycleRepeat: () => Promise<void>;
    syncNow: () => Promise<void>;
    wakeSpotify: () => Promise<void>;
}

const PlaybackContext = createContext<PlaybackContextType | undefined>(undefined);

export const usePlayback = () => {
    const context = useContext(PlaybackContext);
    if (!context) throw new Error('usePlayback must be used within a PlaybackProvider');
    return context;
};

// ─── Constants ────────────────────────────────────────────────

const SYNC_INTERVAL = 3000;
const STORAGE_KEY_DEVICE = 'lyrical_last_device_id';

export const PlaybackProvider: React.FC<{ children: React.ReactNode }> = ({
    children,
}) => {
    const { accessToken: spotifyToken, refreshSpotifyToken, logout } = useSpotify();
    const [accessToken, setAccessToken] = useState(spotifyToken);

    useEffect(() => {
        setAccessToken(spotifyToken);
    }, [spotifyToken]);

    // UI state
    const [currentTrack, setCurrentTrack] = useState<CurrentTrack | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTimeMs, setCurrentTimeMs] = useState(0);
    const [durationMs, setDurationMs] = useState(0);
    const [shuffleState, setShuffleState] = useState(false);
    const [repeatState, setRepeatState] = useState<'off' | 'context' | 'track'>('off');
    const [isConnected, setIsConnected] = useState(false);
    const [deviceName, setDeviceName] = useState('');
    const [needsWakeup, setNeedsWakeup] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);

    // Internal tracker refs
    const lastTrackUriRef = useRef<string | null>(null);
    const lastPositionMsRef = useRef(0);
    const lastSyncAtRef = useRef(0);
    const isPlayingRef = useRef(false);
    const lastDeviceIdRef = useRef<string | null>(null);
    const lastExplicitUrisRef = useRef<string[]>([]);
    const syncTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const isBusyRef = useRef(false);
    const busyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // ─── Persistence ──────────────────────────────────────────

    useEffect(() => {
        AsyncStorage.getItem(STORAGE_KEY_DEVICE).then(id => {
            if (id) {
                console.log('[Playback] Restored device ID from storage:', id);
                lastDeviceIdRef.current = id;
            }
        });
    }, []);

    const saveDeviceId = async (id: string) => {
        lastDeviceIdRef.current = id;
        await AsyncStorage.setItem(STORAGE_KEY_DEVICE, id).catch(() => { });
    };

    // ─── Internal Helpers ─────────────────────────────────────

    const unlockBusy = () => {
        isBusyRef.current = false;
        setIsSyncing(false);
        if (busyTimerRef.current) clearTimeout(busyTimerRef.current);
    };

    const syncWithSpotify = useCallback(async () => {
        if (!accessToken || isBusyRef.current) return;
        try {
            const state = await getPlaybackState(accessToken);
            if (!state) {
                // Occasional device check when no state found
                const devices = await getDevices(accessToken).catch(() => []);
                if (devices.length > 0) {
                    setIsConnected(true);
                    setNeedsWakeup(false);
                    const activeDevice = devices.find((d: any) => d.is_active) || devices[0];
                    if (activeDevice) saveDeviceId(activeDevice.id);
                } else {
                    setIsConnected(false);
                }
                setIsPlaying(false);
                isPlayingRef.current = false;
                return;
            }

            setNeedsWakeup(false);
            setIsConnected(true);
            setIsPlaying(state.is_playing);
            isPlayingRef.current = state.is_playing;
            setShuffleState(state.shuffle_state);
            setRepeatState(state.repeat_state);

            if (state.device) {
                setDeviceName(state.device.name);
                saveDeviceId(state.device.id);
            }

            if (state.item) {
                const track: CurrentTrack = {
                    id: state.item.id,
                    name: state.item.name,
                    artistName: state.item.artists?.map((a: any) => a.name).join(', ') ?? 'Unknown',
                    albumName: state.item.album?.name ?? '',
                    coverUrl: state.item.album?.images?.[0]?.url ?? '',
                    durationMs: state.item.duration_ms,
                    uri: state.item.uri,
                };

                if (track.uri !== lastTrackUriRef.current) {
                    lastTrackUriRef.current = track.uri;
                    lastPositionMsRef.current = 0;
                }

                setCurrentTrack(track);
                setDurationMs(track.durationMs);

                // Internal sync for smooth interpolation
                setCurrentTimeMs(state.progress_ms);
                lastPositionMsRef.current = state.progress_ms;
                lastSyncAtRef.current = Date.now();
            }
        } catch (err: any) {
            // Noise suppression
            if (!err.message?.includes('timeout') && !err.message?.includes('Network')) {
                console.warn('[Sync] Loop Error:', err.message);
            }
        }
    }, [accessToken]);

    const executeCommand = useCallback(async (
        commandName: string,
        command: (token: string, deviceId?: string) => Promise<any>,
        retryCount = 0
    ): Promise<boolean> => {
        if (!accessToken) return false;

        if (isBusyRef.current && retryCount === 0) {
            console.log(`[Playback] ${commandName} -> BUSY (Skipping)`);
            return false;
        }

        console.log(`[Playback] ${commandName} -> ATTEMPT ${retryCount + 1}`);
        isBusyRef.current = true;
        setIsSyncing(true);

        if (busyTimerRef.current) clearTimeout(busyTimerRef.current);
        busyTimerRef.current = setTimeout(unlockBusy, 10000);

        try {
            // 1. Fetch available devices
            const devices = await getDevices(accessToken).catch(() => []);
            console.log(`[Playback] ${commandName} -> Devices Found:`, devices.length);

            let target = devices.find((d: any) => d.is_active)
                || devices.find((d: any) => d.id === lastDeviceIdRef.current)
                || devices[0];

            if (target) {
                const deviceId = target.id;
                saveDeviceId(deviceId);
                console.log(`[Playback] ${commandName} -> Targeting: ${target.name} (${deviceId})`);

                if (!target.is_active) {
                    console.log(`[Playback] ${commandName} -> Activating device...`);
                    await transferPlayback(accessToken, deviceId, false).catch(() => { });
                    await new Promise(r => setTimeout(r, 1500));
                }

                console.log(`[Playback] ${commandName} -> Dispatching to Web API...`);
                await command(accessToken, deviceId);
            } else {
                // 2. RESCUE: If no devices listed, we immediately try to wake the app
                console.log(`[Playback] ${commandName} -> NO DEVICES. Waking Spotify App...`);
                await wakeSpotify();

                // Optional: blindly try to dispatch anyway for some background listeners
                await command(accessToken, undefined).catch(() => { });
            }

            console.log(`[Playback] ${commandName} -> SUCCESS`);
            setNeedsWakeup(false);
            unlockBusy();
            return true;
        } catch (err: any) {
            const msg = (err.message || '').toLowerCase();
            console.error(`[Playback] ${commandName} -> FAIL:`, msg);

            if ((msg.includes('401') || msg.includes('403')) && retryCount < 1) {
                console.log(`[Playback] ${commandName} -> Retrying with Session Refresh...`);
                const newToken = await refreshSpotifyToken();
                if (newToken) {
                    setAccessToken(newToken);
                    unlockBusy();
                    return executeCommand(commandName, command, retryCount + 1);
                }
            }

            if (msg.includes('404') || msg.includes('restriction') || msg.includes('active')) {
                setNeedsWakeup(true);
            }

            unlockBusy();
            return false;
        }
    }, [accessToken, refreshSpotifyToken]);

    // ─── Playback Commands ────────────────────────────────────

    const wakeSpotify = useCallback(async () => {
        Alert.alert(
            "Redirecting to Spotify",
            "Lyrical needs to open Spotify to start your music. After Spotify opens, please come back here to continue your exercise! 🎵",
            [
                {
                    text: "Open Spotify",
                    onPress: async () => {
                        let uri = lastTrackUriRef.current || 'spotify:home';
                        // Ensure uri is a proper scheme
                        if (uri.startsWith('track:')) uri = `spotify:${uri}`;

                        await Linking.openURL(uri).catch(() => {
                            // Fallback for tracks
                            if (uri.includes('track')) {
                                const id = uri.split(':').pop();
                                Linking.openURL(`https://open.spotify.com/track/${id}`);
                            } else {
                                Alert.alert('Spotify Not Found', 'Please install the official Spotify app.');
                            }
                        });
                    }
                },
                { text: "Cancel", style: 'cancel' }
            ]
        );
    }, []);

    const play = useCallback(async (trackUri?: string, trackList?: string[], positionMs?: number) => {
        const uri = trackUri || lastTrackUriRef.current || currentTrack?.uri;
        const pos = positionMs !== undefined ? positionMs : lastPositionMsRef.current;

        if (!uri) {
            console.warn('[Playback] play() aborted: No track context available.');
            return;
        }

        console.log(`[Playback] UI_PLAY_REQUEST: ${uri} at ${pos}ms`);

        const success = await executeCommand('PLAY', async (token, deviceId) => {
            let uris = trackList || lastExplicitUrisRef.current;
            if (uris.length === 0 || !uris.includes(uri)) {
                uris = [uri];
            }

            // Sync queue reordering
            const idx = uris.indexOf(uri);
            const ordered = idx !== -1 ? [...uris.slice(idx), ...uris.slice(0, idx)] : [uri];

            lastExplicitUrisRef.current = uris;
            lastTrackUriRef.current = uri;
            lastPositionMsRef.current = pos;

            await startPlayback(token, ordered, deviceId, Math.round(pos));
            setIsPlaying(true);
            isPlayingRef.current = true;
            lastSyncAtRef.current = Date.now();
        });

        if (!success) {
            console.log('[Playback] Play failed, attempting to wake Spotify app...');
            await wakeSpotify();
        } else {
            setTimeout(syncWithSpotify, 800);
            setTimeout(syncWithSpotify, 2500);
        }
    }, [executeCommand, syncWithSpotify, currentTrack, wakeSpotify]);

    const playContext = useCallback(async (contextUri: string, trackUri?: string) => {
        console.log(`[Playback] UI_CONTEXT_PLAY_REQUEST: ${contextUri} (track: ${trackUri})`);

        const success = await executeCommand('PLAY_CONTEXT', async (token, deviceId) => {
            await startContextPlayback(token, contextUri, deviceId, trackUri);
            setIsPlaying(true);
            isPlayingRef.current = true;
            lastSyncAtRef.current = Date.now();
        });

        if (!success) {
            await wakeSpotify();
        } else {
            setTimeout(syncWithSpotify, 1000);
        }
    }, [executeCommand, syncWithSpotify, wakeSpotify]);

    const pause = useCallback(async () => {
        const success = await executeCommand('PAUSE', async (token, deviceId) => {
            await pausePlayback(token, deviceId);
            setIsPlaying(false);
            isPlayingRef.current = false;
        });
        if (success) setTimeout(syncWithSpotify, 600);
    }, [executeCommand, syncWithSpotify]);

    const toggle = useCallback(async () => {
        if (isPlaying) await pause();
        else await play();
    }, [isPlaying, pause, play]);

    const skipNext = useCallback(async () => {
        const success = await executeCommand('NEXT', async (token, deviceId) => {
            await skipToNext(token, deviceId);
        });
        if (success) setTimeout(syncWithSpotify, 1200);
    }, [executeCommand, syncWithSpotify]);

    const skipPrevious = useCallback(async () => {
        const success = await executeCommand('PREVIOUS', async (token, deviceId) => {
            await skipToPrevious(token, deviceId);
        });
        if (success) setTimeout(syncWithSpotify, 1200);
    }, [executeCommand, syncWithSpotify]);

    const seek = useCallback((ms: number) => {
        if (!accessToken) return;
        const clamped = Math.max(0, Math.min(ms, durationMs));
        setCurrentTimeMs(clamped);
        lastPositionMsRef.current = clamped;
        lastSyncAtRef.current = Date.now();
        seekPlayback(accessToken, clamped).catch(() => { });
    }, [accessToken, durationMs]);

    const toggleShuffle = useCallback(async () => {
        if (!accessToken) return;
        setShuffleState(s => !s);
        await setShuffle(accessToken, !shuffleState).catch(() => { });
    }, [accessToken, shuffleState]);

    const cycleRepeat = useCallback(async () => {
        if (!accessToken) return;
        const map: Record<string, 'off' | 'context' | 'track'> = {
            off: 'context',
            context: 'track',
            track: 'off'
        };
        const newState = map[repeatState];
        setRepeatState(newState);
        await setRepeat(accessToken, newState).catch(() => { });
    }, [accessToken, repeatState]);

    // ─── Lifecycle ────────────────────────────────────────────

    useEffect(() => {
        if (accessToken) {
            syncWithSpotify();
            syncTimerRef.current = setInterval(syncWithSpotify, SYNC_INTERVAL);
        }
        return () => {
            if (syncTimerRef.current) clearInterval(syncTimerRef.current);
        };
    }, [accessToken, syncWithSpotify]);

    useEffect(() => {
        const timer = setInterval(() => {
            if (isPlayingRef.current) {
                const now = Date.now();
                const interPos = lastPositionMsRef.current + (now - lastSyncAtRef.current);
                setCurrentTimeMs(interPos);
            }
        }, 125);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const sub = AppState.addEventListener('change', (state) => {
            if (state === 'active') syncWithSpotify();
        });
        return () => sub.remove();
    }, [syncWithSpotify]);

    return (
        <PlaybackContext.Provider
            value={{
                currentTrack,
                isPlaying,
                currentTimeMs,
                durationMs,
                shuffleState,
                repeatState,
                isConnected,
                deviceName,
                needsWakeup,
                isSyncing,
                play,
                playContext,
                pause,
                toggle,
                skipNext,
                skipPrevious,
                seek,
                toggleShuffle,
                cycleRepeat,
                syncNow: syncWithSpotify,
                wakeSpotify,
            }}
        >
            {children}
        </PlaybackContext.Provider>
    );
};
