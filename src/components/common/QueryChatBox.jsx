import React, { useState } from 'react';
import { MessageSquare, RotateCcw, Send, ShieldCheck } from 'lucide-react';
import { containsOffPlatformContact, parseEnquiryThread } from '../../utils/chatHelpers';

function formatMessageTime(ts) {
  const raw = String(ts || '').trim();
  if (!raw) return '';
  if (!raw.includes('T')) return raw;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw.slice(0, 16);
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function QueryChatBox({
  enquiry,
  viewerRole = 'student',
  onSendMessage,
  onRefreshChat,
  showToast,
  compact = false,
}) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!enquiry) return null;

  const { outcome, messages } = parseEnquiryThread(enquiry);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const text = draft.trim();
    if (!text) return;

    if (viewerRole !== 'admin' && containsOffPlatformContact(text)) {
      const msg =
        'Keep all queries on WheresMyHostel.com only — sharing phone numbers, emails, or WhatsApp links in chat is blocked.';
      setErrorMsg(msg);
      showToast?.(msg, 'error');
      return;
    }

    if (!onSendMessage) return;
    setSending(true);
    try {
      await onSendMessage(enquiry.id, text);
      setDraft('');
    } catch (err) {
      const msg = err?.message || 'Could not send message.';
      setErrorMsg(msg);
      showToast?.(msg, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleRefresh = async () => {
    if (!onRefreshChat) return;
    setRefreshing(true);
    try {
      await onRefreshChat();
    } catch {
      // Non-blocking refresh
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
          <MessageSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>Website Query Chat</span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
            <ShieldCheck className="w-3 h-3" />
            <span>Team Supervised</span>
          </span>
        </div>

        {onRefreshChat && (
          <button
            type="button"
            disabled={refreshing}
            onClick={handleRefresh}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700 transition"
          >
            <RotateCcw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Syncing...' : 'Refresh Chat'}</span>
          </button>
        )}
      </div>

      {outcome && (
        <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
          <strong>What Student Got / Team Resolution:</strong> {outcome}
        </div>
      )}

      <div
        className={`space-y-2 overflow-y-auto pr-1 ${compact ? 'max-h-48' : 'max-h-64'}`}
      >
        {messages.length === 0 ? (
          <p className="text-[11px] text-slate-500 text-center py-3">
            No chat messages yet. Send a message below inside WheresMyHostel.com.
          </p>
        ) : (
          messages.map((m) => {
            const isSelf = m.senderRole === viewerRole;
            const roleBadge =
              m.senderRole === 'admin'
                ? 'WheresMyHostel Team'
                : m.senderRole === 'owner'
                ? 'PG / Hostel'
                : 'Student';
            return (
              <div
                key={m.id}
                className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-3 py-2 text-xs border ${
                    m.senderRole === 'admin'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : isSelf
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-800 border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[10px] font-bold opacity-85 mb-0.5">
                    <span>
                      {roleBadge}: {m.senderName}
                    </span>
                    {m.timestamp && (
                      <span className="font-normal opacity-75">
                        • {formatMessageTime(m.timestamp)}
                      </span>
                    )}
                  </div>
                  <div className="leading-relaxed whitespace-pre-wrap break-words">{m.text}</div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {onSendMessage && (
        <form onSubmit={handleSubmit} className="space-y-1.5 pt-1">
          <div className="flex gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder={
                viewerRole === 'admin'
                  ? 'Write a team message visible to student & PG...'
                  : 'Chat safely on WheresMyHostel.com (no phone numbers/emails)...'
              }
              className="flex-1 px-3 py-2 rounded-xl bg-white border border-slate-200 focus:border-emerald-500 text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{sending ? 'Sending...' : 'Send'}</span>
            </button>
          </div>
          {errorMsg && <p className="text-[11px] font-semibold text-rose-600">{errorMsg}</p>}
          <p className="text-[10px] text-slate-500">
            All queries go through our team &amp; chat stays on WheresMyHostel.com only (records
            cannot be deleted by student or PG owner).
          </p>
        </form>
      )}
    </div>
  );
}
