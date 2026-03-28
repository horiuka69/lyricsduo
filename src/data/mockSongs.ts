import { Song, QuizChallenge } from '../types/song';

/**
 * Mock German Rap track with timestamped lyrics.
 * Timestamps are in milliseconds, simulating a real synchronized lyric feed.
 */
export const MOCK_SONGS: Song[] = [
    {
        id: 'de-rap-001',
        title: 'Straßenpoesie',
        artist: 'MC Berliner',
        album: 'Nachtschicht',
        language: 'German',
        genre: 'German Rap',
        coverUrl: 'https://picsum.photos/seed/strasse/400/400',
        audioUrl: '', // empty for mock — will use local asset later
        durationMs: 198000, // 3:18
        lyrics: [
            {
                id: 1,
                startTime: 0,
                endTime: 5200,
                text: 'Die Straße ruft, ich hör sie jede Nacht',
                translation: 'The street calls, I hear it every night',
            },
            {
                id: 2,
                startTime: 5200,
                endTime: 10400,
                text: 'Berlin bei Regen, grau wird bunt gemacht',
                translation: 'Berlin in rain, grey is made colorful',
            },
            {
                id: 3,
                startTime: 10400,
                endTime: 15800,
                text: 'Ich lauf durch Kreuzberg, Kopfhörer auf laut',
                translation: 'I walk through Kreuzberg, headphones on loud',
            },
            {
                id: 4,
                startTime: 15800,
                endTime: 21000,
                text: 'Jeder Beat ein Herzschlag, jeder Takt vertraut',
                translation: 'Every beat a heartbeat, every bar familiar',
            },
            {
                id: 5,
                startTime: 21000,
                endTime: 26200,
                text: 'Brudi, gib mir fünf, wir kennen diesen Weg',
                translation: 'Bro, give me five, we know this path',
            },
            {
                id: 6,
                startTime: 26200,
                endTime: 31500,
                text: 'Von der Platte bis zum Studio, kein Stress',
                translation: 'From the block to the studio, no stress',
            },
            {
                id: 7,
                startTime: 31500,
                endTime: 36800,
                text: 'Meine Jungs sind real, kein Fake, kein Schein',
                translation: 'My boys are real, no fake, no pretense',
            },
            {
                id: 8,
                startTime: 36800,
                endTime: 42000,
                text: 'Wir schreiben Geschichte, Zeile für Zeile, Stein für Stein',
                translation: 'We write history, line by line, stone by stone',
            },
            {
                id: 9,
                startTime: 42000,
                endTime: 47500,
                text: '[Hook] Straßenpoesie, fühl den Vibe',
                translation: '[Hook] Street poetry, feel the vibe',
            },
            {
                id: 10,
                startTime: 47500,
                endTime: 53000,
                text: 'Jedes Wort ein Bild, jede Zeile tief',
                translation: 'Every word a picture, every line deep',
            },
            {
                id: 11,
                startTime: 53000,
                endTime: 58500,
                text: 'Wir malen mit Worten auf Beton',
                translation: 'We paint with words on concrete',
            },
            {
                id: 12,
                startTime: 58500,
                endTime: 64000,
                text: 'Das ist unsre Sprache, unser Ton',
                translation: 'This is our language, our tone',
            },
            {
                id: 13,
                startTime: 64000,
                endTime: 69500,
                text: 'Ich checke die Lage, Augen auf wie ein Adler',
                translation: "I check the situation, eyes open like an eagle",
            },
            {
                id: 14,
                startTime: 69500,
                endTime: 75000,
                text: 'Lass die Hater reden, ich bleib auf meinem Kader',
                translation: 'Let the haters talk, I stay on my squad',
            },
            {
                id: 15,
                startTime: 75000,
                endTime: 80500,
                text: 'Ehrenmann durch und durch, kein Blender',
                translation: 'Man of honor through and through, no poser',
            },
            {
                id: 16,
                startTime: 80500,
                endTime: 86000,
                text: 'Mein Kopf bleibt klar, auch wenn die Welt sich dreht und blendet',
                translation: 'My head stays clear, even when the world spins and dazzles',
            },
        ],
    },
];

/**
 * Mock quiz challenges generated from the song above.
 */
export const MOCK_QUIZZES: QuizChallenge[] = [
    {
        id: 'q1',
        type: 'fill-in-the-blank',
        lyricLineId: 5,
        question: '"____, gib mir fünf, wir kennen diesen Weg"',
        options: ['Brudi', 'Schwester', 'Alter', 'Kumpel'],
        correctIndex: 0,
        xpReward: 15,
    },
    {
        id: 'q2',
        type: 'translate-the-bar',
        lyricLineId: 7,
        question: '"Meine Jungs sind real, kein Fake, kein Schein"',
        options: [
            'My boys are real, no fake, no pretense',
            'My friends are happy, no worries, no problems',
            'My team is strong, no weakness, no doubt',
            'My crew is loud, no rest, no sleep',
        ],
        correctIndex: 0,
        xpReward: 20,
    },
    {
        id: 'q3',
        type: 'fill-in-the-blank',
        lyricLineId: 15,
        question: '"____ durch und durch, kein Blender"',
        options: ['Ehrenmann', 'Gentleman', 'Bösewicht', 'Angeber'],
        correctIndex: 0,
        xpReward: 15,
    },
    {
        id: 'q4',
        type: 'translate-the-bar',
        lyricLineId: 6,
        question: '"Von der Platte bis zum Studio, kein Stress"',
        options: [
            'From the block to the studio, no stress',
            'From the record to the stage, no fear',
            'From the apartment to the office, no trouble',
            'From the street to the club, no drama',
        ],
        correctIndex: 0,
        xpReward: 20,
    },
];

export const getSongById = (id: string): Song | undefined =>
    MOCK_SONGS.find((s) => s.id === id);
