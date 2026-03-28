import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { View, StyleSheet } from 'react-native';
import { SpotifyProvider } from '../src/context/SpotifyContext';
import { PlaybackProvider } from '../src/context/PlaybackContext';
import { Colors } from '../src/theme/colors';
import { useGamificationStore } from '../src/context/useGamificationStore';

function LayoutContent() {
    const { checkHeartRegeneration, updateStreak } = useGamificationStore();

    useEffect(() => {
        // Initial check on mount
        checkHeartRegeneration();
        updateStreak();

        // Optional: check every minute while app is open
        const interval = setInterval(() => {
            checkHeartRegeneration();
        }, 60000);

        return () => clearInterval(interval);
    }, []);

    return (
        <View style={styles.root}>
            <Stack
                screenOptions={{
                    headerShown: false,
                    contentStyle: {
                        backgroundColor: Colors.bg.primary,
                    },
                    animation: 'slide_from_right',
                }}
            >
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="lyric/[id]" options={{ headerShown: false, presentation: 'modal' }} />
                <Stack.Screen name="exercise/[type]" options={{ headerShown: false, presentation: 'card' }} />
                <Stack.Screen name="playlist/[id]" options={{ headerShown: false }} />
            </Stack>
        </View>
    );
}

export default function RootLayout() {
    return (
        <GestureHandlerRootView style={styles.root}>
            <SpotifyProvider>
                <PlaybackProvider>
                    <LayoutContent />
                </PlaybackProvider>
            </SpotifyProvider>
        </GestureHandlerRootView>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: Colors.bg.primary,
    },
});
