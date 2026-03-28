import React, { useEffect, useRef } from 'react';
import {
    Text,
    TouchableOpacity,
    StyleSheet,
    View,
    Animated,
} from 'react-native';
import { LyricLine as LyricLineType } from '../types/song';
import { Colors, FontSize, Spacing, BorderRadius } from '../theme/colors';

interface Props {
    line: LyricLineType;
    isActive: boolean;
    isPast: boolean;
    onWordTap: (word: string, fullLine: string) => void;
}

const LyricLineComponent: React.FC<Props> = ({
    line,
    isActive,
    isPast,
    onWordTap,
}) => {
    const scaleAnim = useRef(new Animated.Value(1)).current;
    const opacityAnim = useRef(new Animated.Value(isPast ? 0.4 : 0.55)).current;
    const glowAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (isActive) {
            // Scale up + full opacity + glow
            Animated.parallel([
                Animated.spring(scaleAnim, {
                    toValue: 1.05,
                    friction: 6,
                    tension: 80,
                    useNativeDriver: true,
                }),
                Animated.timing(opacityAnim, {
                    toValue: 1,
                    duration: 300,
                    useNativeDriver: true,
                }),
                Animated.loop(
                    Animated.sequence([
                        Animated.timing(glowAnim, {
                            toValue: 1,
                            duration: 1200,
                            useNativeDriver: true,
                        }),
                        Animated.timing(glowAnim, {
                            toValue: 0.3,
                            duration: 1200,
                            useNativeDriver: true,
                        }),
                    ])
                ),
            ]).start();
        } else {
            glowAnim.stopAnimation();
            Animated.parallel([
                Animated.spring(scaleAnim, {
                    toValue: 1,
                    friction: 8,
                    useNativeDriver: true,
                }),
                Animated.timing(opacityAnim, {
                    toValue: isPast ? 0.35 : 0.55,
                    duration: 400,
                    useNativeDriver: true,
                }),
            ]).start();
        }
    }, [isActive, isPast]);

    // Split line into tappable words
    const words = line.text.split(/(\s+)/);

    return (
        <Animated.View
            style={[
                styles.container,
                {
                    transform: [{ scale: scaleAnim }],
                    opacity: opacityAnim,
                },
                isActive && styles.activeContainer,
            ]}
        >
            {/* Active line accent bar */}
            {isActive && (
                <Animated.View
                    style={[styles.accentBar, { opacity: glowAnim }]}
                />
            )}

            <View style={styles.wordsRow}>
                {words.map((word, idx) => {
                    // Don't make whitespace tappable
                    if (/^\s+$/.test(word)) {
                        return (
                            <Text
                                key={`${line.id}-space-${idx}`}
                                style={[
                                    styles.word,
                                    isActive && styles.activeWord,
                                ]}
                            >
                                {word}
                            </Text>
                        );
                    }

                    return (
                        <TouchableOpacity
                            key={`${line.id}-word-${idx}`}
                            activeOpacity={0.6}
                            onPress={() => onWordTap(word, line.text)}
                            style={isActive ? styles.tappableWordActive : styles.tappableWord}
                        >
                            <Text
                                style={[
                                    styles.word,
                                    isActive && styles.activeWord,
                                    isPast && styles.pastWord,
                                ]}
                            >
                                {word}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            {/* Translation subtitle for active line */}
            {isActive && (
                <Animated.Text
                    style={[
                        styles.translation,
                        { opacity: glowAnim }
                    ]}
                >
                    {line.translation}
                </Animated.Text>
            )}
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    container: {
        paddingVertical: Spacing.md,
        paddingHorizontal: Spacing.lg,
        marginVertical: Spacing.xs,
        borderRadius: BorderRadius.md,
        position: 'relative',
    },
    activeContainer: {
        backgroundColor: 'rgba(29, 185, 84, 0.08)',
        borderLeftWidth: 0,
    },
    accentBar: {
        position: 'absolute',
        left: 0,
        top: 4,
        bottom: 4,
        width: 3,
        borderRadius: 2,
        backgroundColor: Colors.accent.green,
    },
    wordsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
    },
    word: {
        fontSize: FontSize.title,
        fontWeight: '600',
        color: Colors.text.secondary,
        lineHeight: 32,
        letterSpacing: 0.3,
    },
    activeWord: {
        color: Colors.text.primary,
        fontWeight: '700',
        textShadowColor: 'rgba(29, 185, 84, 0.35)',
        textShadowOffset: { width: 0, height: 0 },
        textShadowRadius: 12,
    },
    pastWord: {
        color: Colors.text.tertiary,
    },
    tappableWord: {
        borderRadius: 4,
        paddingHorizontal: 1,
    },
    tappableWordActive: {
        borderRadius: 4,
        paddingHorizontal: 1,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(29, 185, 84, 0.3)',
    },
    translation: {
        fontSize: FontSize.small,
        color: Colors.accent.cyan,
        marginTop: Spacing.xs,
        fontStyle: 'italic',
        letterSpacing: 0.5,
        paddingLeft: Spacing.xs,
    },
});

export default React.memo(LyricLineComponent);
