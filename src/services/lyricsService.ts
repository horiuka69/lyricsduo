/**
 * LRCLIB — Free Synced Lyrics API
 * https://lrclib.net
 *
 * No API key required! Returns LRC-format synchronized lyrics.
 */

import { LyricLine } from '../types/song';

const LRCLIB_BASE = 'https://lrclib.net/api';

// ─── Types ────────────────────────────────────────────────────

interface LrcLibResult {
    id: number;
    trackName: string;
    artistName: string;
    albumName: string;
    duration: number;
    instrumental: boolean;
    plainLyrics: string | null;
    syncedLyrics: string | null;
}

// ─── LRC Parser ───────────────────────────────────────────────

/**
 * Parses LRC format timestamps into milliseconds.
 * Format: [mm:ss.xx] or [mm:ss.xxx]
 */
const parseLrcTimestamp = (timestamp: string): number => {
    const match = timestamp.match(/\[(\d+):(\d+)\.(\d+)\]/);
    if (!match) return 0;

    const minutes = parseInt(match[1], 10);
    const seconds = parseInt(match[2], 10);
    // Handle both 2-digit (centiseconds) and 3-digit (milliseconds)
    let ms = parseInt(match[3], 10);
    if (match[3].length === 2) ms *= 10; // Convert centiseconds to ms

    return minutes * 60 * 1000 + seconds * 1000 + ms;
};

/**
 * Parses an LRC-formatted string into an array of LyricLines.
 *
 * Input format:
 *   [00:04.50] First line of lyrics
 *   [00:08.20] Second line
 *
 * Output: Array of { id, startTime, endTime, text, translation }
 */
export const parseLrcToLyricLines = (
    lrcText: string,
    totalDurationMs?: number
): LyricLine[] => {
    const lines = lrcText
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0);

    const parsed: Array<{ startTime: number; text: string }> = [];

    for (const line of lines) {
        const match = line.match(/^\[(\d+:\d+\.\d+)\]\s*(.*)$/);
        if (!match) continue;

        const startTime = parseLrcTimestamp(`[${match[1]}]`);
        const text = match[2].trim();

        // Skip empty lines or metadata tags
        if (!text || text.startsWith('[')) continue;

        parsed.push({ startTime, text });
    }

    // Sort by start time (should already be sorted, but just in case)
    parsed.sort((a, b) => a.startTime - b.startTime);

    // Compute endTime for each line (start of next line)
    return parsed.map((line, index, arr) => ({
        id: index + 1,
        startTime: line.startTime,
        endTime:
            index < arr.length - 1
                ? arr[index + 1].startTime
                : totalDurationMs ?? line.startTime + 5000,
        text: line.text,
        translation: '', // Filled by AI on demand
    }));
};

/**
 * Parses plain (unsynced) lyrics into LyricLines with estimated timestamps.
 */
const parsePlainLyrics = (
    plainText: string,
    totalDurationMs: number
): LyricLine[] => {
    const lines = plainText
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

    if (lines.length === 0) return [];

    const interval = totalDurationMs / lines.length;

    return lines.map((text, index) => ({
        id: index + 1,
        startTime: Math.round(index * interval),
        endTime: Math.round((index + 1) * interval),
        text,
        translation: '',
    }));
};

// ─── API Functions ────────────────────────────────────────────

/**
 * Search for lyrics on LRCLIB by track name and artist.
 * Prefers synced lyrics; falls back to plain lyrics.
 */
export const fetchLyrics = async (
    trackName: string,
    artistName: string,
    albumName?: string,
    durationSeconds?: number
): Promise<{ lyrics: LyricLine[]; isSynced: boolean } | null> => {
    try {
        // Try exact match first
        const exactParams = new URLSearchParams({
            track_name: trackName,
            artist_name: artistName,
        });
        if (albumName) exactParams.set('album_name', albumName);
        if (durationSeconds) exactParams.set('duration', durationSeconds.toString());

        let response = await fetch(`${LRCLIB_BASE}/get?${exactParams}`, {
            headers: { 'User-Agent': 'Lyrical App v1.0' },
        });

        let result: LrcLibResult | null = null;

        if (response.ok) {
            result = await response.json();
        } else {
            // Fall back to search
            const searchParams = new URLSearchParams({
                track_name: trackName,
                artist_name: artistName,
            });

            response = await fetch(`${LRCLIB_BASE}/search?${searchParams}`, {
                headers: { 'User-Agent': 'Lyrical App v1.0' },
            });

            if (response.ok) {
                const results: LrcLibResult[] = await response.json();
                // Prefer results with synced lyrics
                result =
                    results.find((r) => r.syncedLyrics) ?? results[0] ?? null;
            }
        }

        if (!result) return null;

        const totalDurationMs = (durationSeconds ?? result.duration ?? 200) * 1000;

        // Prefer synced lyrics
        if (result.syncedLyrics) {
            return {
                lyrics: parseLrcToLyricLines(result.syncedLyrics, totalDurationMs),
                isSynced: true,
            };
        }

        // Fall back to plain lyrics with estimated timing
        if (result.plainLyrics) {
            return {
                lyrics: parsePlainLyrics(result.plainLyrics, totalDurationMs),
                isSynced: false,
            };
        }

        return null;
    } catch (error) {
        console.error('LRCLIB fetch error:', error);
        return null;
    }
};
