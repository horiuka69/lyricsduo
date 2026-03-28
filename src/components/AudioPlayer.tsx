import React, { useEffect, useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';

interface AudioPlayerProps {
    url: string;
    onPlaybackStatusUpdate?: (status: any) => void;
    autoPlay?: boolean;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({ url, onPlaybackStatusUpdate, autoPlay = false }) => {
    const [sound, setSound] = useState<Audio.Sound | null>(null);
    const [isPlaying, setIsPlaying] = useState(autoPlay);

    useEffect(() => {
        let isMounted = true;
        async function loadSound() {
            try {
                if (sound) await sound.unloadAsync();
                const { sound: newSound } = await Audio.Sound.createAsync(
                    { uri: url },
                    { shouldPlay: autoPlay },
                    (status: any) => {
                        if (isMounted) {
                            setIsPlaying(status.isPlaying);
                            if (onPlaybackStatusUpdate) onPlaybackStatusUpdate(status);
                        }
                    }
                );
                if (isMounted) setSound(newSound);
            } catch (e) {
                console.error("AudioPlayer Load Error:", e);
            }
        }

        if (url) loadSound();
        return () => {
            isMounted = false;
            sound?.unloadAsync();
        };
    }, [url]);

    const togglePlayback = async () => {
        if (!sound) return;
        const status = await sound.getStatusAsync();
        if (status.isLoaded) {
            if (status.isPlaying) await sound.pauseAsync();
            else await sound.playAsync();
        }
    };

    return (
        <View style={styles.container}>
            <TouchableOpacity onPress={togglePlayback} style={styles.playButton}>
                <Ionicons name={isPlaying ? "pause" : "play"} size={32} color="white" />
            </TouchableOpacity>
            <View style={styles.info}>
                <Text style={styles.label}>{isPlaying ? "Playing Snippet" : "Ready"}</Text>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.1)',
        padding: 12,
        borderRadius: 16,
        marginVertical: 10,
    },
    playButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#1DB954',
        justifyContent: 'center',
        alignItems: 'center',
    },
    info: {
        marginLeft: 12,
    },
    label: {
        color: 'white',
        fontSize: 14,
        fontWeight: '600',
    },
});
