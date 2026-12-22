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

const QUICK_PROMPTS = [
  'Which products are low?',
  'How were sales this week?',
  'Any bills needing a check?',
  'What is my budget left?',
];

export default function AskAiPage() {
  const navigate = useNavigate();
  const { ask, showToast } = useAppData();

  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hello! Ask me about your sales, low stock, or bills.',
      highlight: null,
    },
  ]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const bottomRef = useRef(null);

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
          text: 'Something went wrong. Please try again.',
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
      showToast('Voice input is not supported in this browser.', 'error');
      return;
    }
    const recognition = new SpeechRec();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) sendQuestion(transcript);
    };
    recognition.onerror = () => {
      showToast('Could not hear that. Please try again.', 'error');
    };
    recognition.start();
  };

  return (
    <div className="space-y-6">
      <div>
        <Pill>Ask AI</Pill>
        <h1 className="mt-3 text-3xl font-black tracking-[-0.02em] text-[#111111] sm:text-4xl">
          Ask anything about your shop
        </h1>
        <p className="mt-1 text-sm text-[#666666] sm:text-base">
          Simple answers from your own sales, stock, and invoice records.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-[28px] border-[5px] border-[#111111] bg-white">
            <div className="flex items-center justify-between bg-[#FFC914] px-5 py-3.5 text-[#111111]">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#111111] bg-[#FFC914]">
                  <MessageCircle className="h-4 w-4" strokeWidth={2.3} />
                </span>
                <div>
                  <p className="text-base font-black leading-none">UdyamOS</p>
                  <p className="mt-0.5 text-[11px] font-bold opacity-80">Shop assistant</p>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate('/')}
              >
                <Camera className="h-3.5 w-3.5" strokeWidth={2.2} />
                Scan bill
              </Button>
            </div>

            <div className="flex h-[430px] flex-col gap-3 overflow-y-auto bg-white p-4 sm:p-5">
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
                        ? 'rounded-tr-sm bg-[#FFC914] font-bold text-[#111111]'
                        : 'rounded-tl-sm border border-[#E4E4DF] bg-[#F5F6F1] text-[#111111]'
                    }`}
                  >
                    {msg.text}
                  </div>
                  {msg.highlight && (
                    <div className="max-w-[80%] rounded-xl bg-[#FFF4C2] px-3.5 py-2 text-xs font-bold text-[#111111]">
                      {msg.highlight}
                    </div>
                  )}
                </div>
              ))}

              {isSending && (
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-[#E4E4DF] bg-[#F5F6F1] px-4 py-3 text-sm text-[#666666] w-fit">
                  <Loader2 className="h-4 w-4 animate-spin text-[#111111]" />
                  Checking your records...
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuestion(input);
              }}
              className="flex items-center gap-2 border-t border-[#E4E4DF] bg-[#F5F6F1] p-3"
            >
              <button
                type="button"
                onClick={handleVoice}
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#E4E4DF] bg-white text-[#111111] hover:bg-[#FFC914]"
                aria-label="Speak question"
                title="Speak question"
              >
                <Mic className="h-4 w-4" strokeWidth={2.2} />
              </button>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about sales, low stock, or bills..."
                className="min-h-[44px] flex-1 rounded-xl border border-[#E4E4DF] bg-white px-4 text-sm text-[#111111] placeholder:text-[#8A8A85] focus:border-[#111111] focus:outline-none"
              />

              <button
                type="submit"
                disabled={!input.trim() || isSending}
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#FFC914] text-[#111111] transition-colors hover:bg-[#F2BC0A] disabled:cursor-not-allowed disabled:opacity-45"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" strokeWidth={2.2} />
              </button>
            </form>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <Card className="p-5">
            <h2 className="text-lg font-black text-[#111111]">Quick questions</h2>
            <p className="mt-1 text-xs text-[#666666]">
              Tap any question to get an instant answer from your live data.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendQuestion(prompt)}
                  className="min-h-[46px] w-full cursor-pointer rounded-xl border border-[#E4E4DF] bg-white px-4 py-2.5 text-left text-sm font-bold text-[#111111] transition-colors hover:border-[#111111] hover:bg-[#FFF4C2]"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </Card>

          <Card variant="yellow" className="p-5">
            <p className="text-xl font-black leading-snug text-[#111111]">
              &ldquo;Don&apos;t make business owners learn software. Make software understand business owners.&rdquo;
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
