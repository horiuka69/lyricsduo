import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { usePlayback } from '../context/PlaybackContext';
import { Colors, FontSize, Spacing, BorderRadius } from '../theme/colors';

/**
 * Persistent mini-player shown at the bottom of every screen
 * when a track is playing or paused.
 */
export default function MiniPlayer() {
    const {
        currentTrack,
        isPlaying,
        toggle,
        skipNext,
        currentTimeMs,
        durationMs,
    } = usePlayback();

    if (!currentTrack) return null;

    const progress = durationMs > 0 ? currentTimeMs / durationMs : 0;

    const handlePress = () => {
        router.push({
            pathname: '/lyric/[id]',
            params: {
                id: currentTrack.id,
                name: currentTrack.name,
                artist: currentTrack.artistName,
                album: currentTrack.albumName,
                cover: currentTrack.coverUrl,
                previewUrl: '',
                duration: currentTrack.durationMs.toString(),
                spotifyUri: currentTrack.uri,
            },
        });
    };

    return (
        <View style={styles.wrapper}>
            {/* Progress bar at top */}
            <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${Math.min(progress * 100, 100)}%` }]} />
            </View>

            <TouchableOpacity
                style={styles.container}
                activeOpacity={0.9}
                onPress={handlePress}
            >
                {/* Album Art */}
                {currentTrack.coverUrl ? (
                    <Image source={{ uri: currentTrack.coverUrl }} style={styles.cover} />
                ) : (
                    <View style={[styles.cover, styles.coverPlaceholder]}>
                        <Ionicons name="musical-note" size={16} color={Colors.text.tertiary} />
                    </View>
                )}

                {/* Track Info */}
                <View style={styles.info}>
                    <Text style={styles.trackName} numberOfLines={1}>
                        {currentTrack.name}
                    </Text>
                    <Text style={styles.artistName} numberOfLines={1}>
                        {currentTrack.artistName}
                    </Text>
                </View>

                {/* Play / Pause */}
                <TouchableOpacity
                    onPress={toggle}
                    style={styles.controlButton}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                    <Ionicons
                        name={isPlaying ? 'pause' : 'play'}
                        size={24}
                        color={Colors.text.primary}
                    />
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={skipNext}
                    style={styles.controlButton}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                    <Ionicons
                        name="play-forward"
                        size={20}
                        color={Colors.text.secondary}
                    />
                </TouchableOpacity>
            </TouchableOpacity>
        </View >
    );
}

const styles = StyleSheet.create({
    wrapper: {
        backgroundColor: Colors.bg.secondary,
        borderTopWidth: 1,
        borderTopColor: Colors.border.subtle,
    },
    progressTrack: {
        height: 2,
        backgroundColor: 'rgba(255,255,255,0.08)',
    },
    progressFill: {
        height: 2,
        backgroundColor: Colors.accent.green,
    },
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
    },
    cover: {
        width: 40,
        height: 40,
        borderRadius: BorderRadius.xs,
        backgroundColor: Colors.bg.tertiary,
    },
    coverPlaceholder: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    info: {
        flex: 1,
        marginLeft: Spacing.sm,
        marginRight: Spacing.sm,
    },
    trackName: {
        fontSize: FontSize.small,
        fontWeight: '600',
        color: Colors.text.primary,
    },
    artistName: {
        fontSize: FontSize.caption,
        color: Colors.text.secondary,
        marginTop: 1,
    },
    controlButton: {
        padding: Spacing.sm,
    },
});
