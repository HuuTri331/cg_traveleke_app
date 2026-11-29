'use client';

import {
  Bot,
  LoaderCircle,
  Sparkles,
  Send,
  User,
  X,
} from 'lucide-react';
import {
  FormEvent,
  KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import { usePathname } from 'next/navigation';

import { sendChatMessage } from '@/services/api/chat.api';
import type { ChatHotelResult } from '@/types/chat';

import ChatHotelCard from './ChatHotelCard';

interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  results?: ChatHotelResult[];
}

const INITIAL_MESSAGE: ChatMessage = {
  id: 1,
  role: 'assistant',
  content:
    'Xin chào quý khách. Tôi là Trợ lý Concierge của Traveleke — quý khách đang tìm kiếm khách sạn tại điểm đến nào hay cần gợi ý hạng phòng theo ngân sách?',
};

const QUICK_PROMPTS = [
  'Khách sạn 5 sao tại Đà Nẵng',
  'Phòng cho 2 người dưới 2 triệu',
  'Resort nghỉ dưỡng gần biển',
];

const CUSTOMER_PUBLIC_PREFIXES = [
  '/home',
  '/hotels_home',
  '/room_home',
  '/hotel-search',
  '/booking-history',
];

export default function ChatBox() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [isLoading, setIsLoading] = useState(false);

  const messageIdRef = useRef(2);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading, isOpen]);

  // Chỉ hiển thị Trợ lý Concierge của khách hàng trên các trang mặt tiền du khách (không tràn sang 23 trang Admin PMS hoặc trang đăng nhập)
  const isCustomerStorefront =
    pathname === '/' ||
    CUSTOMER_PUBLIC_PREFIXES.some(
      (prefix) => pathname === prefix || pathname?.startsWith(`${prefix}/`),
    );

  if (!isCustomerStorefront) {
    return null;
  }

  const createMessageId = () => {
    const id = messageIdRef.current;
    messageIdRef.current += 1;
    return id;
  };

  const handleSubmit = async (customPrompt?: string) => {
    const message = (customPrompt ?? input).trim();
    if (!message || isLoading) return;

    setMessages((current) => [
      ...current,
      { id: createMessageId(), role: 'user', content: message },
    ]);

    if (!customPrompt) {
      setInput('');
    }
    setIsLoading(true);

    try {
      const response = await sendChatMessage(message);
      setMessages((current) => [
        ...current,
        {
          id: createMessageId(),
          role: 'assistant',
          content: response.reply,
          results: response.results,
        },
      ]);
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Không thể kết nối với trợ lý Concierge. Vui lòng thử lại.';

      setMessages((current) => [
        ...current,
        { id: createMessageId(), role: 'assistant', content: errorMessage },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleSubmit();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void handleSubmit();
    }
  };

  return (
    <>
      {isOpen && (
        <section
          aria-label="Hộp thoại Trợ lý Concierge"
          className="lux-scale-in fixed bottom-22 right-4 z-50 flex h-[min(620px,calc(100dvh-112px))] w-[calc(100vw-32px)] max-w-[400px] flex-col overflow-hidden rounded-2xl border border-[#1E4752]/18 bg-white shadow-[0_24px_56px_-12px_rgba(30,71,82,0.28)] sm:right-6"
        >
          <header className="flex items-center justify-between bg-[#1E4752] px-5 py-3.5 text-white border-b border-[#E8A700]/30">
            <div className="flex items-center gap-3">
              <div className="flex h-9.5 w-9.5 items-center justify-center rounded-xl bg-[#E8A700] text-[#1E4752]">
                <Bot className="h-5 w-5" />
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-white">Traveleke Concierge</h2>
                  <span className="h-2 w-2 rounded-full bg-[#E8A700]" />
                </div>
                <p className="text-xs text-white/80">Tư vấn khách sạn & phòng nghỉ 24/7</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Đóng hộp thoại tư vấn"
              className="lux-press rounded-lg p-1.5 text-white/80 transition hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </header>

          <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto bg-[#1E4752]/[0.025] p-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={message.role === 'user' ? 'flex justify-end' : 'flex justify-start'}
              >
                <div
                  className={
                    message.role === 'user'
                      ? 'flex max-w-[85%] flex-row-reverse items-start gap-2.5'
                      : 'flex w-full items-start gap-2.5'
                  }
                >
                  <div
                    className={
                      message.role === 'user'
                        ? 'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E8A700]/20 text-[#1E4752] border border-[#E8A700]/45'
                        : 'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1E4752] text-[#E8A700]'
                    }
                  >
                    {message.role === 'user' ? (
                      <User className="h-4 w-4" />
                    ) : (
                      <Bot className="h-4 w-4" />
                    )}
                  </div>

                  <div
                    className={
                      message.role === 'user'
                        ? 'max-w-full rounded-2xl rounded-tr-xs bg-[#1E4752] px-4 py-2.5 text-sm text-white'
                        : 'min-w-0 flex-1'
                    }
                  >
                    {message.role === 'assistant' ? (
                      <>
                        <div className="inline-block rounded-2xl rounded-tl-xs border border-[#1E4752]/12 bg-white px-4 py-3 text-sm leading-relaxed text-[#1E4752]">
                          {message.content}
                        </div>

                        {message.results && message.results.length > 0 && (
                          <div className="mt-3 space-y-3">
                            {message.results.map((hotel) => (
                              <ChatHotelCard
                                key={`${hotel.hotelId}-${hotel.roomId}`}
                                hotel={hotel}
                              />
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="whitespace-pre-wrap">{message.content}</p>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {messages.length === 1 && !isLoading && (
              <div className="pt-1 space-y-2">
                <p className="text-xs font-semibold text-[#1E4752]/75 px-1">Gợi ý tìm kiếm nhanh:</p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void handleSubmit(prompt)}
                      className="lux-press rounded-xl border border-[#1E4752]/18 bg-white px-3 py-1.5 text-xs font-semibold text-[#1E4752] hover:border-[#E8A700] hover:bg-[#E8A700]/12 transition cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isLoading && (
              <div className="flex items-start gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1E4752] text-[#E8A700]">
                  <Bot className="h-4 w-4" />
                </div>

                <div className="flex items-center gap-2 rounded-2xl rounded-tl-xs border border-[#1E4752]/12 bg-white px-4 py-3 text-xs font-semibold text-[#1E4752]">
                  <LoaderCircle className="h-4 w-4 animate-spin text-[#1E4752]" />
                  <span>Đang tra cứu khách sạn phù hợp...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleFormSubmit} className="border-t border-[#1E4752]/10 bg-white p-3.5">
            <div className="flex items-end gap-2 rounded-xl border border-[#1E4752]/20 bg-[#1E4752]/[0.02] px-3.5 py-2 focus-within:border-[#1E4752] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#E8A700]/25 transition">
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isLoading}
                rows={1}
                maxLength={1000}
                placeholder="Nhập điểm đến, số người hoặc mức giá..."
                className="max-h-24 min-h-6 flex-1 resize-none bg-transparent text-sm font-medium text-[#1E4752] outline-none placeholder:text-[#1E4752]/55 disabled:cursor-not-allowed"
              />

              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                aria-label="Gửi tin nhắn"
                className="lux-press flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E8A700] text-[#1E4752] transition hover:bg-[#d69a00] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                {isLoading ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </div>

            <p className="mt-1.5 text-center text-xs text-[#1E4752]/70">
              Dữ liệu tồn phòng và mức giá trực tiếp từ hệ thống Traveleke
            </p>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        aria-label={isOpen ? 'Đóng trợ lý tư vấn' : 'Mở trợ lý tư vấn Concierge'}
        className="lux-press group fixed bottom-5 right-4 z-50 flex items-center gap-2.5 rounded-full bg-[#1E4752] px-4 py-2.5 text-white border border-[#E8A700]/45 shadow-[0_14px_34px_-6px_rgba(30,71,82,0.32)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#E8A700] sm:right-6 cursor-pointer"
      >
        {isOpen ? (
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/12 text-white">
            <X className="h-4.5 w-4.5" />
          </span>
        ) : (
          <>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E8A700] text-[#1E4752] transition-transform duration-200 group-hover:scale-105">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="pr-1 text-xs font-bold text-white whitespace-nowrap">
              Concierge AI
            </span>
          </>
        )}
      </button>
    </>
  );
}
