import React from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontSize, Spacing, BorderRadius } from '../theme/colors';

interface Props {
    isPlaying: boolean;
    currentTime: number;
    duration: number;
    shuffleState?: boolean;
    repeatState?: 'off' | 'context' | 'track';
    onPlayPause: () => void;
    onNext: () => void;
    onPrevious: () => void;
    onSeek: (ms: number) => void;
    onToggleShuffle?: () => void;
    onCycleRepeat?: () => void;
    isSyncing?: boolean;
}

const formatTime = (ms: number): string => {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

const PlaybackControls: React.FC<Props> = ({
    isPlaying,
    currentTime,
    duration,
    shuffleState = false,
    repeatState = 'off',
    onPlayPause,
    onNext,
    onPrevious,
    onSeek,
    onToggleShuffle,
    onCycleRepeat,
    isSyncing = false,
}) => {
    const progress = duration > 0 ? Math.min(currentTime / duration, 1) : 0;

    const repeatIcon = 'repeat';
    const repeatColor =
        repeatState === 'off' ? Colors.text.tertiary : Colors.accent.green;

    return (
        <View style={styles.container}>
            {/* Progress bar */}
            <View style={styles.progressContainer}>
                <View style={styles.progressTrack}>
                    <View
                        style={[styles.progressFill, { width: `${progress * 100}%` }]}
                    />
                    <View
                        style={[
                            styles.progressDot,
                            { left: `${progress * 100}%` },
                        ]}
                    />
                </View>
                <View style={styles.timeRow}>
                    <Text style={styles.timeText}>{formatTime(currentTime)}</Text>
                    <Text style={styles.timeText}>{formatTime(duration)}</Text>
                </View>
            </View>

            {/* Controls Row */}
            <View style={styles.controlsRow}>
                {/* Shuffle */}
                <TouchableOpacity
                    onPress={onToggleShuffle}
                    style={styles.sideButton}
                    activeOpacity={0.7}
                >
                    <Ionicons
                        name="shuffle"
                        size={20}
                        color={shuffleState ? Colors.accent.green : Colors.text.tertiary}
                    />
                </TouchableOpacity>

                {/* Previous */}
                <TouchableOpacity
                    onPress={onPrevious}
                    style={styles.navButton}
                    activeOpacity={0.7}
                >
                    <Ionicons
                        name="play-skip-back"
                        size={24}
                        color={Colors.text.primary}
                    />
                </TouchableOpacity>

                {/* Play / Pause */}
                <TouchableOpacity
                    onPress={onPlayPause}
                    style={styles.playButton}
                    activeOpacity={0.8}
                    disabled={isSyncing}
                >
                    {isSyncing ? (
                        <ActivityIndicator color={Colors.bg.primary} size="small" />
                    ) : (
                        <Ionicons
                            name={isPlaying ? 'pause' : 'play'}
                            size={32}
                            color={Colors.bg.primary}
                            style={isPlaying ? undefined : { marginLeft: 3 }}
                        />
                    )}
                </TouchableOpacity>

                {/* Next */}
                <TouchableOpacity
                    onPress={onNext}
                    style={styles.navButton}
                    activeOpacity={0.7}
                >
                    <Ionicons
                        name="play-skip-forward"
                        size={24}
                        color={Colors.text.primary}
                    />
                </TouchableOpacity>

                {/* Repeat */}
                <TouchableOpacity
                    onPress={onCycleRepeat}
                    style={styles.sideButton}
                    activeOpacity={0.7}
                >
                    <Ionicons
                        name={repeatIcon as any}
                        size={20}
                        color={repeatColor}
                    />
                    {repeatState === 'track' && (
                        <View style={styles.repeatOneDot}>
                            <Text style={styles.repeatOneText}>1</Text>
                        </View>
                    )}
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.md,
        backgroundColor: Colors.bg.secondary,
    },

    // Progress
    progressContainer: {
        marginBottom: Spacing.md,
    },
    progressTrack: {
        height: 3,
        backgroundColor: 'rgba(255,255,255,0.08)',
        borderRadius: 2,
        position: 'relative',
    },
    progressFill: {
        height: '100%',
        backgroundColor: Colors.accent.green,
        borderRadius: 2,
    },
    progressDot: {
        position: 'absolute',
        top: -4,
        width: 11,
        height: 11,
        borderRadius: 6,
        backgroundColor: Colors.accent.green,
        marginLeft: -5.5,
        shadowColor: Colors.accent.green,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 6,
        elevation: 4,
    },
    timeRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: Spacing.sm,
    },
    timeText: {
        fontSize: FontSize.caption,
        color: Colors.text.tertiary,
        fontVariant: ['tabular-nums'],
    },

    // Controls
    controlsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: Spacing.lg,
    },
    sideButton: {
        padding: Spacing.sm,
        position: 'relative',
    },
    navButton: {
        padding: Spacing.sm,
    },
    playButton: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: Colors.accent.green,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: Colors.accent.green,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 12,
        elevation: 8,
    },
    repeatOneDot: {
        position: 'absolute',
        top: 2,
        right: 2,
        backgroundColor: Colors.accent.green,
        borderRadius: 6,
        width: 12,
        height: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    repeatOneText: {
        fontSize: 8,
        fontWeight: '700',
        color: Colors.bg.primary,
    },
});

export default React.memo(PlaybackControls);
