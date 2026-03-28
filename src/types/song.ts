/**
 * Lyrical — Core Types
 */

/** A single timestamped line of lyrics */
export interface LyricLine {
    id: number;
    startTime: number;   // milliseconds
    endTime: number;     // milliseconds
    text: string;        // original language
    translation: string; // English translation
}

/** Full song metadata + lyrics */
export interface Song {
    id: string;
    title: string;
    artist: string;
    album: string;
    language: string;
    genre: string;
    coverUrl: string;
    audioUrl: string;
    durationMs: number;
    lyrics: LyricLine[];
}

/** AI-powered word/phrase explanation */
export interface WordExplanation {
    word: string;
    literal: string;         // dictionary translation
    context: string;         // cultural / slang explanation
    example?: string;        // usage example
    relatedSlang?: string[]; // related slang terms
    emoji?: string;          // fun emoji for the vibe
}

/** Quiz question types */
export type QuizType = 'fill-in-the-blank' | 'translate-the-bar';

/** A single quiz challenge */
export interface QuizChallenge {
    id: string;
    type: QuizType;
    lyricLineId: number;
    question: string;
    options: string[];
    correctIndex: number;
    xpReward: number;
}
