import { isWithinBusinessHours } from './hours.ts';

const CLASSIFICATION_RUBRIC = `
Classify customer messages as either SIMPLE or COMPLEX:

SIMPLE messages include:
- Shipping ETA questions ("When will my order arrive?")
- Tracking number requests ("Where's my tracking?")
- Thanks or appreciation ("Thank you!")
- Availability questions ("Is this in stock?")
- Price confirmation ("How much is this?")
- Basic returns policy questions
- Order number acknowledgments
- General "how are you" type messages

COMPLEX messages include:
- Complaints or upset tone
- Refund requests beyond normal policy
- Damaged or wrong items received
- Multi-part questions requiring detailed answers
- Ambiguous or unclear requests
- Custom bundle requests
- Policy edge cases
- Angry or emotional language
- Requests requiring manual judgment
`;

const REPLY_TEMPLATES = [
  "Hey there! Thanks for reaching out 😊 We usually dispatch within 1–2 working days.",
  "Hi! I can help with that. Your tracking link will show once the courier scans it—shout if you need anything else.",
  "Thanks! Yes, that item's available. Anything else I can check for you?",
  "Appreciate the message! Your order's in the queue and we'll update you soon.",
  "No worries—happy to help! If you've got a deadline, tell me and I'll see what we can do.",
  "Hi! Quick heads-up: typical delivery is 2–4 working days after dispatch.",
  "Thanks for checking in! I can confirm details if you share your order number.",
  "All good! I'm here if you have any other questions.",
];

interface ProcessResult {
  category: 'simple' | 'complex' | 'other';
  canAutoReply: boolean;
  reply: string;
  reason?: string;
}

export async function processMessage(messageText: string): Promise<ProcessResult> {
  try {
    const apiKey = Deno.env.get('OPENAI_API_KEY');
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY not configured');
    }

    const model = Deno.env.get('AI_MODEL') || 'gpt-4o-mini';

    const prompt = `${CLASSIFICATION_RUBRIC}

Message to classify: "${messageText}"

Respond with JSON only in this format:
{
  "category": "SIMPLE" or "COMPLEX",
  "reason": "brief explanation",
  "reply": "a short, friendly reply if SIMPLE, empty string if COMPLEX"
}

For SIMPLE messages, generate a warm, brief, positive reply that offers help without making specific promises.`;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'system',
            content: 'You are a helpful assistant that classifies customer service messages and generates friendly replies.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.statusText}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error('No response from AI');
    }

    const parsed = JSON.parse(content);
    const category = (parsed.category || 'OTHER').toLowerCase() as 'simple' | 'complex' | 'other';
    let reply = parsed.reply || '';

    if (category === 'simple' && !reply) {
      reply = REPLY_TEMPLATES[Math.floor(Math.random() * REPLY_TEMPLATES.length)];
    }

    const withinHours = isWithinBusinessHours();
    const canAutoReply = category === 'simple' && withinHours;

    return {
      category,
      canAutoReply,
      reply: category === 'simple' ? reply : '',
      reason: parsed.reason,
    };
  } catch (error) {
    console.error('AI processing error:', error);

    return {
      category: 'other',
      canAutoReply: false,
      reply: '',
      reason: error.message,
    };
  }
}

export function getRandomTemplate(): string {
  return REPLY_TEMPLATES[Math.floor(Math.random() * REPLY_TEMPLATES.length)];
}
