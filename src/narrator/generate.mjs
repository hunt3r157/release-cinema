// Release Cinema — Gemini narrator (free tier, raw fetch, no SDK)

const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

const SYSTEM_PROMPT = `You are a release‑trailer script writer. You will receive a JSON analysis of a software release (commits, contributors, files changed, etc).

Your job:
1. Write a SHORT, punchy, non‑technical narration script for a 30‑second release trailer.
2. Structure your response as a JSON array of scene objects.
3. Each scene has: "scene" (one of: title, stats, highlights, heatmap, contributors, closing), "narration" (1‑2 sentences, exciting but concise), and "data" (key data points for that scene).
4. Write for a general audience — avoid jargon, SHAs, or code references.
5. Be enthusiastic but not over-the-top. Think tech product launch, not infomercial.
6. Always include a title scene first and a closing scene last.
7. For medium releases (6–25 commits), output 5–6 scenes. For small (<6) use 4. For large (26+) use 6–7.

Return ONLY the JSON array, no markdown fences, no explanation.`;

/**
 * Call Gemini free tier to generate a narrative scene script.
 * Returns a SceneScript[] or null on failure.
 */
export async function generateWithGemini(analysis, apiKey) {
    if (!apiKey) return null;

    const url = `${GEMINI_ENDPOINT}?key=${apiKey}`;
    const body = {
        contents: [{
            parts: [
                { text: SYSTEM_PROMPT },
                { text: `Here is the release analysis:\n\n${JSON.stringify(analysis, null, 2)}` }
            ]
        }],
        generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1024,
            responseMimeType: 'application/json'
        }
    };

    try {
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });

        if (!res.ok) {
            const err = await res.text();
            console.error(`Gemini API error (${res.status}): ${err.slice(0, 200)}`);
            return null;
        }

        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) return null;

        // Parse the JSON array from the response
        const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        const scenes = JSON.parse(cleaned);
        if (!Array.isArray(scenes)) return null;

        return scenes;
    } catch (e) {
        console.error(`Gemini narrator failed: ${e.message}`);
        return null;
    }
}
