import React, { useState, useEffect, useCallback, useRef } from 'react';

import {
    View,
    Text,
    TextInput,
    FlatList,
    ScrollView,
    TouchableOpacity,
    Image,
    StyleSheet,
    ActivityIndicator,
    RefreshControl,
    Alert,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSpotify } from '../src/context/SpotifyContext';
import { usePlayback } from '../src/context/PlaybackContext';
import {
    searchTracks,
    getRecentlyPlayed,
    getUserPlaylists,
    getFeaturedPlaylists,
    getTopTracks,
    getUserProfile,
    getTrackCoverUrl,
    getPlaylistCoverUrl,
    getArtistNames,
    SpotifyTrack,
    SpotifyPlaylist,
} from '../src/services/spotifyApi';
import { Colors, FontSize, Spacing, BorderRadius } from '../src/theme/colors';

// ─── Main Screen ──────────────────────────────────────────────

export default function SelectScreen() {
    const insets = useSafeAreaInsets();
    const { accessToken, login, logout, isLoading: authLoading } = useSpotify();
    const params = useLocalSearchParams<{ exerciseMode?: string }>();
    const { play, currentTrack } = usePlayback();

    // Data
    const [recentTracks, setRecentTracks] = useState<SpotifyTrack[]>([]);
    const [topTracks, setTopTracks] = useState<SpotifyTrack[]>([]);

    // Loading & Error
    const [isDataLoading, setIsDataLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [dataError, setDataError] = useState<string | null>(null);

    // Search
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<SpotifyTrack[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // ─── Load All Data ──────────────────────────────────────
    const loadData = useCallback(async () => {
        if (!accessToken) return;
        setIsDataLoading(true);
        setDataError(null);
        try {
            const apiResults = await Promise.allSettled([
                getRecentlyPlayed(accessToken, 15),
                getTopTracks(accessToken, 'short_term', 15),
                getUserProfile(accessToken)
            ]);

            const [recent, top, profile] = apiResults;

            // Safe State Updates
            if (recent.status === 'fulfilled') setRecentTracks(recent.value);
            if (top.status === 'fulfilled') setTopTracks(top.value);

            if (profile.status === 'fulfilled') {
                const p = profile.value;
                console.log(`[Spotify] Connected as: ${p.display_name} (${p.product})`);
            }

            if (profile.status === 'rejected') {
                setDataError('Failed to load Spotify profile. Please try logging in again.');
            }
        } catch (err) {
            console.error('Load data error:', err);
            setDataError('Something went wrong. Please check your connection.');
        } finally {
            setIsDataLoading(false);
        }
    }, [accessToken]);

    useEffect(() => {
        if (accessToken) loadData();
    }, [accessToken, loadData]);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await loadData();
        setRefreshing(false);
    }, [loadData]);

    // ─── Search Logic ─────────────────────────────────────────
    useEffect(() => {
        if (!accessToken) return;

        if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);

        if (!searchQuery.trim()) {
            setSearchResults([]);
            setIsSearching(false);
            return;
        }

        setIsSearching(true);
        // Alert.alert('Debug', 'Search triggered!'); // Temporarily disabled to avoid user annoyance if it reloads fast
        console.log('[RELOAD-CHECK] Search triggered V3');
        searchTimeoutRef.current = setTimeout(async () => {
            try {
                const results = await searchTracks(searchQuery, accessToken);
                setSearchResults(results);
            } catch (err) {
                console.error('[Search-DEBUG-V2] Error:', err);
            } finally {
                setIsSearching(false);
            }
        }, 500);

        return () => {
            if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
        };
    }, [searchQuery, accessToken]);

    const handleClearSearch = () => {
        setSearchQuery('');
        setSearchResults([]);
        setIsSearching(false);
    };

    // ─── Play Track ─────────────────────────────────────────
    const handlePlayTrack = useCallback((track: SpotifyTrack, trackList?: SpotifyTrack[]) => {
        // If we have a list (e.g. search results or top tracks), pass it as a queue
        // We start playing from the selected track by rotating the list or using offsets
        // Spotify's /play endpoint with 'uris' plays them in order.
        let uris: string[] = [track.uri];
        if (trackList && trackList.length > 1) {
            const index = trackList.findIndex(t => t.id === track.id);
            if (index !== -1) {
                // Reorder list to start from selected track
                uris = [
                    ...trackList.slice(index).map(t => t.uri),
                    ...trackList.slice(0, index).map(t => t.uri)
                ];
            }
        }

        // Navigate to appropriate screen
        if (params.exerciseMode) {
            router.push({
                pathname: '/exercise/[type]',
                params: {
                    type: params.exerciseMode,
                    id: track.id,
                    name: track.name,
                    artist: getArtistNames(track),
                    album: track.album.name,
                    cover: getTrackCoverUrl(track),
                    spotifyUri: track.uri,
                    previewUrl: track.preview_url ?? '',
                },
            });
        } else {
            router.push({
                pathname: '/lyric/[id]',
                params: {
                    id: track.id,
                    name: track.name,
                    artist: getArtistNames(track),
                    album: track.album.name,
                    cover: getTrackCoverUrl(track),
                    previewUrl: track.preview_url ?? '',
                    duration: track.duration_ms.toString(),
                    spotifyUri: track.uri,
                },
            });
        }

        // Start playback via global context ONLY if NOT in autonomous modes
        const isAutonomous = params.exerciseMode === 'lyrics-fill' || params.exerciseMode === 'translate';
        if (!isAutonomous) {
            play(track.uri, uris);
        }
    }, [play, params.exerciseMode]);

    // ─── Greeting ───────────────────────────────────────────
    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Good morning';
        if (hour < 18) return 'Good afternoon';
        return 'Good evening';
    };

    // ─── Not Logged In ──────────────────────────────────────
    if (!accessToken) {
        return (
            <View style={[styles.container, { paddingTop: insets.top }]}>
                <View style={styles.heroContainer}>
                    <Text style={styles.heroEmoji}>🎵</Text>
                    <Text style={styles.heroTitle}>Lyrical</Text>
                    <Text style={styles.heroSubtitle}>
                        Learn languages through the music you love
                    </Text>
                    <Text style={styles.heroDescription}>
                        Play any song, see synced lyrics, and tap any word{'\n'}
                        for AI-powered explanations
                    </Text>

                    <TouchableOpacity
                        style={styles.connectButton}
                        onPress={login}
                        activeOpacity={0.8}
                        disabled={authLoading}
                    >
                        {authLoading ? (
                            <ActivityIndicator color="#000" />
                        ) : (
                            <>
                                <Ionicons name="musical-note" size={22} color="#000" />
                                <Text style={styles.connectText}>Connect with Spotify</Text>
                            </>
                        )}
                    </TouchableOpacity>

                    <Text style={styles.requiresText}>
                        Requires a Spotify Premium account
                    </Text>
                </View>
            </View>
        );
    }

    // ─── Logged In ──────────────────────────────────────────
    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            {/* Header */}
            <View style={styles.header}>
                <Text style={styles.greeting}>{getGreeting()} 🎧</Text>
                <TouchableOpacity onPress={logout} style={styles.logoutBtn}>
                    <Ionicons name="log-out-outline" size={22} color={Colors.text.secondary} />
                </TouchableOpacity>
            </View>

            {/* Exercise Mode Banner */}
            {params.exerciseMode && (
                <View style={styles.exerciseBanner}>
                    <View style={styles.exerciseIconContainer}>
                        <Ionicons
                            name={params.exerciseMode === 'translate' ? 'language' :
                                params.exerciseMode === 'mastery' ? 'trophy' : 'create'}
                            size={20}
                            color={Colors.accent.green}
                        />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.exerciseBannerTitle}>
                            Mode: {params.exerciseMode === 'translate' ? 'Snippet Translate' :
                                params.exerciseMode === 'mastery' ? 'Mastery Freeplay' : 'Lyrics Fill-in'}
                        </Text>
                        <Text style={styles.exerciseBannerText}>
                            Select a song below to start your exercise
                        </Text>
                    </View>
                    <TouchableOpacity onPress={() => router.replace('/(tabs)')}>
                        <Ionicons name="close-circle" size={24} color={Colors.text.tertiary} />
                    </TouchableOpacity>
                </View>
            )}

            {/* Home Content */}
            <ScrollView
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        tintColor={Colors.accent.green}
                    />
                }
                contentContainerStyle={styles.scrollContent}
            >
                {/* Search Bar */}
                <View style={styles.searchContainer}>
                    <View style={styles.searchBar}>
                        <Ionicons name="search" size={20} color={Colors.text.tertiary} style={styles.searchIcon} />
                        <TextInput
                            style={styles.searchInput}
                            placeholder="Search for songs or artists..."
                            placeholderTextColor={Colors.text.tertiary}
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                            autoCorrect={false}
                        />
                        {searchQuery.length > 0 && (
                            <TouchableOpacity onPress={handleClearSearch} style={styles.clearBtn}>
                                <Ionicons name="close-circle" size={18} color={Colors.text.tertiary} />
                            </TouchableOpacity>
                        )}
                    </View>
                </View>

                {dataError ? (
                    <View style={styles.errorContainer}>
                        <Ionicons name="alert-circle" size={48} color={Colors.text.tertiary} />
                        <Text style={styles.errorText}>{dataError}</Text>
                        <TouchableOpacity style={styles.retryButton} onPress={loadData}>
                            <Text style={styles.retryText}>Retry</Text>
                        </TouchableOpacity>
                    </View>
                ) : isDataLoading && !recentTracks.length ? (
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator size="large" color={Colors.accent.green} />
                        <Text style={styles.loadingText}>Loading your music...</Text>
                    </View>
                ) : searchQuery.length > 0 ? (
                    <View style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <Text style={styles.sectionTitle}>Search Results</Text>
                            {isSearching && <ActivityIndicator size="small" color={Colors.accent.green} />}
                        </View>
                        {searchResults.length === 0 && !isSearching ? (
                            <View style={styles.emptyContainer}>
                                <Text style={styles.emptyText}>No matches found for "{searchQuery}"</Text>
                            </View>
                        ) : (
                            searchResults.map((track, index) => (
                                <TouchableOpacity
                                    key={`search-${track.id}-${index}`}
                                    style={styles.numberedRow}
                                    activeOpacity={0.7}
                                    onPress={() => handlePlayTrack(track, searchResults)}
                                >
                                    <View style={styles.searchResultCoverContainer}>
                                        <Image
                                            source={{ uri: getTrackCoverUrl(track) }}
                                            style={styles.searchResultCover}
                                        />
                                    </View>
                                    <View style={styles.numberedInfo}>
                                        <Text style={styles.trackName} numberOfLines={1}>{track.name}</Text>
                                        <Text style={styles.trackArtist} numberOfLines={1}>
                                            {getArtistNames(track)}
                                        </Text>
                                    </View>
                                    <Ionicons name="play-circle-outline" size={24} color={Colors.accent.green} />
                                </TouchableOpacity>
                            ))
                        )}
                    </View>
                ) : (
                    <>
                        {/* ─── Recently Played ─────────────────── */}
                        {recentTracks.length > 0 && (
                            <View style={styles.section}>
                                <Text style={styles.sectionTitle}>Recently Played</Text>
                                <FlatList
                                    data={recentTracks}
                                    keyExtractor={(item, index) => item.id ? `recent-${item.id}` : `recent-idx-${index}`}
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    contentContainerStyle={styles.horizontalList}
                                    renderItem={({ item }) => {
                                        const cover = getTrackCoverUrl(item);
                                        return (
                                            <TouchableOpacity
                                                style={styles.horizontalCard}
                                                activeOpacity={0.7}
                                                onPress={() => handlePlayTrack(item, recentTracks)}
                                            >
                                                {cover ? (
                                                    <Image source={{ uri: cover }} style={styles.horizontalCover} />
                                                ) : (
                                                    <View style={[styles.horizontalCover, styles.coverPlaceholder]}>
                                                        <Ionicons name="musical-note" size={24} color={Colors.text.tertiary} />
                                                    </View>
                                                )}
                                                <Text style={styles.horizontalName} numberOfLines={2}>{item.name}</Text>
                                                <Text style={styles.horizontalArtist} numberOfLines={1}>
                                                    {getArtistNames(item)}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    }}
                                />
                            </View>
                        )}

                        {/* ─── Your Top Tracks ─────────────────── */}
                        {topTracks.length > 0 && (
                            <View style={styles.section}>
                                <Text style={styles.sectionTitle}>Your Top Tracks</Text>
                                {topTracks.slice(0, 15).map((track, index) => (
                                    <TouchableOpacity
                                        key={`top-${track.id}-${index}`}
                                        style={styles.numberedRow}
                                        activeOpacity={0.7}
                                        onPress={() => handlePlayTrack(track, topTracks.slice(0, 15))}
                                    >
                                        <Text style={styles.trackNumber}>{index + 1}</Text>
                                        <Image
                                            source={{ uri: getTrackCoverUrl(track) }}
                                            style={styles.numberedCover}
                                        />
                                        <View style={styles.numberedInfo}>
                                            <Text style={styles.trackName} numberOfLines={1}>{track.name}</Text>
                                            <Text style={styles.trackArtist} numberOfLines={1}>
                                                {getArtistNames(track)}
                                            </Text>
                                        </View>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}

                        {/* Bottom padding for MiniPlayer */}
                        <View style={{ height: 100 }} />
                    </>
                )}
            </ScrollView>
        </View>
    );
}

// ─── Styles ───────────────────────────────────────────────────

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.bg.primary,
    },
    scrollContent: {
        paddingBottom: Spacing.xl,
    },
    exerciseBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.bg.secondary,
        margin: Spacing.lg,
        padding: Spacing.md,
        borderRadius: BorderRadius.md,
        borderWidth: 1,
        borderColor: Colors.accent.green + '40',
        gap: Spacing.md,
    },
    exerciseIconContainer: {
        width: 40,
        height: 40,
        borderRadius: BorderRadius.sm,
        backgroundColor: Colors.accent.green + '20',
        alignItems: 'center',
        justifyContent: 'center',
    },
    exerciseBannerTitle: {
        color: Colors.text.primary,
        fontSize: FontSize.small,
        fontWeight: '700',
    },
    exerciseBannerText: {
        color: Colors.text.secondary,
        fontSize: 12,
        marginTop: 2,
    },

    // Hero
    heroContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: Spacing.xl,
    },
    heroEmoji: { fontSize: 64, marginBottom: Spacing.md },
    heroTitle: {
        fontSize: 36,
        fontWeight: '800',
        color: Colors.text.primary,
        marginBottom: Spacing.sm,
    },
    heroSubtitle: {
        fontSize: FontSize.h3,
        color: Colors.text.secondary,
        textAlign: 'center',
        marginBottom: Spacing.md,
    },
    heroDescription: {
        fontSize: FontSize.body,
        color: Colors.text.tertiary,
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: Spacing.xl,
    },
    connectButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.accent.green,
        paddingHorizontal: Spacing.xl,
        paddingVertical: Spacing.md,
        borderRadius: BorderRadius.full,
        gap: Spacing.sm,
    },
    connectText: {
        fontSize: FontSize.body,
        fontWeight: '700',
        color: '#000',
    },
    requiresText: {
        fontSize: FontSize.caption,
        color: Colors.text.tertiary,
        marginTop: Spacing.md,
    },

    // Header
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.md,
    },
    // Greeting
    greeting: {
        fontSize: FontSize.h3,
        fontWeight: '700',
        color: Colors.text.primary,
    },
    logoutBtn: {
        padding: Spacing.sm,
        borderRadius: BorderRadius.full,
        backgroundColor: 'rgba(255,255,255,0.05)',
    },

    // Search Bar
    searchContainer: {
        paddingHorizontal: Spacing.lg,
        paddingBottom: Spacing.md,
        marginTop: Spacing.sm,
    },
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.bg.secondary,
        borderRadius: BorderRadius.lg,
        paddingHorizontal: Spacing.md,
        height: 52,
        borderWidth: 1.5,
        borderColor: Colors.border.subtle,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 2,
    },
    searchIcon: {
        marginRight: Spacing.sm,
        opacity: 0.7,
    },
    searchInput: {
        flex: 1,
        color: Colors.text.primary,
        fontSize: 16,
        fontWeight: '500',
        height: '100%',
    },
    clearBtn: {
        padding: Spacing.xs,
        marginLeft: Spacing.xs,
    },

    // Sections
    section: {
        marginBottom: Spacing.xl,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingRight: Spacing.lg,
        marginBottom: Spacing.md,
    },
    sectionTitle: {
        fontSize: FontSize.h3,
        fontWeight: '700',
        color: Colors.text.primary,
        paddingHorizontal: Spacing.lg,
        marginBottom: Spacing.md,
    },

    // Horizontal Cards
    horizontalList: {
        paddingHorizontal: Spacing.lg,
        gap: Spacing.md,
    },
    horizontalCard: {
        width: 140,
    },
    horizontalCover: {
        width: 140,
        height: 140,
        borderRadius: BorderRadius.sm,
        backgroundColor: Colors.bg.tertiary,
        marginBottom: Spacing.sm,
    },
    horizontalName: {
        fontSize: FontSize.small,
        fontWeight: '600',
        color: Colors.text.primary,
    },
    horizontalArtist: {
        fontSize: FontSize.caption,
        color: Colors.text.tertiary,
        marginTop: 2,
    },
    coverPlaceholder: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    trackName: {
        fontSize: FontSize.body,
        fontWeight: '600',
        color: Colors.text.primary,
    },
    trackArtist: {
        fontSize: FontSize.small,
        color: Colors.text.secondary,
        marginTop: 2,
    },
    numberedRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: Spacing.sm,
        paddingHorizontal: Spacing.lg,
        gap: Spacing.md,
    },
    trackNumber: {
        width: 20,
        fontSize: FontSize.body,
        fontWeight: '700',
        color: Colors.text.tertiary,
        textAlign: 'center',
    },
    numberedCover: {
        width: 44,
        height: 44,
        borderRadius: BorderRadius.xs,
        backgroundColor: Colors.bg.tertiary,
    },
    numberedInfo: {
        flex: 1,
    },
    searchResultCoverContainer: {
        position: 'relative',
    },
    searchResultCover: {
        width: 48,
        height: 48,
        borderRadius: BorderRadius.xs,
        backgroundColor: Colors.bg.tertiary,
    },

    // States
    listContent: {
        paddingTop: Spacing.sm,
    },
    loadingContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 80,
    },
    loadingText: {
        fontSize: FontSize.body,
        color: Colors.text.secondary,
        marginTop: Spacing.md,
    },
    errorContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 80,
        paddingHorizontal: Spacing.xl,
    },
    errorText: {
        fontSize: FontSize.body,
        color: Colors.text.secondary,
        textAlign: 'center',
        marginVertical: Spacing.md,
    },
    retryButton: {
        backgroundColor: Colors.accent.green,
        paddingHorizontal: Spacing.xl,
        paddingVertical: Spacing.sm,
        borderRadius: BorderRadius.full,
        marginTop: Spacing.md,
    },
    retryText: {
        color: '#000',
        fontWeight: '700',
        fontSize: FontSize.body,
    },
    emptyContainer: {
        alignItems: 'center',
        paddingVertical: 40,
    },
    emptyText: {
        fontSize: FontSize.body,
        color: Colors.text.tertiary,
    },
});
