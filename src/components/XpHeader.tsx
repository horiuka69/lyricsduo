import React, { useEffect } from 'react';
import { StyleSheet, View, Text, SafeAreaView, TouchableOpacity } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useGamificationStore } from '../context/useGamificationStore';
import { router } from 'expo-router';

interface XpHeaderProps {
    currentStep: number;
    totalSteps: number;
    forcedHearts?: number;
    forcedXp?: number;
}

export const XpHeader: React.FC<XpHeaderProps> = ({ currentStep, totalSteps, forcedHearts, forcedXp }) => {
    const { hearts: storeHearts, xp: storeXp } = useGamificationStore();

    const hearts = forcedHearts !== undefined ? forcedHearts : storeHearts;
    const xp = forcedXp !== undefined ? forcedXp : storeXp;

    const progress = useSharedValue(0);

    useEffect(() => {
        progress.value = withSpring(currentStep / totalSteps);
    }, [currentStep, totalSteps]);

    const animatedProgressStyle = useAnimatedStyle(() => ({
        width: `${progress.value * 100}%`,
    }));

    return (
        <SafeAreaView style={styles.safeArea}>
            <View style={styles.container}>
                <TouchableOpacity style={styles.closeIcon} onPress={() => router.back()}>
                    <Ionicons name="close" size={28} color="#AAB8C2" />
                </TouchableOpacity>

                <View style={styles.progressTrack}>
                    <Animated.View style={[styles.progressFill, animatedProgressStyle]} />
                </View>

                <View style={[styles.stat, styles.heartBadge]}>
                    <Ionicons name="heart" size={20} color="#FF4B4B" />
                    <Text style={[styles.statText, { color: '#FF4B4B' }]}>{hearts}</Text>
                </View>

                <View style={[styles.stat, styles.xpBadge]}>
                    <Ionicons name="flash" size={20} color="#EAB308" />
                    <Text style={[styles.statText, { color: '#EAB308' }]}>{xp}</Text>
                </View>
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    safeArea: {
        backgroundColor: '#0A0A0F',
    },
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 12,
        gap: 12,
    },
    closeIcon: {
        padding: 4,
    },
    progressTrack: {
        flex: 1,
        height: 16,
        backgroundColor: '#2D2D3F',
        borderRadius: 8,
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        backgroundColor: '#58CC02',
        borderRadius: 8,
    },
    stat: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 20,
    },
    heartBadge: {
        backgroundColor: 'rgba(255, 75, 75, 0.15)',
    },
    xpBadge: {
        backgroundColor: 'rgba(234, 179, 8, 0.15)',
    },
    statText: {
        fontSize: 14,
        fontWeight: 'bold',
    },
});
