import React from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius } from '../../src/theme/colors';
import { useGamificationStore } from '../../src/context/useGamificationStore';

export default function StatisticsScreen() {
    const insets = useSafeAreaInsets();
    const { xp, streak, stats } = useGamificationStore();

    const accuracy = stats.exercisesCompleted > 0
        ? Math.round((stats.perfectSessions / stats.exercisesCompleted) * 100)
        : 0;

    const statItems = [
        { label: 'Total XP', value: xp, icon: 'flash', color: '#EAB308' },
        { label: 'Day Streak', value: streak, icon: 'flame', color: '#F97316' },
        { label: 'Perfect Sessions', value: stats.perfectSessions || 0, icon: 'star', color: Colors.accent.green },
        { label: 'Total Sessions', value: stats.exercisesCompleted || 0, icon: 'journal', color: Colors.accent.cyan },
        { label: 'Words Mastered', value: stats.wordsTapped || 0, icon: 'book', color: '#A855F7' },
        { label: 'Average Accuracy', value: `${accuracy}%`, icon: 'checkmark-circle', color: '#10B981' },
    ];

    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            <View style={styles.header}>
                <Text style={styles.title}>Your Stats</Text>
            </View>

            <ScrollView contentContainerStyle={styles.content}>
                <View style={styles.streakCard}>
                    <Ionicons name="flame" size={48} color="#F97316" />
                    <Text style={styles.streakValue}>{streak}</Text>
                    <Text style={styles.streakLabel}>Day Streak!</Text>
                </View>

                <View style={styles.grid}>
                    {statItems.map((item, index) => (
                        <View key={index} style={styles.statCard}>
                            <View style={[styles.iconBox, { backgroundColor: item.color + '15' }]}>
                                <Ionicons name={item.icon as any} size={24} color={item.color} />
                            </View>
                            <Text style={styles.cardValue}>{item.value}</Text>
                            <Text style={styles.cardLabel}>{item.label}</Text>
                        </View>
                    ))}
                </View>

                <View style={styles.achievementContainer}>
                    <Text style={styles.subtitle}>Achievements</Text>
                    <View style={styles.achievementCard}>
                        <Ionicons name="medal-outline" size={32} color={Colors.text.tertiary} />
                        <View style={styles.achievementInfo}>
                            <Text style={styles.achievementTitle}>Early Explorer</Text>
                            <Text style={styles.achievementProgress}>Complete 10 sessions to unlock</Text>
                        </View>
                    </View>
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
    header: {
        padding: Spacing.lg,
    },
    title: {
        fontSize: 28,
        fontWeight: '800',
        color: Colors.text.primary,
    },
    subtitle: {
        fontSize: 20,
        fontWeight: '800',
        color: Colors.text.primary,
        marginBottom: Spacing.md,
    },
    content: {
        padding: Spacing.lg,
        gap: Spacing.xl,
    },
    streakCard: {
        backgroundColor: Colors.bg.secondary,
        padding: Spacing.xl,
        borderRadius: BorderRadius.lg,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: Colors.border.subtle,
    },
    streakValue: {
        fontSize: 48,
        fontWeight: '900',
        color: Colors.text.primary,
        marginTop: 8,
    },
    streakLabel: {
        fontSize: 16,
        color: '#F97316',
        fontWeight: '700',
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: Spacing.md,
    },
    statCard: {
        width: '47%',
        backgroundColor: Colors.bg.secondary,
        padding: Spacing.md,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        borderColor: Colors.border.subtle,
        alignItems: 'center',
    },
    iconBox: {
        width: 48,
        height: 48,
        borderRadius: BorderRadius.md,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 8,
    },
    cardValue: {
        fontSize: 20,
        fontWeight: '800',
        color: Colors.text.primary,
    },
    cardLabel: {
        fontSize: 12,
        color: Colors.text.tertiary,
        marginTop: 4,
        textAlign: 'center',
    },
    achievementContainer: {
        gap: Spacing.md,
    },
    achievementCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.bg.secondary,
        padding: Spacing.md,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        borderColor: Colors.border.subtle,
        gap: Spacing.md,
    },
    achievementInfo: {
        flex: 1,
    },
    achievementTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: Colors.text.secondary,
    },
    achievementProgress: {
        fontSize: 12,
        color: Colors.text.tertiary,
        marginTop: 2,
    },
});
