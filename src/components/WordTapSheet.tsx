import React, { forwardRef, useCallback, useMemo } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ActivityIndicator,
    ScrollView,
} from 'react-native';
import BottomSheet, {
    BottomSheetBackdrop,
    BottomSheetView,
} from '@gorhom/bottom-sheet';
import { WordExplanation } from '../types/song';
import { Colors, FontSize, Spacing, BorderRadius } from '../theme/colors';

interface Props {
    explanation: WordExplanation | null;
    isLoading: boolean;
}

const WordTapSheet = forwardRef<BottomSheet, Props>(
    ({ explanation, isLoading }, ref) => {
        const snapPoints = useMemo(() => ['45%', '65%'], []);

        const renderBackdrop = useCallback(
            (props: any) => (
                <BottomSheetBackdrop
                    {...props}
                    disappearsOnIndex={-1}
                    appearsOnIndex={0}
                    opacity={0.6}
                />
            ),
            []
        );

        return (
            <BottomSheet
                ref={ref}
                index={-1}
                snapPoints={snapPoints}
                enablePanDownToClose
                backgroundStyle={styles.sheetBackground}
                handleIndicatorStyle={styles.handleIndicator}
                backdropComponent={renderBackdrop}
            >
                <BottomSheetView style={styles.contentContainer}>
                    {isLoading ? (
                        <View style={styles.loadingContainer}>
                            <ActivityIndicator size="large" color={Colors.accent.green} />
                            <Text style={styles.loadingText}>
                                Asking your local friend... 🤔
                            </Text>
                        </View>
                    ) : explanation ? (
                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={styles.scrollContent}
                        >
                            {/* Word Header */}
                            <View style={styles.headerRow}>
                                <Text style={styles.emoji}>{explanation.emoji}</Text>
                                <View style={styles.headerText}>
                                    <Text style={styles.wordTitle}>{explanation.word}</Text>
                                    <Text style={styles.literalBadge}>
                                        📖 {explanation.literal}
                                    </Text>
                                </View>
                            </View>

                            {/* Divider */}
                            <View style={styles.divider} />

                            {/* Cultural Context — the star of the show */}
                            <View style={styles.section}>
                                <View style={styles.sectionHeader}>
                                    <Text style={styles.sectionIcon}>🔥</Text>
                                    <Text style={styles.sectionTitle}>The Real Meaning</Text>
                                </View>
                                <Text style={styles.contextText}>{explanation.context}</Text>
                            </View>

                            {/* Example */}
                            {explanation.example && (
                                <View style={styles.section}>
                                    <View style={styles.sectionHeader}>
                                        <Text style={styles.sectionIcon}>💬</Text>
                                        <Text style={styles.sectionTitle}>In a Sentence</Text>
                                    </View>
                                    <View style={styles.exampleBox}>
                                        <Text style={styles.exampleText}>
                                            {explanation.example}
                                        </Text>
                                    </View>
                                </View>
                            )}

                            {/* Related Slang */}
                            {explanation.relatedSlang &&
                                explanation.relatedSlang.length > 0 && (
                                    <View style={styles.section}>
                                        <View style={styles.sectionHeader}>
                                            <Text style={styles.sectionIcon}>🔗</Text>
                                            <Text style={styles.sectionTitle}>Similar Vibes</Text>
                                        </View>
                                        <View style={styles.tagsRow}>
                                            {explanation.relatedSlang.map((slang, i) => (
                                                <View key={i} style={styles.tag}>
                                                    <Text style={styles.tagText}>{slang}</Text>
                                                </View>
                                            ))}
                                        </View>
                                    </View>
                                )}

                            {/* XP hint */}
                            <View style={styles.xpHint}>
                                <Text style={styles.xpText}>
                                    +5 XP for exploring a new word! 🎯
                                </Text>
                            </View>
                        </ScrollView>
                    ) : null}
                </BottomSheetView>
            </BottomSheet>
        );
    }
);

WordTapSheet.displayName = 'WordTapSheet';

const styles = StyleSheet.create({
    sheetBackground: {
        backgroundColor: Colors.bg.secondary,
        borderTopLeftRadius: BorderRadius.xl,
        borderTopRightRadius: BorderRadius.xl,
        borderTopWidth: 1,
        borderColor: Colors.border.subtle,
    },
    handleIndicator: {
        backgroundColor: Colors.text.tertiary,
        width: 40,
    },
    contentContainer: {
        flex: 1,
        paddingHorizontal: Spacing.lg,
    },
    scrollContent: {
        paddingBottom: Spacing.xxl,
    },

    // Loading
    loadingContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: Spacing.xxl,
    },
    loadingText: {
        color: Colors.text.secondary,
        fontSize: FontSize.body,
        marginTop: Spacing.md,
    },

    // Header
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: Spacing.md,
    },
    emoji: {
        fontSize: 42,
        marginRight: Spacing.md,
    },
    headerText: {
        flex: 1,
    },
    wordTitle: {
        fontSize: FontSize.hero,
        fontWeight: '800',
        color: Colors.text.primary,
        letterSpacing: -0.5,
    },
    literalBadge: {
        fontSize: FontSize.body,
        color: Colors.text.secondary,
        marginTop: 2,
    },

    // Divider
    divider: {
        height: 1,
        backgroundColor: Colors.border.subtle,
        marginVertical: Spacing.md,
    },

    // Sections
    section: {
        marginBottom: Spacing.lg,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: Spacing.sm,
    },
    sectionIcon: {
        fontSize: 18,
        marginRight: Spacing.sm,
    },
    sectionTitle: {
        fontSize: FontSize.subtitle,
        fontWeight: '700',
        color: Colors.text.primary,
    },
    contextText: {
        fontSize: FontSize.body,
        color: Colors.text.secondary,
        lineHeight: 24,
        letterSpacing: 0.2,
    },

    // Example
    exampleBox: {
        backgroundColor: Colors.bg.tertiary,
        borderRadius: BorderRadius.md,
        padding: Spacing.md,
        borderLeftWidth: 3,
        borderLeftColor: Colors.accent.cyan,
    },
    exampleText: {
        fontSize: FontSize.body,
        color: Colors.accent.cyan,
        fontStyle: 'italic',
        lineHeight: 22,
    },

    // Tags
    tagsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: Spacing.sm,
    },
    tag: {
        backgroundColor: 'rgba(139,92,246,0.15)',
        borderRadius: BorderRadius.full,
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.xs + 2,
        borderWidth: 1,
        borderColor: 'rgba(139,92,246,0.25)',
    },
    tagText: {
        fontSize: FontSize.small,
        color: Colors.accent.purpleLight,
        fontWeight: '600',
    },

    // XP
    xpHint: {
        alignItems: 'center',
        marginTop: Spacing.md,
        paddingVertical: Spacing.md,
        backgroundColor: 'rgba(29,185,84,0.08)',
        borderRadius: BorderRadius.md,
        borderWidth: 1,
        borderColor: Colors.border.accent,
    },
    xpText: {
        fontSize: FontSize.small,
        color: Colors.accent.green,
        fontWeight: '600',
    },
});

export default WordTapSheet;
