import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    TextInput,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Image,
    Animated as RNAnimated,
    Alert,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { fetchLyrics } from '../../src/services/lyricsService';
import { LyricLine, WordExplanation } from '../../src/types/song';
import { Colors, FontSize, Spacing, BorderRadius } from '../../src/theme/colors';
import { XpHeader } from '../../src/components/XpHeader';
import { AudioPlayer } from '../../src/components/AudioPlayer';
import { useGamificationStore } from '../../src/context/useGamificationStore';
import { usePlayback } from '../../src/context/PlaybackContext';
import { tokenizeLyrics, cleanWord } from '../../src/utils/lyricParser';
import { getWordExplanation, verifyTranslation } from '../../src/utils/aiPrompt';
import WordTapSheet from '../../src/components/WordTapSheet';
import BottomSheet from '@gorhom/bottom-sheet';

export default function ExerciseScreen() {
    const params = useLocalSearchParams<{
        type: string;
        id: string;
        name: string;
        artist: string;
        album: string;
        cover: string;
        spotifyUri: string;
        previewUrl?: string;
    }>();

    const insets = useSafeAreaInsets();
    const { addXp, loseHeart, hearts, xp } = useGamificationStore();
    const { play: playSpotify, pause: pauseSpotify, isPlaying: isSpotifyPlaying, currentTimeMs } = usePlayback();

    // Components Refs 
    const sheetRef = useRef<BottomSheet>(null);
    const fadeAnim = useRef(new RNAnimated.Value(0)).current;

    // Game Logic State
    const [step, setStep] = useState(0);
    const [totalSteps] = useState(5);
    const [userInput, setUserInput] = useState('');
    const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
    const [isFinished, setIsFinished] = useState(false);

    // Data State
    const [targetLines, setTargetLines] = useState<LyricLine[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<string>('');
    const [isFailed, setIsFailed] = useState(false);
    const [isChecking, setIsChecking] = useState(false);

    // Exercise specific
    const [hiddenWord, setHiddenWord] = useState('');
    const [rawHiddenWord, setRawHiddenWord] = useState('');
    const [selectedExplanation, setSelectedExplanation] = useState<WordExplanation | null>(null);
    const [isExplaining, setIsExplaining] = useState(false);

    // Mastery State
    interface CollectedWord {
        original: string;
        translation: string;
    }
    const [collectedWords, setCollectedWords] = useState<CollectedWord[]>([]);
    const [isQuizPhase, setIsQuizPhase] = useState(false);
    const [quizIndex, setQuizIndex] = useState(0);
    const [replayKey, setReplayKey] = useState(0);
    const [wrongAnswersCount, setWrongAnswersCount] = useState(0);

    // Session-local stats (only committed upon completion)
    const [sessionXp, setSessionXp] = useState(0);
    const [sessionHeartsLost, setSessionHeartsLost] = useState(0);
    const [isMasteryQuizReady, setIsMasteryQuizReady] = useState(false);

    const { recordExerciseComplete, recordWordTap } = useGamificationStore();

    // Sync Mastery with Spotify + End Check
    const { durationMs } = usePlayback();
    useEffect(() => {
        if (params.type === 'mastery' && targetLines.length > 0 && isSpotifyPlaying) {
            const currentIdx = targetLines.findIndex((line, index) => {
                const nextLine = targetLines[index + 1];
                return currentTimeMs >= line.startTime && (!nextLine || currentTimeMs < nextLine.startTime);
            });

            if (currentIdx !== -1 && currentIdx !== step) {
                setStep(currentIdx);
            }

            // End Check: If song is near end and we don't have enough words
            if (durationMs > 0 && currentTimeMs >= durationMs - 1500 && collectedWords.length < 5) {
                pauseSpotify();
                setIsFailed(true);
                setFeedback("The song finished but you didn't catch 5 words! 🛑");
            }
        }
    }, [currentTimeMs, durationMs, targetLines, params.type, isSpotifyPlaying, collectedWords.length]);

    // ────────────────────────────────────────────────────────
    // 1. Data Fetching
    // ────────────────────────────────────────────────────────
    useEffect(() => {
        let isMounted = true;
        const prepare = async () => {
            try {
                const result = await fetchLyrics(params.name, params.artist);
                if (!isMounted) return;

                if (!result || result.lyrics.length < 5) {
                    setError('This song cannot be played since it doesn\'t have available lyrics.');
                    return;
                }

                if (params.type === 'mastery') {
                    const syncedLines = result.lyrics.filter(l => l.startTime >= 0);
                    setTargetLines(syncedLines);
                } else {
                    const syncedLines = result.lyrics.filter(l => l.startTime >= 0);
                    const selection: LyricLine[] = [];
                    const stepSize = Math.floor(syncedLines.length / (totalSteps + 1));
                    for (let i = 1; i <= totalSteps; i++) {
                        selection.push(syncedLines[i * stepSize]);
                    }
                    setTargetLines(selection);
                }

                setIsLoading(false);
                RNAnimated.timing(fadeAnim, {
                    toValue: 1,
                    duration: 500,
                    useNativeDriver: true,
                }).start();

            } catch (err) {
                if (isMounted) setError('Failed to load exercise data.');
            }
        };
        prepare();
        return () => { isMounted = false; };
    }, [params.id]);

    // ────────────────────────────────────────────────────────
    // 2. Logic Step
    // ────────────────────────────────────────────────────────
    useEffect(() => {
        if (targetLines.length === 0 || step >= targetLines.length) return;

        const currentLine = targetLines[step];
        setUserInput('');
        setIsCorrect(null);

        if (params.type === 'lyrics-fill') {
            const tokens = tokenizeLyrics(currentLine.text).filter(w => w.length > 3);
            const wordToHide = tokens[Math.floor(Math.random() * tokens.length)] || tokens[0];
            setRawHiddenWord(wordToHide);
            setHiddenWord(cleanWord(wordToHide));
        }
    }, [step, targetLines, params.type]);

    // ────────────────────────────────────────────────────────
    // 3. Actions
    // ────────────────────────────────────────────────────────
    const handleCheck = async () => {
        const effectiveHearts = hearts - sessionHeartsLost;

        if (effectiveHearts <= 0) {
            Alert.alert(
                "Out of Hearts",
                "Hearts regenerate every hour, or you can buy one with XP in the Learning Hub 💖",
                [{ text: "OK", onPress: () => router.replace('/(tabs)') }]
            );
            return;
        }

        let localIsCorrect = false;
        let localFeedback = '';
        let localCorrectTranslation = '';

        if (isQuizPhase) {
            const currentPair = collectedWords[quizIndex];
            const currentWord = currentPair.original;
            const aiLiteral = currentPair.translation;

            setIsChecking(true);

            // 1. Client-side priority check
            const cleanedInput = cleanWord(userInput);
            const cleanedLiteral = cleanWord(aiLiteral);

            if (cleanedInput.length > 0 && (cleanedInput === cleanedLiteral || cleanedLiteral.includes(cleanedInput) || cleanedInput.includes(cleanedLiteral))) {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                setSessionXp(prev => prev + 20);
                setFeedback("Perfect match! 🌟");
                setIsCorrect(true);
                localIsCorrect = true;
                setIsChecking(false);
            } else {
                try {
                    const lyricSample = targetLines.slice(0, 10).map(l => l.text).join(' ');
                    const result = await verifyTranslation(currentWord, userInput, lyricSample, undefined);
                    localIsCorrect = !!result.isCorrect;
                    localFeedback = result.feedback;
                    localCorrectTranslation = result.correctTranslation;

                    if (localIsCorrect) {
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                        setSessionXp(prev => prev + 20);
                        setFeedback(localFeedback || "Perfect! 🌟");
                        setIsCorrect(true);
                    } else {
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                        setWrongAnswersCount(prev => prev + 1);
                        setSessionHeartsLost(prev => prev + 1);
                        setFeedback(`Actually means: "${localCorrectTranslation || aiLiteral}"\n${localFeedback}`);
                        setIsCorrect(false);
                    }
                } catch (e) {
                    console.error("AI Verify Error (Mastery):", e);
                    const fallbackCorrect = userInput.trim().length > 2;
                    setIsCorrect(fallbackCorrect);
                    localIsCorrect = fallbackCorrect;
                    setFeedback(fallbackCorrect ? "Looks reasonable!" : "Try again!");
                } finally {
                    setIsChecking(false);
                }
            }

            const delay = localIsCorrect ? 2500 : 5000;
            setTimeout(() => {
                if (localIsCorrect) {
                    setFeedback('');
                    setIsCorrect(null);
                    setUserInput('');
                    if (quizIndex < collectedWords.length - 1) {
                        setQuizIndex(i => i + 1);
                    } else {
                        // Success! Commit all
                        recordExerciseComplete(wrongAnswersCount === 0);
                        for (let i = 0; i < sessionHeartsLost; i++) loseHeart();
                        addXp(sessionXp);
                        setIsFinished(true);
                    }
                } else {
                    // Fail: Reset for retry
                    setIsCorrect(null);
                    if (effectiveHearts <= 1) {
                        Alert.alert("Out of Hearts", "You ran out of lives! No progress was saved.", [
                            { text: "Return Home", onPress: () => router.replace('/(tabs)') }
                        ]);
                    }
                }
            }, delay);
            return;
        }

        if (params.type === 'translate') {
            setIsChecking(true);
            try {
                const lyricSample = targetLines.slice(0, 10).map(l => l.text).join(' ');
                const result = await verifyTranslation("the entire line", userInput, targetLines[step]?.text || lyricSample, undefined);
                localIsCorrect = !!result.isCorrect;
                localFeedback = result.feedback;
                localCorrectTranslation = result.correctTranslation;

                if (localIsCorrect) {
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    setSessionXp(prev => prev + 20);
                    setFeedback(localFeedback || "Correct! 🌟");
                    setIsCorrect(true);
                } else {
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                    setWrongAnswersCount(prev => prev + 1);
                    setSessionHeartsLost(prev => prev + 1);
                    setFeedback(`Correct translation: "${localCorrectTranslation}"\n${localFeedback}`);
                    setIsCorrect(false);
                }
            } catch (e) {
                localIsCorrect = userInput.trim().length > 3;
                setIsCorrect(localIsCorrect);
                if (localIsCorrect) setSessionXp(prev => prev + 10);
            } finally {
                setIsChecking(false);
            }
        } else {
            if (params.type === 'lyrics-fill') {
                localIsCorrect = cleanWord(userInput) === hiddenWord;
            } else {
                localIsCorrect = true;
            }

            if (localIsCorrect) {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                setIsCorrect(true);
                setSessionXp(prev => prev + 15);
                setFeedback(getRandomFeedback(true));
            } else {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                setWrongAnswersCount(prev => prev + 1);
                setSessionHeartsLost(prev => prev + 1);
                setIsCorrect(false);
                setFeedback(`It was "${hiddenWord}". ${getRandomFeedback(false)}`);
            }
        }

        const delay = localIsCorrect ? 2000 : 4500;
        setTimeout(() => {
            if (localIsCorrect) {
                setIsCorrect(null);
                setFeedback('');
                setUserInput('');
                if (step < targetLines.length - 1) {
                    setStep(s => s + 1);
                } else {
                    if (params.type === 'mastery' && collectedWords.length > 0) {
                        setIsMasteryQuizReady(true);
                    } else {
                        // Success! Commit all
                        recordExerciseComplete(wrongAnswersCount === 0);
                        for (let i = 0; i < sessionHeartsLost; i++) loseHeart();
                        addXp(sessionXp);
                        setIsFinished(true);
                    }
                }
            } else {
                // Stay for retry
                setIsCorrect(null);
                if (effectiveHearts <= 1) {
                    Alert.alert("Out of Hearts", "You ran out of lives! No progress was saved.", [
                        { text: "Return Home", onPress: () => router.replace('/(tabs)') }
                    ]);
                }
            }
        }, delay);
    };

    const getRandomFeedback = (correct: boolean) => {
        const positive = [
            "Boom! You're a natural. 🕺",
            "Correct! Your brain is growing. 🧠",
            "Spot on! Even the artist would be impressed. 🎤",
            "Easy peasy! Language mastery incoming. 🚀",
            "You got the rhythm! 🎸"
        ];
        const negative = [
            "Close, but no cigar. Try again! 🚭",
            "Oops! That word is playing hard to get. 🏃‍♂️",
            "Not quite. Deep breaths, you got this! 🧘‍♂️",
            "The rhythm got you that time. Try once more! 🥁",
            "Almost! Your ears just need a quick calibration. 📡"
        ];
        const list = correct ? positive : negative;
        return list[Math.floor(Math.random() * list.length)];
    };

    const handleWordTap = (word: string) => {
        const cleaned = cleanWord(word);
        setIsExplaining(true);
        setSelectedExplanation(null);
        sheetRef.current?.expand();

        if (params.type === 'mastery' && !collectedWords.find(cw => cw.original === cleaned)) {
            // Placeholder till AI responds
            const newCollected = [...collectedWords, { original: cleaned, translation: word }];
            setCollectedWords(newCollected);

            if (newCollected.length >= 5) {
                pauseSpotify();
                // NO AUTOMATIC START. Wait for button tap.
                setIsMasteryQuizReady(true);
            }
        }

        // REAL AI Call
        getWordExplanation(word, targetLines[step]?.text || '')
            .then(explanation => {
                setSelectedExplanation(explanation);
                setIsExplaining(false);
                setSessionXp(prev => prev + 5);
                recordWordTap();

                // Update the collected word with the REAL translation for client-side checking
                if (params.type === 'mastery') {
                    setCollectedWords(prev => prev.map(cw =>
                        cw.original === cleaned ? { ...cw, translation: explanation.literal } : cw
                    ));
                }
            })
            .catch(err => {
                console.error("AI Fetch error:", err);
                setIsExplaining(false);
            });
    };

    if (isLoading) return <ActivityIndicator style={styles.center} size="large" color={Colors.accent.green} />;

    if (error) return (
        <View style={styles.center}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={() => router.back()}><Text style={{ color: 'white' }}>Go Back</Text></TouchableOpacity>
        </View>
    );

    if (isFailed) return (
        <View style={styles.center}>
            <Ionicons name="alert-circle" size={80} color="#FF4B4B" />
            <Text style={styles.finishedTitle}>Song Over!</Text>
            <Text style={{ color: 'white', marginTop: 10, textAlign: 'center', paddingHorizontal: 40 }}>
                {feedback || "You missed the 5-word goal! Don't let the rhythm discourage you, try again! 🎧"}
            </Text>
            <TouchableOpacity onPress={() => router.back()} style={[styles.finishBtn, { backgroundColor: '#FF4B4B' }]}>
                <Text style={styles.finishBtnText}>Try Again</Text>
            </TouchableOpacity>
        </View>
    );

    if (isFinished) return (
        <View style={styles.center}>
            <Ionicons name="trophy" size={80} color={Colors.accent.green} />
            <Text style={styles.finishedTitle}>Session Complete!</Text>
            <Text style={{ color: 'white', marginTop: 10, textAlign: 'center' }}>
                {collectedWords.length > 0 ? "You collected slang and context like a pro! 🚀" : "XP earned, vocab expanded! 🚀"}
            </Text>
            <TouchableOpacity onPress={() => router.replace('/(tabs)')} style={styles.finishBtn}>
                <Text style={styles.finishBtnText}>Return to Lab</Text>
            </TouchableOpacity>
        </View>
    );

    if (isQuizPhase) {
        return (
            <View style={styles.container}>
                <XpHeader
                    currentStep={quizIndex}
                    totalSteps={collectedWords.length}
                    forcedHearts={hearts - sessionHeartsLost}
                    forcedXp={xp + sessionXp}
                />
                <View style={[styles.inner, { justifyContent: 'center' }]}>
                    <Text style={styles.exerciseTitle}>Final Challenge!</Text>
                    <Text style={{ color: 'white', fontSize: 20, textAlign: 'center', marginBottom: 20 }}>
                        Translate the word you tapped:
                    </Text>
                    <Text style={{ color: Colors.accent.cyan, fontSize: 32, fontWeight: 'bold', textAlign: 'center', marginBottom: 40 }}>
                        "{collectedWords[quizIndex]?.original}"
                    </Text>

                    <TextInput
                        style={styles.input}
                        placeholder="Type translation..."
                        placeholderTextColor={Colors.text.tertiary}
                        value={userInput}
                        onChangeText={setUserInput}
                        autoFocus
                    />
                    <TouchableOpacity
                        style={[styles.checkBtn, { marginTop: 20 }, (isChecking || isCorrect !== null) && { opacity: 0.7 }]}
                        onPress={handleCheck}
                        disabled={isChecking || isCorrect !== null}
                    >
                        {isChecking ? <ActivityIndicator color="black" /> : <Text style={styles.checkBtnText}>SUBMIT</Text>}
                    </TouchableOpacity>

                    <View style={[styles.feedbackArea, { marginTop: 20 }]}>
                        {feedback ? (
                            <View style={styles.feedbackContainer}>
                                <Text style={[
                                    styles.feedbackText,
                                    isCorrect === false && { color: '#FF4B4B' },
                                    { fontSize: 18 }
                                ]}>
                                    {feedback}
                                </Text>
                            </View>
                        ) : isChecking ? (
                            <Text style={{ color: Colors.text.tertiary, textAlign: 'center' }}>
                                AI is checking your translation... 🧠
                            </Text>
                        ) : null}
                    </View>
                </View>
            </View>
        );
    }

    if (isMasteryQuizReady && !isQuizPhase) {
        return (
            <View style={styles.container}>
                <XpHeader
                    currentStep={5}
                    totalSteps={5}
                    forcedHearts={hearts - sessionHeartsLost}
                    forcedXp={xp + sessionXp}
                />
                <View style={[styles.center, { padding: 20 }]}>
                    <Ionicons name="school" size={80} color={Colors.accent.green} />
                    <Text style={styles.finishedTitle}>Vocab Ready!</Text>
                    <Text style={{ color: 'white', marginTop: 10, marginBottom: 20, textAlign: 'center', paddingHorizontal: 20 }}>
                        You captured 5 words. Review them now or start the quiz!
                    </Text>

                    <View style={{ flex: 1, width: '100%', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 15, padding: 15, marginBottom: 20 }}>
                        <Text style={{ color: Colors.text.tertiary, marginBottom: 10, fontWeight: 'bold' }}>Word List:</Text>
                        {collectedWords.map((cw, i) => (
                            <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                                <Text style={{ color: Colors.accent.cyan, fontSize: 16 }}>{cw.original}</Text>
                                <Text style={{ color: 'white', fontSize: 16 }}>{cw.translation}</Text>
                            </View>
                        ))}
                    </View>

                    <TouchableOpacity
                        onPress={() => {
                            setIsMasteryQuizReady(false);
                            setIsQuizPhase(true);
                            setFeedback('');
                        }}
                        style={[styles.finishBtn, { width: '100%' }]}
                    >
                        <Text style={styles.finishBtnText}>START QUIZ 🧠</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    }

    const currentLine = targetLines[step];

    return (
        <View style={styles.container}>
            <XpHeader
                currentStep={step}
                totalSteps={targetLines.length}
                forcedHearts={hearts - sessionHeartsLost}
                forcedXp={xp + sessionXp}
            />

            <KeyboardAvoidingView
                style={styles.inner}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            >
                <View style={styles.questionCard}>
                    <Text style={styles.exerciseTitle}>
                        {params.type === 'mastery' ? `Tap 5 words to start quiz (${collectedWords.length}/5)` :
                            params.type === 'translate' ? 'Translate this line:' :
                                params.type === 'reading' ? 'Pronunciation & Meaning:' : 'Fill in the blank:'}
                    </Text>

                    {params.previewUrl && params.type !== 'mastery' && (
                        <AudioPlayer key={replayKey} url={params.previewUrl} autoPlay={true} />
                    )}

                    {params.type === 'mastery' && (
                        <TouchableOpacity
                            style={[styles.masteryPlayBtn, isSpotifyPlaying && styles.masteryStopBtn]}
                            onPress={() => isSpotifyPlaying ? pauseSpotify() : playSpotify(params.spotifyUri)}
                        >
                            <Ionicons name={isSpotifyPlaying ? "pause" : "play"} size={24} color={isSpotifyPlaying ? "white" : "black"} />
                            <Text style={[styles.masteryPlayText, isSpotifyPlaying && { color: 'white' }]}>
                                {isSpotifyPlaying ? "PAUSE" : "PLAY SONG"}
                            </Text>
                        </TouchableOpacity>
                    )}



                    {(params.type === 'reading' || params.type === 'mastery') ? (
                        <View style={styles.tokenContainer}>
                            {(currentLine?.text || "").split(/\s+/).map((word, i) => (
                                <TouchableOpacity key={i} onPress={() => handleWordTap(word)}>
                                    <Text style={styles.tokenText}>{word} </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    ) : (
                        <View style={styles.lineBox}>
                            {params.type === 'translate' && (
                                <TouchableOpacity
                                    style={styles.inlinePlayBtn}
                                    onPress={() => setReplayKey(k => k + 1)}
                                >
                                    <Ionicons name="volume-medium-outline" size={24} color={Colors.accent.green} />
                                    <Text style={styles.inlinePlayText}>REPLAY</Text>
                                </TouchableOpacity>
                            )}
                            <Text style={styles.targetText}>
                                {params.type === 'lyrics-fill'
                                    ? (currentLine?.text || "").replace(rawHiddenWord, '_____')
                                    : (currentLine?.text || "")}
                            </Text>
                            {params.type === 'translate' && (
                                <Text style={styles.translationHint}>{currentLine?.translation}</Text>
                            )}
                        </View>
                    )}
                </View>

                {params.type !== 'reading' && params.type !== 'mastery' && (
                    <View style={styles.inputArea}>
                        <TextInput
                            style={[
                                styles.input,
                                isCorrect === true && styles.inputCorrect,
                                isCorrect === false && styles.inputWrong,
                            ]}
                            placeholder="Type here..."
                            placeholderTextColor={Colors.text.tertiary}
                            value={userInput}
                            onChangeText={setUserInput}
                            autoCorrect={false}
                            autoFocus
                        />
                        <TouchableOpacity
                            style={[styles.checkBtn, (isCorrect !== null || isChecking) && { opacity: 0.7 }]}
                            onPress={handleCheck}
                            disabled={isCorrect !== null || isChecking}
                        >
                            {isChecking ? <ActivityIndicator color="black" /> : <Text style={styles.checkBtnText}>CHECK</Text>}
                        </TouchableOpacity>

                        {(feedback || isChecking) && (
                            <View style={[styles.feedbackArea, { marginTop: 15 }]}>
                                {feedback ? (
                                    <View style={styles.feedbackContainer}>
                                        <Text style={[
                                            styles.feedbackText,
                                            isCorrect === false && { color: '#FF4B4B' }
                                        ]}>
                                            {feedback}
                                        </Text>
                                    </View>
                                ) : (
                                    <Text style={{ color: Colors.text.tertiary, textAlign: 'center' }}>
                                        AI is checking your translation... 🧠
                                    </Text>
                                )}
                            </View>
                        )}
                    </View>
                )}

                {params.type === 'reading' && (
                    <TouchableOpacity style={styles.checkBtn} onPress={handleCheck}>
                        <Text style={styles.checkBtnText}>NEXT LINE</Text>
                    </TouchableOpacity>
                )}
            </KeyboardAvoidingView>

            <WordTapSheet
                ref={sheetRef}
                explanation={selectedExplanation}
                isLoading={isExplaining}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.bg.primary },
    inner: { flex: 1, padding: Spacing.lg },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.bg.primary },
    questionCard: {
        backgroundColor: Colors.bg.secondary,
        padding: Spacing.lg,
        borderRadius: BorderRadius.lg,
        marginVertical: Spacing.md,
    },
    exerciseTitle: {
        fontSize: FontSize.h3,
        fontWeight: '800',
        color: Colors.text.primary,
        marginBottom: Spacing.md,
    },
    masteryPlayBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Colors.accent.green,
        padding: Spacing.md,
        borderRadius: BorderRadius.md,
        marginBottom: Spacing.md,
        gap: 8,
    },
    masteryPlayText: {
        fontWeight: '800',
        color: 'black',
        fontSize: 16,
    },
    masteryStopBtn: {
        backgroundColor: '#FF4B4B',
    },
    lineBox: {
        padding: Spacing.lg,
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderRadius: BorderRadius.md,
        alignItems: 'center',
    },
    targetText: {
        fontSize: 22,
        fontWeight: '700',
        color: 'white',
        textAlign: 'center',
    },
    translationHint: {
        fontSize: FontSize.body,
        color: Colors.text.tertiary,
        marginTop: Spacing.sm,
        fontStyle: 'italic',
    },
    tokenContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        padding: Spacing.md,
    },
    tokenText: {
        fontSize: 22,
        color: Colors.accent.cyan,
        fontWeight: '600',
        textDecorationLine: 'underline',
    },
    inputArea: { gap: Spacing.md, marginTop: 'auto' },
    input: {
        backgroundColor: Colors.bg.secondary,
        padding: Spacing.lg,
        borderRadius: BorderRadius.md,
        color: 'white',
        fontSize: 18,
        borderWidth: 2,
        borderColor: Colors.border.subtle,
    },
    inputCorrect: { borderColor: Colors.accent.green },
    inputWrong: { borderColor: '#FF4B4B' },
    checkBtn: {
        backgroundColor: Colors.accent.green,
        padding: Spacing.lg,
        borderRadius: BorderRadius.md,
        alignItems: 'center',
    },
    checkBtnText: { fontWeight: '900', color: 'black', fontSize: 18 },
    finishedTitle: { fontSize: 28, fontWeight: '900', color: 'white', marginTop: 20 },
    finishBtn: { backgroundColor: Colors.accent.green, padding: 15, borderRadius: 30, marginTop: 40, width: 200, alignItems: 'center' },
    finishBtnText: { fontWeight: '800', color: 'black' },
    errorText: { color: 'white', marginBottom: 20 },
    feedbackArea: {
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: Spacing.sm,
    },
    feedbackContainer: {
        backgroundColor: 'rgba(0,0,0,0.3)',
        padding: Spacing.md,
        borderRadius: BorderRadius.md,
        width: '100%',
    },
    feedbackText: {
        color: Colors.accent.green,
        fontSize: 16,
        fontWeight: '700',
        textAlign: 'center',
        lineHeight: 22,
    },
    inlinePlayBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(29, 185, 84, 0.1)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        marginBottom: 12,
        gap: 6,
    },
    inlinePlayText: {
        color: Colors.accent.green,
        fontWeight: '700',
        fontSize: 12,
    },
});
