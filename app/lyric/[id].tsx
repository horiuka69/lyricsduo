import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
    View,
    Text,
    FlatList,
    StyleSheet,
    Image,
    TouchableOpacity,
    ActivityIndicator,
    Linking,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import BottomSheet from '@gorhom/bottom-sheet';
import LyricLineComponent from '../../src/components/LyricLine';
import WordTapSheet from '../../src/components/WordTapSheet';
import PlaybackControls from '../../src/components/PlaybackControls';
import ProgressBar from '../../src/components/ProgressBar';
import { fetchLyrics } from '../../src/services/lyricsService';
import { getWordExplanation } from '../../src/utils/aiPrompt';
import { usePlayback } from '../../src/context/PlaybackContext';
import { WordExplanation, LyricLine } from '../../src/types/song';
import { Colors, FontSize, Spacing, BorderRadius } from '../../src/theme/colors';

export default function LyricScreen() {
    const params = useLocalSearchParams<{
        id: string;
        name: string;
        artist: string;
        album: string;
        cover: string;
        previewUrl: string;
        duration: string;
        spotifyUri: string;
    }>();

    const insets = useSafeAreaInsets();

    // Use global playback context
    const {
        isPlaying,
        currentTimeMs,
        durationMs,
        shuffleState,
        repeatState,
        toggle: togglePlayPause,
        skipNext: next,
        skipPrevious: previous,
        seek,
        toggleShuffle,
        cycleRepeat,
        play,
        currentTrack,
        isSyncing,
    } = usePlayback();

    // ─── Derive display info from global currentTrack, fallback to params ───
    const trackName = currentTrack?.name ?? params.name ?? 'Unknown';
    const artistName = currentTrack?.artistName ?? params.artist ?? 'Unknown';
    const albumName = currentTrack?.albumName ?? params.album ?? '';
    const coverUrl = currentTrack?.coverUrl ?? params.cover ?? '';
    const spotifyUri = currentTrack?.uri ?? params.spotifyUri ?? '';
    const effectiveDuration = durationMs > 0
        ? durationMs
        : parseInt(params.duration ?? '0', 10);

    // Track the currently displayed track ID to detect song changes
    const displayedTrackId = currentTrack?.id ?? params.id ?? '';

    // ─── Lyrics State ───────────────────────────────────────
    const [lyrics, setLyrics] = useState<LyricLine[]>([]);
    const [isSynced, setIsSynced] = useState(false);
    const [isLoadingLyrics, setIsLoadingLyrics] = useState(true);
    const [lyricsError, setLyricsError] = useState<string | null>(null);
    const [lyricsTrackId, setLyricsTrackId] = useState<string>('');

    // ─── Bottom Sheet State ─────────────────────────────────
    const bottomSheetRef = useRef<BottomSheet>(null);
    const [wordExplanation, setWordExplanation] = useState<WordExplanation | null>(null);
    const [isLoadingExplanation, setIsLoadingExplanation] = useState(false);

    // ─── Lyric List Ref ─────────────────────────────────────
    const flatListRef = useRef<FlatList<LyricLine>>(null);

    useEffect(() => {
        const uri = params.spotifyUri;
        if (uri && !currentTrack) {
            play(uri);
        }
    }, []);

    // ────────────────────────────────────────────────────────
    // Fetch lyrics — re-fetch whenever the track changes
    // ────────────────────────────────────────────────────────
    useEffect(() => {
        // Don't re-fetch if we already have lyrics for this track
        if (displayedTrackId === lyricsTrackId && lyrics.length > 0) return;
        if (!trackName || trackName === 'Unknown') return;

        let cancelled = false;

        const loadLyrics = async () => {
            setIsLoadingLyrics(true);
            setLyricsError(null);
            setLyrics([]);

            try {
                const durationSec = Math.round(effectiveDuration / 1000);
                const result = await fetchLyrics(
                    trackName,
                    artistName,
                    albumName,
                    durationSec
                );

                if (cancelled) return;

                if (result && result.lyrics.length > 0) {
                    setLyrics(result.lyrics);
                    setIsSynced(result.isSynced);
                    setLyricsTrackId(displayedTrackId);
                } else {
                    setLyricsError('This song cannot be played since it doesn\'t have available lyrics.');
                }
            } catch (err: any) {
                if (!cancelled) {
                    setLyricsError('Failed to load lyrics. Try again later.');
                    console.error('Lyrics fetch error:', err);
                }
            } finally {
                if (!cancelled) setIsLoadingLyrics(false);
            }
        };

        loadLyrics();
        return () => { cancelled = true; };
    }, [displayedTrackId, trackName, artistName]);

    // ────────────────────────────────────────────────────────
    // Determine active lyric line
    // ────────────────────────────────────────────────────────
    const activeLineIndex = useMemo(() => {
        if (!lyrics.length || !isSynced) return -1;
        for (let i = lyrics.length - 1; i >= 0; i--) {
            if (currentTimeMs >= lyrics[i].startTime) return i;
        }
        return -1;
    }, [currentTimeMs, lyrics, isSynced]);

    // Auto-scroll to active line
    useEffect(() => {
        if (activeLineIndex >= 0 && flatListRef.current && isSynced) {
            flatListRef.current.scrollToIndex({
                index: activeLineIndex,
                animated: true,
                viewPosition: 0.35,
            });
        }
    }, [activeLineIndex, isSynced]);

    // ────────────────────────────────────────────────────────
    // Word Tap → AI explanation
    // ────────────────────────────────────────────────────────
    const handleWordTap = useCallback(
        async (word: string, fullLine: string) => {
            const cleanWord = word.replace(/[.,!?;:'"()\[\]{}]/g, '');
            if (!cleanWord) return;

            setIsLoadingExplanation(true);
            setWordExplanation(null);
            bottomSheetRef.current?.snapToIndex(0);

            try {
                const explanation = await getWordExplanation(cleanWord, fullLine);
                setWordExplanation(explanation);
            } catch (error) {
                console.error('Failed to get word explanation:', error);
                setWordExplanation({
                    word: cleanWord,
                    literal: 'Error loading',
                    context: 'Something went wrong. Try tapping again!',
                    emoji: '😅',
                });
            } finally {
                setIsLoadingExplanation(false);
            }
        },
        []
    );

    // ────────────────────────────────────────────────────────
    // Progress
    // ────────────────────────────────────────────────────────
    const linesProgress = lyrics.length > 0 && activeLineIndex >= 0
        ? (activeLineIndex + 1) / lyrics.length
        : 0;

    // ────────────────────────────────────────────────────────
    // Render
    // ────────────────────────────────────────────────────────
    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            {/* ─── Top Bar ───────────────────────────────────── */}
            <View style={styles.topBar}>
                <TouchableOpacity
                    onPress={() => router.back()}
                    style={styles.topBarButton}
                    activeOpacity={0.7}
                >
                    <Ionicons name="chevron-back" size={24} color={Colors.text.primary} />
                </TouchableOpacity>

                <View style={styles.topBarCenter}>
                    <Text style={styles.topBarTitle} numberOfLines={1}>{trackName}</Text>
                    <Text style={styles.topBarSubtitle} numberOfLines={1}>{artistName}</Text>
                </View>

                {spotifyUri ? (
                    <TouchableOpacity
                        style={styles.spotifyButton}
                        onPress={() => Linking.openURL(spotifyUri)}
                        activeOpacity={0.7}
                    >
                        <Ionicons name="musical-note" size={18} color={Colors.accent.green} />
                    </TouchableOpacity>
                ) : (
                    <View style={{ width: 36 }} />
                )}
            </View>

            {/* ─── Song Header ───────────────────────────────── */}
            <View style={styles.songHeader}>
                {coverUrl ? (
                    <Image source={{ uri: coverUrl }} style={styles.miniCover} />
                ) : (
                    <View style={[styles.miniCover, styles.coverPlaceholder]}>
                        <Ionicons name="musical-note" size={24} color={Colors.text.tertiary} />
                    </View>
                )}
                <View style={styles.songHeaderInfo}>
                    <Text style={styles.albumName} numberOfLines={1}>{albumName}</Text>
                    <Text style={styles.tapHint}>
                        {isSynced ? '🎯 Synced lyrics' : '📝 Lyrics'} · Tap any word for AI
                    </Text>
                </View>
            </View>

            {/* ─── Progress Bar ───────────────────────────────── */}
            {lyrics.length > 0 && isSynced && (
                <ProgressBar
                    progress={linesProgress}
                    label="Lyrics Progress"
                    valueText={`${Math.max(0, activeLineIndex + 1)}/${lyrics.length} lines`}
                    color={Colors.accent.purple}
                />
            )}

            {/* ─── Lyrics Area ───────────────────────────────── */}
            {isLoadingLyrics ? (
                <View style={styles.centerContent}>
                    <ActivityIndicator size="large" color={Colors.accent.green} />
                    <Text style={styles.loadingText}>Finding lyrics...</Text>
                </View>
            ) : lyricsError ? (
                <View style={styles.centerContent}>
                    <Ionicons name="musical-notes-outline" size={48} color={Colors.text.tertiary} />
                    <Text style={styles.errorTextLarge}>{lyricsError}</Text>
                </View>
            ) : (
                <FlatList
                    ref={flatListRef}
                    data={lyrics}
                    keyExtractor={(item) => item.id.toString()}
                    contentContainerStyle={styles.lyricsContent}
                    showsVerticalScrollIndicator={false}
                    onScrollToIndexFailed={(info) => {
                        setTimeout(() => {
                            flatListRef.current?.scrollToIndex({
                                index: info.index,
                                animated: true,
                                viewPosition: 0.35,
                            });
                        }, 200);
                    }}
                    renderItem={({ item, index }) => (
                        <LyricLineComponent
                            line={item}
                            isActive={isSynced && index === activeLineIndex}
                            isPast={isSynced && index < activeLineIndex}
                            onWordTap={handleWordTap}
                        />
                    )}
                    ListHeaderComponent={
                        <View style={styles.lyricsHeader}>
                            <Text style={styles.lyricsHeaderText}>♫</Text>
                        </View>
                    }
                    ListFooterComponent={<View style={{ height: 160 }} />}
                />
            )}

            {/* ─── Full Playback Controls ────────────────────── */}
            <View style={styles.controlsWrapper}>
                <PlaybackControls
                    isPlaying={isPlaying}
                    currentTime={currentTimeMs}
                    duration={effectiveDuration}
                    shuffleState={shuffleState}
                    repeatState={repeatState}
                    onPlayPause={togglePlayPause}
                    onNext={next}
                    onPrevious={previous}
                    onSeek={seek}
                    onToggleShuffle={toggleShuffle}
                    onCycleRepeat={cycleRepeat}
                    isSyncing={isSyncing}
                />
            </View>

            {/* ─── Bottom Sheet ──────────────────────────────── */}
            <WordTapSheet
                ref={bottomSheetRef}
                explanation={wordExplanation}
                isLoading={isLoadingExplanation}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.bg.primary,
    },
    centerContent: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: Spacing.xl,
    },

    // Top Bar
    topBar: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border.subtle,
    },
    topBarButton: {
        padding: Spacing.sm,
        borderRadius: BorderRadius.full,
        backgroundColor: 'rgba(255,255,255,0.05)',
    },
    topBarCenter: {
        flex: 1,
        alignItems: 'center',
        paddingHorizontal: Spacing.sm,
    },
    topBarTitle: {
        fontSize: FontSize.body,
        fontWeight: '700',
        color: Colors.text.primary,
    },
    topBarSubtitle: {
        fontSize: FontSize.caption,
        color: Colors.text.secondary,
        marginTop: 1,
    },
    spotifyButton: {
        padding: Spacing.sm,
        borderRadius: BorderRadius.full,
        backgroundColor: 'rgba(29,185,84,0.12)',
    },

    // Song Header
    songHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.md,
    },
    miniCover: {
        width: 48,
        height: 48,
        borderRadius: BorderRadius.sm,
        backgroundColor: Colors.bg.tertiary,
    },
    coverPlaceholder: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    songHeaderInfo: {
        marginLeft: Spacing.md,
        flex: 1,
    },
    albumName: {
        fontSize: FontSize.small,
        color: Colors.text.secondary,
        fontWeight: '600',
    },
    tapHint: {
        fontSize: FontSize.caption,
        color: Colors.text.tertiary,
        marginTop: 2,
    },

    // Lyrics
    lyricsContent: {
        paddingHorizontal: Spacing.sm,
        paddingTop: Spacing.sm,
    },
    lyricsHeader: {
        alignItems: 'center',
        paddingVertical: Spacing.lg,
        opacity: 0.3,
    },
    lyricsHeaderText: {
        fontSize: 32,
        color: Colors.text.tertiary,
    },

    // States
    loadingText: {
        fontSize: FontSize.body,
        color: Colors.text.secondary,
        marginTop: Spacing.md,
    },
    errorTextLarge: {
        fontSize: FontSize.body,
        color: Colors.text.secondary,
        marginTop: Spacing.md,
        textAlign: 'center',
    },

    // Controls wrapper
    controlsWrapper: {
        borderTopWidth: 1,
        borderTopColor: Colors.border.subtle,
    },
});
