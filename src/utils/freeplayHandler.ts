import { Linking, AppState, AppStateStatus } from 'react-native';
import { useGamificationStore } from '../context/useGamificationStore';

/**
 * Opens a song in the Spotify app and listens for the user to return
 * to reward them with XP for their "Freeplay" session.
 */
export const openSpotifyFreeplay = async (spotifyUri: string) => {
    const { addXp } = useGamificationStore.getState();

    try {
        const supported = await Linking.canOpenURL(spotifyUri);

        if (supported) {
            await Linking.openURL(spotifyUri);

            // Setup a one-time listener to detect when they come back
            const handleAppStateChange = (nextAppState: AppStateStatus) => {
                if (nextAppState === 'active') {
                    // Reward user for completing a Freeplay session
                    addXp(50);
                    console.log('User returned from Spotify - XP rewarded!');

                    // Cleanup listener
                    subscription.remove();
                }
            };

            const subscription = AppState.addEventListener('change', handleAppStateChange);
        } else {
            // Fallback to web link if app isn't installed
            const webUrl = `https://open.spotify.com/track/${spotifyUri.split(':').pop()}`;
            await Linking.openURL(webUrl);
        }
    } catch (error) {
        console.error('Error opening Spotify:', error);
    }
};
