import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

const MAX_HEARTS = 5;
const REFILL_INTERVAL = 60 * 60 * 1000; // 1 hour in ms
const HEART_COST = 500;

interface Statistics {
    totalXp: number;
    exercisesCompleted: number;
    wordsTapped: number;
    perfectSessions: number;
}

interface GamificationState {
    xp: number;
    hearts: number;
    streak: number;
    lastLoginDate: string | null;
    lastHeartRefill: number; // timestamp
    stats: Statistics;

    // Actions
    addXp: (amount: number) => void;
    loseHeart: () => void;
    buyHeart: () => { success: boolean; error?: string };
    checkHeartRegeneration: () => void;
    recordExerciseComplete: (isPerfect: boolean) => void;
    recordWordTap: () => void;
    updateStreak: () => void;
}

export const useGamificationStore = create<GamificationState>()(
    persist(
        (set, get) => ({
            xp: 0,
            hearts: MAX_HEARTS,
            streak: 0,
            lastLoginDate: null,
            lastHeartRefill: Date.now(),
            stats: {
                totalXp: 0,
                exercisesCompleted: 0,
                wordsTapped: 0,
                perfectSessions: 0,
            },

            addXp: (amount) => set((state) => ({
                xp: state.xp + amount,
                stats: { ...state.stats, totalXp: (state.stats.totalXp || 0) + amount }
            })),

            loseHeart: () => {
                const currentHearts = get().hearts;
                if (currentHearts === MAX_HEARTS) {
                    set({ lastHeartRefill: Date.now() });
                }
                set((state) => ({ hearts: Math.max(0, state.hearts - 1) }));
            },

            buyHeart: () => {
                const state = get();
                if (state.hearts >= MAX_HEARTS) return { success: false, error: "Hearts are already full!" };
                if (state.xp < HEART_COST) return { success: false, error: `Need ${HEART_COST} XP to buy a heart!` };

                set((s) => ({
                    xp: s.xp - HEART_COST,
                    hearts: s.hearts + 1,
                    lastHeartRefill: s.hearts + 1 === MAX_HEARTS ? Date.now() : s.lastHeartRefill
                }));
                return { success: true };
            },

            checkHeartRegeneration: () => {
                const { hearts, lastHeartRefill } = get();
                if (hearts >= MAX_HEARTS) return;

                const now = Date.now();
                const elapsed = now - lastHeartRefill;
                const heartsToAdd = Math.floor(elapsed / REFILL_INTERVAL);

                if (heartsToAdd > 0) {
                    const newHeartCount = Math.min(MAX_HEARTS, hearts + heartsToAdd);
                    const newRefillTime = newHeartCount === MAX_HEARTS
                        ? now
                        : lastHeartRefill + (heartsToAdd * REFILL_INTERVAL);

                    set({
                        hearts: newHeartCount,
                        lastHeartRefill: newRefillTime
                    });
                }
            },

            recordExerciseComplete: (isPerfect) => set((state) => ({
                stats: {
                    ...state.stats,
                    exercisesCompleted: (state.stats.exercisesCompleted || 0) + 1,
                    perfectSessions: isPerfect ? (state.stats.perfectSessions || 0) + 1 : (state.stats.perfectSessions || 0)
                }
            })),

            recordWordTap: () => set((state) => ({
                stats: {
                    ...state.stats,
                    wordsTapped: (state.stats.wordsTapped || 0) + 1
                }
            })),

            updateStreak: () => {
                const today = new Date().toDateString();
                const lastLogin = get().lastLoginDate;

                if (lastLogin === today) return;

                const lastDate = lastLogin ? new Date(lastLogin) : null;
                const yesterday = new Date();
                yesterday.setDate(yesterday.getDate() - 1);

                if (lastDate?.toDateString() === yesterday.toDateString()) {
                    set((state) => ({ streak: state.streak + 1, lastLoginDate: today }));
                } else {
                    set({ streak: 1, lastLoginDate: today });
                }
            },
        }),
        {
            name: 'gamification-storage-v2', // bumped version
            storage: createJSONStorage(() => AsyncStorage),
        }
    )
);
