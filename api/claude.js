const express = require('express');
const Anthropic = require('@anthropic-ai/sdk');
const router = express.Router();

router.post('/claude-preview', async (req, res) => {
  const { document, folder, description } = req.body;

  if (!document || !description) {
    return res.status(400).json({ error: 'document and description are required.' });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'your_api_key_here') {
    return res.status(503).json({
      error: 'ANTHROPIC_API_KEY is not configured. Ask your Admin to add it in Settings.'
    });
  }

  const client = new Anthropic({ apiKey });

  const prompt = `You are a technical documentation assistant helping a team review internal document changes.

A team member has submitted a documentation change request with the following details:

Document: ${document}
Folder: ${folder || 'Unknown'}
Change description: "${description}"

Respond ONLY with a valid JSON object — no markdown fences, no explanation — containing exactly these four fields:

"originalSection": A short representative excerpt (3-6 lines) of what the relevant section of "${document}" likely looks like *before* the change, written in professional internal documentation style. Use diff-style syntax: lines that will be removed start with "-". This helps reviewers see what is changing.

"suggestedUpdate": The same section *after* applying the requested change, in the same professional style. Use diff-style syntax: new or changed lines start with "+", unchanged context lines have no prefix. Make the change concrete and specific based on the description.

"summary": A 1-2 sentence plain-English explanation of what this change does and why it matters to the team.

"risks": A concise bullet list (2-4 items, each starting with "- ") of specific risks or review considerations relevant to this particular change. Be specific, not generic.

Important: the originalSection and suggestedUpdate should be cohesive — the same document region, before and after.`;

  try {
    const message = await client.messages.create({
      model: 'claude-sonnet-4-5',
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }]
    });

    const raw = message.content[0].text.trim();

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      const stripped = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
      parsed = JSON.parse(stripped);
    }

    res.json(parsed);
  } catch (err) {
    if (err instanceof SyntaxError) {
      return res.status(500).json({ error: 'Claude returned unparseable output. Please try again.' });
    }
    if (err.status === 401) {
      return res.status(401).json({ error: 'Invalid API key. Update it in Admin Settings.' });
    }
    if (err.status === 429) {
      return res.status(429).json({ error: 'Claude API rate limit reached. Please wait a moment and try again.' });
    }
    console.error('Claude API error:', err.message);
    res.status(500).json({ error: 'Claude API request failed. Check your API key and try again.' });
  }
});

router.post('/claude-revise', async (req, res) => {
  const { document, folder, currentSuggestion, instruction } = req.body;

  if (!currentSuggestion || !instruction) {
    return res.status(400).json({ error: 'currentSuggestion and instruction are required.' });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'your_api_key_here') {
    return res.status(503).json({ error: 'ANTHROPIC_API_KEY is not configured.' });
  }

  const client = new Anthropic({ apiKey });

  const prompt = `You are a technical documentation assistant helping a team review internal document changes.

A requester has already received the following Claude-generated suggested document update for "${document}" (folder: ${folder || 'Unknown'}):

--- CURRENT SUGGESTION ---
${currentSuggestion}
--- END ---

The requester wants you to revise it with this instruction:
"${instruction}"

Apply the instruction to improve the suggestion. Keep the same professional internal documentation tone.

Respond ONLY with a valid JSON object — no markdown fences, no explanation — with exactly these two fields:

"suggestedUpdate": The revised document text, using diff-style syntax (lines starting with "+" are additions, lines starting with "-" are removals, unchanged lines have no prefix).

"revisedSummary": A single sentence describing what changed in this revision.`;

  try {
    const message = await client.messages.create({
      model: 'claude-sonnet-4-5',
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }]
    });

    const raw = message.content[0].text.trim();
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      const stripped = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
      parsed = JSON.parse(stripped);
    }
    res.json(parsed);
  } catch (err) {
    if (err instanceof SyntaxError) {
      return res.status(500).json({ error: 'Claude returned unparseable output. Please try again.' });
    }
    if (err.status === 401) return res.status(401).json({ error: 'Invalid API key.' });
    if (err.status === 429) return res.status(429).json({ error: 'Rate limit reached. Please wait and try again.' });
    console.error('Claude revise error:', err.message);
    res.status(500).json({ error: 'Revision request failed. Please try again.' });
  }
});

module.exports = router;
