'use client';

import { useState, useRef, useEffect } from 'react';

type Message = {
  role: 'user' | 'assistant';
  content: string;
};

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [buttonTransform, setButtonTransform] = useState('');
  const [loadingMessageIndex, setLoadingMessageIndex] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const loadingMessages = [
    'Собираю информацию',
    'Анализирую документы',
    'Формулирую ответ',
    'Проверяю факты',
    'Готовлю развёрнутый ответ',
    'Уточняю детали',
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (!isLoading) {
      setLoadingMessageIndex(0);
      return;
    }

    const interval = setInterval(() => {
      setLoadingMessageIndex((prev) => (prev + 1) % loadingMessages.length);
    }, 2500);

    return () => clearInterval(interval);
  }, [isLoading, loadingMessages.length]);

  const handleButtonMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (isLoading || !input.trim()) return;

    const button = e.currentTarget;
    const rect = button.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const rotateY = ((x - centerX) / centerX) * 15;
    const rotateX = ((y - centerY) / centerY) * -15;

    setButtonTransform(`scale(1.1) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`);
  };

  const handleButtonMouseLeave = () => {
    setButtonTransform('');
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: Message = { role: 'user', content: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    // Add assistant message placeholder immediately to show loading animation
    setMessages((prev) => [...prev, { role: 'assistant', content: '' }]);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [...messages, userMessage] }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Backend error:', errorText);
        throw new Error('Failed to get response');
      }

      console.log('Response received, starting to stream...');
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let assistantMessage = '';

      while (true) {
        const { done, value } = await reader!.read();
        if (done) {
          console.log('Stream completed. Final message:', assistantMessage);
          break;
        }

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6).trim();
            if (data === '[DONE]') {
              console.log('Received [DONE] signal');
              continue;
            }
            if (data === '') continue;

            try {
              const parsed = JSON.parse(data);
              if (parsed.content) {
                assistantMessage += parsed.content;
                console.log('Chunk:', parsed.content);
                setMessages((prev) => {
                  const newMessages = [...prev];
                  newMessages[newMessages.length - 1] = {
                    role: 'assistant',
                    content: assistantMessage
                  };
                  return newMessages;
                });
              }
            } catch (e) {
              console.debug('Skipping invalid JSON chunk:', data);
            }
          }
        }
      }

      console.log('Setting final message:', assistantMessage);
      // Ensure final message is set even if no content was streamed
      if (assistantMessage) {
        setMessages((prev) => {
          const newMessages = [...prev];
          newMessages[newMessages.length - 1] = {
            role: 'assistant',
            content: assistantMessage
          };
          return newMessages;
        });
      } else {
        console.warn('No content received from stream');
      }
    } catch (error) {
      console.error('Error:', error);
      setMessages((prev) => [
        ...prev.slice(0, -1),
        { role: 'assistant', content: 'Извините, произошла ошибка при обработке вашего запроса.' },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <style jsx global>{`
        @keyframes borderPulse {
          0%, 100% {
            box-shadow: 0 0 10px #1e40af, 0 0 20px #1e40af, 0 0 30px #1e40af;
          }
          50% {
            box-shadow: 0 0 20px #3b82f6, 0 0 30px #3b82f6, 0 0 40px #3b82f6;
          }
        }

        @keyframes pulse {
          0%, 100% {
            opacity: 0.3;
            transform: scale(0.8);
          }
          50% {
            opacity: 1;
            transform: scale(1.2);
          }
        }

        /* Custom scrollbar for chat messages */
        * {
          scrollbar-width: thin;
          scrollbar-color: #404040 #1a1a1a;
        }

        ::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }

        ::-webkit-scrollbar-track {
          background: #1a1a1a;
          border-radius: 4px;
        }

        ::-webkit-scrollbar-thumb {
          background: #404040;
          border-radius: 4px;
          border: 2px solid #1a1a1a;
        }

        ::-webkit-scrollbar-thumb:hover {
          background: #505050;
        }

        ::-webkit-scrollbar-thumb:active {
          background: #606060;
        }
      `}</style>
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        maxWidth: '1400px',
        margin: '0 auto',
        fontFamily: "'Consolas', 'Monaco', 'Courier New', monospace",
        background: '#1a1a1a'
      }}>
      {/* Header */}
      <header style={{
        padding: '24px',
        borderBottom: '1px solid #333',
        background: '#0d0d0d'
      }}>
        <h1 style={{ margin: 0, fontSize: '28px', fontWeight: 'bold', color: '#e0e0e0' }}>Айкол</h1>
        <p style={{ margin: '8px 0 0', color: '#888', fontSize: '16px' }}>Задавайте вопросы о юридических документах</p>
      </header>

      {/* Messages */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        padding: '24px',
        background: '#1a1a1a'
      }}>
        {messages.length === 0 && (
          <div style={{ textAlign: 'center', padding: '80px 20px', color: '#666' }}>
            <h2 style={{ fontSize: '24px', marginBottom: '12px' }}>Начните диалог</h2>
            <p style={{ fontSize: '16px' }}>Введите ваш юридический вопрос ниже</p>
          </div>
        )}

        {messages.map((message, index) => (
          <div
            key={index}
            style={{
              marginBottom: '24px',
              display: 'flex',
              justifyContent: message.role === 'user' ? 'flex-end' : 'flex-start',
            }}
          >
            <div
              style={{
                maxWidth: '75%',
                padding: '16px 20px',
                borderRadius: '8px',
                background: message.role === 'user' ? '#2d2d2d' : '#252525',
                color: '#e0e0e0',
                border: message.role === 'user' ? '1px solid #404040' : '1px solid #333',
              }}
            >
              <div style={{
                fontSize: '14px',
                fontWeight: 'bold',
                marginBottom: '8px',
                color: message.role === 'user' ? '#aaa' : '#888',
                textTransform: 'uppercase',
                letterSpacing: '0.5px'
              }}>
                {message.role === 'user' ? 'Вы' : 'Айкол'}
              </div>
              <div style={{
                whiteSpace: 'pre-wrap',
                lineHeight: '1.7',
                fontSize: '15px'
              }}>
                {message.content ? (
                  message.content
                ) : message.role === 'assistant' && isLoading ? (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    color: '#888'
                  }}>
                    <div style={{
                      display: 'inline-flex',
                      gap: '4px'
                    }}>
                      <span style={{
                        animation: 'pulse 1.4s ease-in-out 0s infinite',
                        fontSize: '20px'
                      }}>●</span>
                      <span style={{
                        animation: 'pulse 1.4s ease-in-out 0.2s infinite',
                        fontSize: '20px'
                      }}>●</span>
                      <span style={{
                        animation: 'pulse 1.4s ease-in-out 0.4s infinite',
                        fontSize: '20px'
                      }}>●</span>
                    </div>
                    <span style={{ fontStyle: 'italic' }}>
                      {loadingMessages[loadingMessageIndex]}
                    </span>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={sendMessage}
        style={{
          padding: '20px',
          borderTop: '1px solid #333',
          background: '#0d0d0d',
          display: 'flex',
          gap: '12px',
        }}
      >
        {/* Uncomment if needed:
        <button
          type="button"
          style={{
            padding: '14px 20px',
            background: '#252525',
            color: '#aaa',
            border: '1px solid #404040',
            borderRadius: '8px',
            fontSize: '16px',
            cursor: 'pointer',
          }}
        >
          Options
        </button>
        */}
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Введите ваше сообщение..."
          disabled={isLoading}
          style={{
            flex: 1,
            padding: '14px 18px',
            border: '1px solid #404040',
            borderRadius: '8px',
            fontSize: '15px',
            outline: 'none',
            background: '#252525',
            color: '#e0e0e0',
            fontFamily: "'Consolas', 'Monaco', 'Courier New', monospace",
          }}
        />
        <button
          ref={buttonRef}
          type="submit"
          disabled={isLoading || !input.trim()}
          onMouseMove={handleButtonMouseMove}
          onMouseLeave={handleButtonMouseLeave}
          style={{
            padding: '14px 28px',
            background: isLoading || !input.trim() ? '#333' : '#1e40af',
            color: isLoading || !input.trim() ? '#666' : '#ffffff',
            border: '2px solid transparent',
            borderRadius: '8px',
            fontSize: '16px',
            fontWeight: 'bold',
            cursor: isLoading || !input.trim() ? 'not-allowed' : 'pointer',
            transform: buttonTransform || 'scale(1)',
            transition: 'all 0.15s ease-out',
            transformStyle: 'preserve-3d',
            perspective: '1000px',
            animation: !isLoading && input.trim() && buttonTransform ? 'borderPulse 2s infinite' : 'none',
          }}
        >
          {isLoading ? 'Отправка...' : 'Отправить'}
        </button>
      </form>
    </div>
    </>
  );
}
