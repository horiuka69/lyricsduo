import { WordExplanation } from '../types/song';
import { ENV } from '../config/env';

/**
 * Builds the system instruction for the Gemini "Context Engine".
 * The AI acts as a cool local friend, NOT a dictionary.
 */
export const buildSystemPrompt = (language: string, genre: string): string => `
You are a cool, friendly local from the ${language}-speaking world who is deeply into ${genre} culture.
You're explaining lyrics to a friend who is learning ${language} through music.

Your style:
- Be casual and fun, like texting a friend
- Explain the VIBE not just the definition
- If it's slang, explain where it comes from and who uses it
- Mention cultural context (city, subculture, era)
- Use emojis naturally
- Keep it short — 2-3 sentences max per section
- If the word is in English but used in a non-English song, explain WHY the artist code-switched

You MUST respond with valid JSON only, no markdown fences, no extra text, in this exact format:
{
  "word": "<the word or phrase>",
  "literal": "<dictionary translation to English>",
  "context": "<cultural/slang explanation — the real meaning on the street>",
  "example": "<a quick usage example in a sentence, with translation>",
  "relatedSlang": ["<similar slang term 1>", "<similar slang term 2>"],
  "emoji": "<one emoji that captures the vibe>"
}
`;

/**
 * Builds the user message for explaining a specific word in context.
 */
export const buildUserPrompt = (
    word: string,
    fullLine: string,
    language: string
): string =>
    `Explain the word/phrase "${word}" as used in this ${language} lyric line: "${fullLine}"

Important: Focus on how this word is used IN THIS SPECIFIC CONTEXT. If it has slang or cultural meaning, prioritize that over the dictionary definition.`;

/**
 * Builds the user message for verifying a translation.
 */
export const buildVerificationPrompt = (
    wordOrLine: string,
    userInput: string,
    contextInfo: string,
    language: string
): string => {
    const isFullLine = wordOrLine.toLowerCase().includes('entire line') || wordOrLine.toLowerCase().includes('following line');

    return `You are a helpful language teacher. A student learning ${language} translated a term into English.

${isFullLine ?
            `LYRIC LINE: "${contextInfo}"
STUDENT'S LINE TRANSLATION: "${userInput}"` :
            `SPECIFIC TERM: "${wordOrLine}"
CONTEXT (Lyrics): "...${contextInfo.substring(0, 100)}..."
STUDENT'S TRANSLATION: "${userInput}"`}

GOAL: Determine if the student understood the core meaning.

LENIENCY RULES (Be Generous):
1. ACCEPT synonyms, slang, or common variants (e.g., if the word is "casa", accept "house", "home", "place").
2. IGNORE grammar details like "a", "the", or "to" (e.g., if the word is "correr", accept "run" or "to run").
3. IGNORE punctuation, case, and diacritics (accents).
4. If it's a phrase, accept it if they got the main action or subject right.

ACCURACY RULES:
1. If the translation is completely unrelated to the term, or refers to a different object/action entirely, mark it false.
2. If they just typed the original ${language} word back, mark it false.

Respond with valid JSON ONLY:
{
  "isCorrect": <boolean>,
  "feedback": "<very short encouraging feedback if correct, or a 1-word hint if wrong>",
  "correctTranslation": "<the most natural English translation>"
}`;
};

/**
 * Detects the likely language of a text using simple heuristics.
 */
export const detectLanguage = (text: string): string => {
    const lower = text.toLowerCase();

    // German indicators
    if (/[äöüß]/.test(lower) || /\b(ich|und|der|die|das|ist|ein|nicht|mit|auf|bin|mein|wir|hab|bist|dein|noch|schon|hier)\b/.test(lower)) {
        return 'German';
    }
    // Spanish indicators
    if (/[ñ¿¡]/.test(lower) || /\b(el|la|los|las|es|en|que|no|por|una|con|para|como|pero|más|esta|todo|tiene)\b/.test(lower)) {
        return 'Spanish';
    }
    // French indicators
    if (/[àâæçéèêëïîôœùûü]/.test(lower) || /\b(le|la|les|de|des|un|une|et|en|je|tu|il|est|pas|que|dans|pour|sur|avec|sont|nous|vous|mais|comme)\b/.test(lower)) {
        return 'French';
    }
    // Italian indicators
    if (/\b(il|lo|la|gli|le|di|da|che|non|per|con|sono|una|come|anche|questo|tutto|più|essere)\b/.test(lower)) {
        return 'Italian';
    }
    // Portuguese indicators
    if (/[ãõ]/.test(lower) || /\b(não|uma|com|para|que|como|mais|por|tem|são|esta|isso|ele|ela)\b/.test(lower)) {
        return 'Portuguese';
    }
    // Japanese indicators
    if (/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/.test(text)) {
        return 'Japanese';
    }
    // Korean indicators
    if (/[\uAC00-\uD7AF]/.test(text)) {
        return 'Korean';
    }
    // Czech/Slovak indicators
    if (/[ěščřžýáíéůúďťň]/.test(lower) || /\b(je|na|se|to|že|jsem|jako|ale|tak|už|jen|byl|být|co|ten|ani|jsou|všechno|mám|tady)\b/.test(lower)) {
        return 'Czech';
    }

    return 'Unknown';
};

/**
 * Detects the genre from the overall feel of the lyrics.
 */
export const detectGenre = (_text: string): string => {
    return 'Music';
};

/**
 * Calls the Google Gemini API to get a word explanation.
 * Uses the free tier of Gemini Flash.
 */
const callGemini = async (
    word: string,
    fullLine: string,
    language: string,
    genre: string
): Promise<WordExplanation> => {
    const apiKey = ENV.GEMINI_API_KEY;

    // Try models in order of preference — different projects have different quotas
    const models = [
        'gemini-1.5-flash',
        'gemini-2.0-flash-lite',
        'gemini-2.0-flash',
    ];

    let lastError: Error | null = null;

    for (const model of models) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    systemInstruction: {
                        parts: [{ text: buildSystemPrompt(language, genre) }],
                    },
                    contents: [
                        {
                            role: 'user',
                            parts: [{ text: buildUserPrompt(word, fullLine, language) }],
                        },
                    ],
                    generationConfig: {
                        temperature: 0.7,
                        maxOutputTokens: 400,
                        responseMimeType: 'application/json',
                    },
                }),
            });

            console.log(`[AI] Gemini ${model} Status:`, response.status);

            if (response.status === 429) {
                // Rate limited — try next model
                const errorData = await response.json().catch(() => ({}));
                console.warn(`Gemini ${model} rate limited, trying next model...`);
                lastError = new Error(errorData?.error?.message ?? 'Rate limited');
                continue;
            }

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                const isNotFound = response.status === 404 || errorData?.error?.status === 'NOT_FOUND';

                if (isNotFound) {
                    console.warn(`Gemini ${model} not available, trying next model...`);
                } else {
                    console.warn(`Gemini ${model} error ${response.status}, trying next model...`);
                }

                lastError = new Error(errorData?.error?.message ?? `Gemini API error: ${response.status}`);
                continue;
            }

            const data = await response.json();
            const content = data?.candidates?.[0]?.content?.parts?.[0]?.text;

            if (!content) {
                lastError = new Error('No content in Gemini response');
                continue;
            }

            // Clean up the content — remove markdown fences if present
            const cleanContent = content
                .replace(/```json\s*/g, '')
                .replace(/```\s*/g, '')
                .trim();

            const parsed = JSON.parse(cleanContent);

            return {
                word: parsed.word ?? word,
                literal: parsed.literal ?? 'No translation available',
                context: parsed.context ?? 'No context available',
                example: parsed.example,
                relatedSlang: parsed.relatedSlang ?? parsed.related_slang ?? [],
                emoji: parsed.emoji ?? '🎤',
            };
        } catch (err: any) {
            console.warn(`Gemini ${model} failed:`, err.message);
            lastError = err;
            continue;
        }
    }

    // All models failed
    throw lastError ?? new Error('All Gemini models failed');
};

/**
 * Generic helper to call Gemini with a prompt and get JSON back.
 */
export const callGeminiGeneric = async (
    prompt: string,
    systemInstruction?: string
): Promise<any> => {
    const apiKey = ENV.GEMINI_API_KEY;
    const models = [
        'gemini-1.5-flash',
        'gemini-2.0-flash-lite',
        'gemini-2.0-flash',
    ];

    let lastError: Error | null = null;
    for (const model of models) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...(systemInstruction ? {
                        systemInstruction: { parts: [{ text: systemInstruction }] }
                    } : {}),
                    contents: [{ role: 'user', parts: [{ text: prompt }] }],
                    generationConfig: {
                        temperature: 0.3,
                        maxOutputTokens: 500,
                        responseMimeType: 'application/json',
                    },
                }),
            });

            if (response.status === 404) {
                console.warn(`Gemini ${model} not found, trying next...`);
                continue;
            }

            if (!response.ok) {
                const err = await response.json().catch(() => ({}));
                throw new Error(err.error?.message || `Status ${response.status}`);
            }

            const data = await response.json();
            const content = data?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!content) throw new Error('No content');

            const cleanContent = content.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
            return JSON.parse(cleanContent);
        } catch (e: any) {
            lastError = e;
            console.warn(`Gemini ${model} call failed:`, e.message);
            continue;
        }
    }
    throw lastError || new Error('All models failed');
};

/**
 * Gets a word explanation — calls Gemini if API key is set,
 * otherwise returns a helpful fallback.
 */
export const getWordExplanation = async (
    word: string,
    fullLine: string,
    languageHint?: string,
    genreHint?: string
): Promise<WordExplanation> => {
    // Auto-detect language from the lyric line
    const language = languageHint && languageHint !== 'Unknown'
        ? languageHint
        : detectLanguage(fullLine);
    const genre = genreHint ?? detectGenre(fullLine);

    // Use real AI if API key is configured
    if (ENV.GEMINI_API_KEY && ENV.GEMINI_API_KEY.length > 10) {
        try {
            return await callGemini(word, fullLine, language, genre);
        } catch (error: any) {
            console.error('Gemini call failed:', error.message);
            return {
                word,
                literal: 'AI temporarily unavailable',
                context: `Could not get AI explanation: ${error.message}. Try again in a moment!`,
                emoji: '⚠️',
            };
        }
    }

    // ──────────────────────────────────────────────────────────
    // Fallback when no API key is set
    // ──────────────────────────────────────────────────────────
    await new Promise((resolve) => setTimeout(resolve, 300));

    return {
        word,
        literal: `"${word}" — tap to learn more`,
        context: `To get real AI-powered explanations, add your Gemini API key to src/config/env.ts. Get it free from aistudio.google.com/apikey`,
        example: 'Set GEMINI_API_KEY in your config to enable this feature.',
        relatedSlang: [],
        emoji: '🔑',
    };
};

/**
 * Verifies if a user's translation is correct using Gemini.
 */
export const verifyTranslation = async (
    wordOrLine: string,
    userInput: string,
    contextLine: string,
    languageHint?: string
): Promise<{ isCorrect: boolean; feedback: string; correctTranslation: string }> => {
    const language = languageHint ?? detectLanguage(contextLine);
    const apiKey = ENV.GEMINI_API_KEY;

    if (!apiKey || apiKey.length < 10) {
        const isReasonable = userInput.trim().length > 1;
        return {
            isCorrect: isReasonable,
            feedback: isReasonable ? "Looks good! (AI offline)" : "Try typing something!",
            correctTranslation: "AI Verification requires API Key",
        };
    }

    try {
        const prompt = buildVerificationPrompt(wordOrLine, userInput, contextLine, language);
        const parsed = await callGeminiGeneric(prompt);

        return {
            isCorrect: !!parsed.isCorrect,
            feedback: parsed.feedback || (parsed.isCorrect ? "Spot on!" : "Not quite!"),
            correctTranslation: parsed.correctTranslation || "",
        };
    } catch (e) {
        console.error("AI Verify Error:", e);
        return {
            isCorrect: userInput.trim().length > 3,
            feedback: "Checked! (AI Busy)",
            correctTranslation: "N/A",
        };
    }
};
