const CHAT_PREFIX = '__WMH_CHAT__:';

/**
 * Detect off-website contact details (phone numbers, emails, WhatsApp/Telegram links)
 * so Student <-> PG Owner communication stays strictly on WheresMyHostel.com.
 */
export function containsOffPlatformContact(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return false;
  const compactDigits = text.replace(/[\s\-().+]/g, '');
  if (/(?:91)?[6-9]\d{9}/.test(compactDigits)) return true;
  if (/\d{10,}/.test(compactDigits)) return true;
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text)) return true;
  if (/(wa\.me|whatsapp\.com|t\.me|telegram\.me)/i.test(text)) return true;
  return false;
}

/**
 * Parse a query's ownerReply + opening message into structured outcome and chat messages.
 * Backward-compatible with legacy plain-text ownerReply values in D1.
 */
export function parseEnquiryThread(enq) {
  const rawReply = String(enq?.ownerReply || '');
  let outcome = '';
  const extraMessages = [];

  if (rawReply.startsWith(CHAT_PREFIX)) {
    try {
      const parsed = JSON.parse(rawReply.slice(CHAT_PREFIX.length));
      outcome = String(parsed?.outcome || '');
      if (Array.isArray(parsed?.messages)) {
        for (const m of parsed.messages) {
          if (!m || !String(m.text || '').trim()) continue;
          extraMessages.push({
            id: m.id || `msg-${extraMessages.length + 1}`,
            senderRole: ['student', 'owner', 'admin'].includes(m.senderRole)
              ? m.senderRole
              : 'admin',
            senderName: String(m.senderName || 'Team'),
            text: String(m.text),
            timestamp: String(m.timestamp || ''),
          });
        }
      }
    } catch {
      outcome = rawReply;
    }
  } else if (rawReply.trim()) {
    outcome = rawReply.trim();
  }

  const messages = [];
  if (String(enq?.message || '').trim()) {
    messages.push({
      id: 'opening-query',
      senderRole: 'student',
      senderName: enq.studentName || 'Student',
      text: String(enq.message).trim(),
      timestamp: enq.createdAt || '',
    });
  }
  messages.push(...extraMessages);

  return { outcome, messages, extraMessages };
}

/**
 * Serialize structured outcome and chat messages into enquiries.ownerReply.
 */
export function serializeEnquiryThread({ outcome = '', messages = [] }) {
  return `${CHAT_PREFIX}${JSON.stringify({
    outcome: String(outcome || '').trim(),
    messages: (messages || []).map((m) => ({
      id: m.id || `msg-${Date.now()}`,
      senderRole: m.senderRole || 'student',
      senderName: m.senderName || 'User',
      text: String(m.text || '').trim(),
      timestamp: m.timestamp || new Date().toISOString(),
    })),
  })}`;
}

/**
 * Append a new message to an enquiry thread without overwriting prior messages or outcome.
 */
export function appendChatMessage(enq, { senderRole, senderName, text }) {
  const { outcome, extraMessages } = parseEnquiryThread(enq);
  const nextExtra = [
    ...extraMessages,
    {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderRole: senderRole || 'student',
      senderName: senderName || 'User',
      text: String(text || '').trim(),
      timestamp: new Date().toISOString(),
    },
  ];
  return serializeEnquiryThread({ outcome, messages: nextExtra });
}

/**
 * Update the Admin/Owner resolution note while keeping all website chat messages intact.
 */
export function updateThreadOutcome(enq, nextOutcome) {
  const { extraMessages } = parseEnquiryThread(enq);
  return serializeEnquiryThread({
    outcome: String(nextOutcome || '').trim(),
    messages: extraMessages,
  });
}
