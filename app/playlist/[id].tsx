import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    FlatList,
    TouchableOpacity,
    Image,
    StyleSheet,
    ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSpotify } from '../../src/context/SpotifyContext';
import { usePlayback } from '../../src/context/PlaybackContext';
import {
    getPlaylistTracks,
    getTrackCoverUrl,
    getArtistNames,
    SpotifyTrack,
} from '../../src/services/spotifyApi';
import { Colors, FontSize, Spacing, BorderRadius } from '../../src/theme/colors';

export default function PlaylistScreen() {
    const params = useLocalSearchParams<{
        id: string;
        name: string;
        cover: string;
        owner: string;
        total: string;
        uri: string;
    }>();

    const insets = useSafeAreaInsets();
    const { accessToken } = useSpotify();
    const { play, playContext, currentTrack, isPlaying } = usePlayback();

    const playlistName = params.name ?? 'Playlist';
    const coverUrl = params.cover ?? '';
    const ownerName = params.owner ?? '';
    const totalTracks = params.total ?? '0';
    const playlistUri = params.uri ?? '';

    const [tracks, setTracks] = useState<SpotifyTrack[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        if (!accessToken || !params.id) return;

        const load = async () => {
            setIsLoading(true);
            try {
                const result = await getPlaylistTracks(params.id!, accessToken);
                setTracks(result);
            } catch (err) {
                console.error('Failed to load playlist tracks:', err);
            } finally {
                setIsLoading(false);
            }
        };

        load();
    }, [accessToken, params.id]);

    const handlePlayTrack = useCallback((track: SpotifyTrack) => {
        // Play in playlist context — Spotify handles next/prev natively
        if (playlistUri) {
            playContext(playlistUri, track.uri);
        } else {
            // Fallback to track list queue
            const index = tracks.findIndex(t => t.id === track.id);
            const uris = index !== -1
                ? [...tracks.slice(index).map(t => t.uri), ...tracks.slice(0, index).map(t => t.uri)]
                : [track.uri];

            play(track.uri, uris);
        }

        // Navigate to lyrics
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
    }, [play, playContext, playlistUri, tracks]);

    const handleShufflePlay = useCallback(() => {
        if (tracks.length > 0 && playlistUri) {
            playContext(playlistUri);
        }
    }, [tracks, playlistUri, playContext]);

    const formatDuration = (ms: number) => {
        const min = Math.floor(ms / 60000);
        const sec = Math.floor((ms % 60000) / 1000);
        return `${min}:${sec.toString().padStart(2, '0')}`;
    };

    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            {/* Header */}
            <View style={styles.topBar}>
                <TouchableOpacity
                    onPress={() => router.back()}
                    style={styles.backButton}
                    activeOpacity={0.7}
                >
                    <Ionicons name="chevron-back" size={24} color={Colors.text.primary} />
                </TouchableOpacity>
            </View>

            <FlatList
                data={tracks}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={false}
                ListHeaderComponent={
                    <View style={styles.playlistHeader}>
                        {/* Cover */}
                        {coverUrl ? (
                            <Image source={{ uri: coverUrl }} style={styles.playlistCover} />
                        ) : (
                            <View style={[styles.playlistCover, styles.coverPlaceholder]}>
                                <Ionicons name="musical-notes" size={48} color={Colors.text.tertiary} />
                            </View>
                        )}

                        {/* Info */}
                        <Text style={styles.playlistName}>{playlistName}</Text>
                        <Text style={styles.playlistOwner}>
                            {ownerName} · {totalTracks} tracks
                        </Text>

                        {/* Action Buttons */}
                        <View style={styles.actionRow}>
                            <TouchableOpacity
                                style={styles.shuffleButton}
                                onPress={handleShufflePlay}
                                activeOpacity={0.8}
                            >
                                <Ionicons name="shuffle" size={20} color="#000" />
                                <Text style={styles.shuffleText}>Shuffle Play</Text>
                            </TouchableOpacity>
                        </View>

                        {isLoading && (
                            <ActivityIndicator
                                size="small"
                                color={Colors.accent.green}
                                style={{ marginTop: Spacing.lg }}
                            />
                        )}
                    </View>
                }
                renderItem={({ item, index }) => {
                    const isCurrentTrack = currentTrack?.id === item.id;
                    return (
                        <TouchableOpacity
                            style={styles.trackRow}
                            activeOpacity={0.7}
                            onPress={() => handlePlayTrack(item)}
                        >
                            <Image
                                source={{ uri: getTrackCoverUrl(item) }}
                                style={styles.trackCover}
                            />
                            <View style={styles.trackInfo}>
                                <Text
                                    style={[
                                        styles.trackName,
                                        isCurrentTrack && styles.activeTrackName,
                                    ]}
                                    numberOfLines={1}
                                >
                                    {item.name}
                                </Text>
                                <Text style={styles.trackArtist} numberOfLines={1}>
                                    {getArtistNames(item)}
                                </Text>
                            </View>
                            <Text style={styles.trackDuration}>
                                {formatDuration(item.duration_ms)}
                            </Text>
                            {isCurrentTrack && isPlaying && (
                                <Ionicons
                                    name="volume-high"
                                    size={16}
                                    color={Colors.accent.green}
                                    style={{ marginLeft: Spacing.sm }}
                                />
                            )}
                        </TouchableOpacity>
                    );
                }}
                ListFooterComponent={<View style={{ height: 100 }} />}
                ListEmptyComponent={
                    !isLoading ? (
                        <View style={styles.emptyContainer}>
                            <Text style={styles.emptyText}>No tracks in this playlist</Text>
                        </View>
                    ) : null
                }
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.bg.primary,
    },

    // Top Bar
    topBar: {
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
    },
    backButton: {
        padding: Spacing.sm,
        borderRadius: BorderRadius.full,
        backgroundColor: 'rgba(255,255,255,0.05)',
        alignSelf: 'flex-start',
    },

    // Playlist Header
    playlistHeader: {
        alignItems: 'center',
        paddingHorizontal: Spacing.lg,
        paddingBottom: Spacing.lg,
    },
    playlistCover: {
        width: 200,
        height: 200,
        borderRadius: BorderRadius.md,
        backgroundColor: Colors.bg.tertiary,
        marginBottom: Spacing.lg,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.4,
        shadowRadius: 16,
        elevation: 10,
    },
    coverPlaceholder: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    playlistName: {
        fontSize: FontSize.h2,
        fontWeight: '800',
        color: Colors.text.primary,
        textAlign: 'center',
    },
    playlistOwner: {
        fontSize: FontSize.small,
        color: Colors.text.secondary,
        marginTop: Spacing.xs,
    },

    // Actions
    actionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.md,
        marginTop: Spacing.lg,
    },
    shuffleButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.accent.green,
        paddingHorizontal: Spacing.xl,
        paddingVertical: Spacing.md,
        borderRadius: BorderRadius.full,
        gap: Spacing.sm,
    },
    shuffleText: {
        fontSize: FontSize.body,
        fontWeight: '700',
        color: '#000',
    },

    // Track Rows
    trackRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: Spacing.sm,
        paddingHorizontal: Spacing.lg,
        gap: Spacing.md,
    },
    trackCover: {
        width: 44,
        height: 44,
        borderRadius: BorderRadius.xs,
        backgroundColor: Colors.bg.tertiary,
    },
    trackInfo: {
        flex: 1,
    },
    trackName: {
        fontSize: FontSize.body,
        fontWeight: '600',
        color: Colors.text.primary,
    },
    activeTrackName: {
        color: Colors.accent.green,
    },
    trackArtist: {
        fontSize: FontSize.small,
        color: Colors.text.secondary,
        marginTop: 2,
    },
    trackDuration: {
        fontSize: FontSize.caption,
        color: Colors.text.tertiary,
        fontVariant: ['tabular-nums'],
    },

    // Empty
    emptyContainer: {
        alignItems: 'center',
        paddingVertical: 40,
    },
    emptyText: {
        fontSize: FontSize.body,
        color: Colors.text.tertiary,
    },
});
