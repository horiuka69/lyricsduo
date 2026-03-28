import React from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontSize, Spacing, BorderRadius } from '../../src/theme/colors';
import { router } from 'expo-router';
import { useGamificationStore } from '../../src/context/useGamificationStore';

export default function LearningScreen() {
    const insets = useSafeAreaInsets();
    const { xp, hearts, stats, streak, buyHeart } = useGamificationStore();

    const exercises = [
        {
            id: 'translate',
            title: 'Snippet Translate',
            description: 'Listen to 5 seconds and type the translation.',
            icon: 'language-outline',
            color: Colors.accent.green,
        },
        {
            id: 'lyrics-fill',
            title: 'Lyrics Fill-in',
            description: 'Complete the missing words as the song plays.',
            icon: 'create-outline',
            color: Colors.accent.cyan,
        },
        {
            id: 'mastery',
            title: 'Mastery Freeplay',
            description: 'Tap 5 words while listening to start a translation quiz.',
            icon: 'trophy-outline',
            color: '#A855F7', // Purple
        },
    ];

    const handleExercisePress = (exerciseId: string) => {
        if (hearts <= 0) {
            Alert.alert("Out of Hearts", "Refill your hearts in the Shop below or wait for them to regenerate!");
            return;
        }
        router.push(`/select?exerciseMode=${exerciseId}`);
    };

    const handleBuyHeart = () => {
        const result = buyHeart();
        if (!result.success) {
            Alert.alert("Store", result.error);
        } else {
            Alert.alert("Store", "Heart refilled! 💖");
        }
    };

    const accuracy = stats.exercisesCompleted > 0
        ? Math.round((stats.perfectSessions / stats.exercisesCompleted) * 100)
        : 0;

    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            <View style={styles.topStats}>
                <View style={styles.xpBadge}>
                    <Ionicons name="flash" size={16} color="#EAB308" />
                    <Text style={styles.xpText}>{xp} XP</Text>
                </View>
                <View style={styles.heartsBadge}>
                    <Ionicons name="heart" size={18} color="#FF4B4B" />
                    <Text style={styles.heartsText}>{hearts}/5</Text>
                </View>
                <View style={styles.streakBadge}>
                    <Ionicons name="flame" size={18} color="#F97316" />
                    <Text style={styles.streakText}>{streak}</Text>
                </View>
            </View>

            <View style={styles.header}>
                <Text style={styles.title}>Learning Hub</Text>
                <Text style={styles.subtitle}>Supercharge your vocabulary</Text>
            </View>

            <ScrollView contentContainerStyle={styles.content}>
                {exercises.map((item) => (
                    <TouchableOpacity
                        key={item.id}
                        style={styles.card}
                        activeOpacity={0.8}
                        onPress={() => handleExercisePress(item.id)}
                    >
                        <View style={[styles.iconContainer, { backgroundColor: item.color + '15' }]}>
                            <Ionicons name={item.icon as any} size={28} color={item.color} />
                        </View>
                        <View style={styles.cardInfo}>
                            <Text style={styles.cardTitle}>{item.title}</Text>
                            <Text style={styles.cardDescription}>{item.description}</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={20} color={Colors.text.tertiary} />
                    </TouchableOpacity>
                ))}

                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Stats</Text>
                    <View style={styles.statsGrid}>
                        <View style={styles.statBox}>
                            <Text style={styles.statValue}>{stats.exercisesCompleted}</Text>
                            <Text style={styles.statLabel}>Sessions</Text>
                        </View>
                        <View style={styles.statBox}>
                            <Text style={styles.statValue}>{accuracy}%</Text>
                            <Text style={styles.statLabel}>Accuracy</Text>
                        </View>
                        <View style={styles.statBox}>
                            <Text style={styles.statValue}>{stats.wordsTapped}</Text>
                            <Text style={styles.statLabel}>Vocab</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Shop</Text>
                    <TouchableOpacity
                        style={styles.shopItem}
                        onPress={handleBuyHeart}
                        disabled={hearts >= 5}
                    >
                        <View style={styles.shopIcon}>
                            <Ionicons name="heart" size={24} color="#FF4B4B" />
                        </View>
                        <View style={styles.shopInfo}>
                            <Text style={styles.shopTitle}>Refill Heart</Text>
                            <Text style={styles.shopPrice}>500 XP</Text>
                        </View>
                        <View style={[styles.buyBtn, hearts >= 5 && { opacity: 0.5 }]}>
                            <Text style={styles.buyBtnText}>{hearts >= 5 ? 'FULL' : 'BUY'}</Text>
                        </View>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.bg.primary,
    },
    topStats: {
        flexDirection: 'row',
        paddingHorizontal: Spacing.lg,
        paddingTop: Spacing.sm,
        gap: 12,
    },
    xpBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(234, 179, 8, 0.15)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 20,
        gap: 4,
    },
    xpText: { color: '#EAB308', fontWeight: 'bold', fontSize: 13 },
    heartsBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 75, 75, 0.15)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 20,
        gap: 4,
    },
    heartsText: { color: '#FF4B4B', fontWeight: 'bold', fontSize: 13 },
    streakBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(249, 115, 22, 0.15)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 20,
        gap: 4,
    },
    streakText: { color: '#F97316', fontWeight: 'bold', fontSize: 13 },
    header: {
        padding: Spacing.lg,
        paddingBottom: Spacing.md,
    },
    title: {
        fontSize: 28,
        fontWeight: '800',
        color: Colors.text.primary,
    },
    subtitle: {
        fontSize: FontSize.body,
        color: Colors.text.secondary,
        marginTop: 4,
    },
    content: {
        padding: Spacing.lg,
        gap: Spacing.xl,
    },
    card: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.bg.secondary,
        padding: Spacing.md,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        borderColor: Colors.border.subtle,
    },
    iconContainer: {
        width: 56,
        height: 56,
        borderRadius: BorderRadius.md,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: Spacing.md,
    },
    cardInfo: {
        flex: 1,
    },
    cardTitle: {
        fontSize: FontSize.body,
        fontWeight: '700',
        color: Colors.text.primary,
    },
    cardDescription: {
        fontSize: FontSize.small,
        color: Colors.text.tertiary,
        marginTop: 2,
    },
    section: {
        gap: Spacing.md,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: Colors.text.primary,
    },
    statsGrid: {
        flexDirection: 'row',
        gap: Spacing.md,
    },
    statBox: {
        flex: 1,
        backgroundColor: Colors.bg.secondary,
        padding: Spacing.md,
        borderRadius: BorderRadius.md,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: Colors.border.subtle,
    },
    statValue: {
        fontSize: 22,
        fontWeight: '800',
        color: Colors.accent.green,
    },
    statLabel: {
        fontSize: 11,
        color: Colors.text.tertiary,
        marginTop: 2,
        fontWeight: '600',
    },
    shopItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.bg.secondary,
        padding: Spacing.md,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        borderColor: Colors.border.subtle,
    },
    shopIcon: {
        width: 48,
        height: 48,
        borderRadius: BorderRadius.md,
        backgroundColor: 'rgba(255, 75, 75, 0.1)',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: Spacing.md,
    },
    shopInfo: {
        flex: 1,
    },
    shopTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: Colors.text.primary,
    },
    shopPrice: {
        fontSize: 14,
        color: '#EAB308',
        fontWeight: '600',
    },
    buyBtn: {
        backgroundColor: Colors.accent.green,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
    },
    buyBtnText: {
        color: 'black',
        fontWeight: '800',
        fontSize: 12,
    },
});
