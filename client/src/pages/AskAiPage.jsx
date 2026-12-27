import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Send,
  Camera,
  Mic,
  MessageCircle,
  Loader2,
} from 'lucide-react';
import Pill from '../components/ui/Pill';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import { useAppData } from '../context/AppDataContext';
import { getSpeechLang } from '../i18n/translations';

export default function AskAiPage() {
  const navigate = useNavigate();
  const { ask, showToast, lang, tr } = useAppData();

  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      isWelcome: true,
      text: '',
      highlight: null,
    },
  ]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const bottomRef = useRef(null);

  const quickPrompts = tr('askAi.quickPrompts');

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const sendQuestion = async (rawText) => {
    const text = String(rawText || '').trim();
    if (!text || isSending) return;

    const userMsg = { id: `u-${Date.now()}`, role: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsSending(true);

    try {
      const reply = await ask(text);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: reply.text,
          highlight: reply.highlight,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: tr('askAi.errorReply'),
          highlight: null,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleVoice = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast(tr('askAi.voiceNotSupported'), 'error');
      return;
    }
    const recognition = new SpeechRec();
    recognition.lang = getSpeechLang(lang);
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) sendQuestion(transcript);
    };
    recognition.onerror = () => {
      showToast(tr('askAi.voiceError'), 'error');
    };
    recognition.start();
  };

  return (
    <div className="space-y-6">
      <div>
        <Pill>{tr('askAi.pill')}</Pill>
        <h1 className="mt-3 text-3xl font-black tracking-[-0.02em] text-ink sm:text-4xl">
          {tr('askAi.title')}
        </h1>
        <p className="mt-1 text-sm text-muted sm:text-base">
          {tr('askAi.subtitle')}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-[28px] border-[5px] border-ink bg-surface">
            <div className="flex items-center justify-between bg-brand-yellow px-5 py-3.5 text-brand-black">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-brand-black bg-brand-yellow">
                  <MessageCircle className="h-4 w-4" strokeWidth={2.3} />
                </span>
                <div>
                  <p className="text-base font-black leading-none">UdyamOS</p>
                  <p className="mt-0.5 text-[11px] font-bold opacity-80">{tr('askAi.assistantSub')}</p>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate('/')}
              >
                <Camera className="h-3.5 w-3.5" strokeWidth={2.2} />
                {tr('askAi.scanBill')}
              </Button>
            </div>

            <div className="flex h-[430px] flex-col gap-3 overflow-y-auto bg-surface p-4 sm:p-5">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-2 ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'rounded-tr-sm bg-brand-yellow font-bold text-brand-black'
                        : 'rounded-tl-sm border border-border bg-card text-ink'
                    }`}
                  >
                    {msg.isWelcome ? tr('askAi.welcome') : msg.text}
                  </div>
                  {msg.highlight && (
                    <div className="max-w-[80%] rounded-xl bg-brand-yellow-soft px-3.5 py-2 text-xs font-bold text-ink">
                      {msg.highlight}
                    </div>
                  )}
                </div>
              ))}

              {isSending && (
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-border bg-card px-4 py-3 text-sm text-muted w-fit">
                  <Loader2 className="h-4 w-4 animate-spin text-ink" />
                  {tr('askAi.checking')}
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuestion(input);
              }}
              className="flex items-center gap-2 border-t border-border bg-card p-3"
            >
              <button
                type="button"
                onClick={handleVoice}
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-ink hover:bg-brand-yellow hover:text-brand-black"
                aria-label={tr('askAi.speakQuestion')}
                title={tr('askAi.speakQuestion')}
              >
                <Mic className="h-4 w-4" strokeWidth={2.2} />
              </button>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={tr('askAi.inputPlaceholder')}
                className="min-h-[44px] flex-1 rounded-xl border border-border bg-surface px-4 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
              />

              <button
                type="submit"
                disabled={!input.trim() || isSending}
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-brand-yellow text-brand-black transition-colors hover:bg-[#F2BC0A] disabled:cursor-not-allowed disabled:opacity-45"
                aria-label={tr('askAi.sendAria')}
              >
                <Send className="h-4 w-4" strokeWidth={2.2} />
              </button>
            </form>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <Card className="p-5">
            <h2 className="text-lg font-black text-ink">{tr('askAi.quickTitle')}</h2>
            <p className="mt-1 text-xs text-muted">
              {tr('askAi.quickSub')}
            </p>
            <div className="mt-4 flex flex-col gap-2">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendQuestion(prompt)}
                  className="min-h-[46px] w-full cursor-pointer rounded-xl border border-border bg-surface px-4 py-2.5 text-left text-sm font-bold text-ink transition-colors hover:border-ink hover:bg-brand-yellow-soft"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </Card>

          <Card variant="yellow" className="p-5">
            <p className="text-xl font-black leading-snug text-ink">
              {tr('askAi.quote')}
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
