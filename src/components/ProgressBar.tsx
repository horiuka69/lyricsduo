import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { Colors, FontSize, Spacing, BorderRadius } from '../theme/colors';

interface Props {
    /** Current progress as a value 0-1 */
    progress: number;
    /** Label displayed on the left */
    label?: string;
    /** Value displayed on the right (e.g. "12/16 lines") */
    valueText?: string;
    /** Accent color override */
    color?: string;
}

const ProgressBar: React.FC<Props> = ({
    progress,
    label,
    valueText,
    color = Colors.accent.purple,
}) => {
    const animatedWidth = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.spring(animatedWidth, {
            toValue: progress,
            friction: 8,
            tension: 40,
            useNativeDriver: false,
        }).start();
    }, [progress]);

    const widthInterpolation = animatedWidth.interpolate({
        inputRange: [0, 1],
        outputRange: ['0%', '100%'],
        extrapolate: 'clamp',
    });

    return (
        <View style={styles.container}>
            {(label || valueText) && (
                <View style={styles.labelRow}>
                    {label && <Text style={styles.label}>{label}</Text>}
                    {valueText && <Text style={styles.value}>{valueText}</Text>}
                </View>
            )}
            <View style={styles.track}>
                <Animated.View
                    style={[
                        styles.fill,
                        {
                            width: widthInterpolation,
                            backgroundColor: color,
                        },
                    ]}
                />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.sm,
    },
    labelRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: Spacing.xs,
    },
    label: {
        fontSize: FontSize.caption,
        color: Colors.text.secondary,
        fontWeight: '600',
        textTransform: 'uppercase',
        letterSpacing: 1,
    },
    value: {
        fontSize: FontSize.caption,
        color: Colors.text.tertiary,
        fontWeight: '500',
    },
    track: {
        height: 6,
        backgroundColor: 'rgba(255,255,255,0.06)',
        borderRadius: 3,
        overflow: 'hidden',
    },
    fill: {
        height: '100%',
        borderRadius: 3,
    },
});

export default React.memo(ProgressBar);
