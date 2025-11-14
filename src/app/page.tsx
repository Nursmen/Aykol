'use client';

import { useState, useRef, useEffect } from 'react';
import dynamic from 'next/dynamic';

type Message = {
  role: 'user' | 'assistant';
  content: string;
};

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [buttonTransform, setButtonTransform] = useState('');
  const [uploadButtonHover, setUploadButtonHover] = useState(false);
  const [loadingMessageIndex, setLoadingMessageIndex] = useState(0);
  const [uploadedDocumentText, setUploadedDocumentText] = useState<string>('');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const extractTextFromPDF = async (file: File): Promise<string> => {
    // Load PDF.js from CDN to avoid Next.js bundling issues
    if (typeof window !== 'undefined' && !(window as any).pdfjsLib) {
      // Dynamically load PDF.js library from CDN
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
      });
    }

    const pdfjsLib = (window as any).pdfjsLib;

    // Set worker source
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item: any) => item.str)
        .join(' ');
      fullText += pageText + '\n';
    }

    return fullText;
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      alert('Пожалуйста, загрузите PDF файл');
      return;
    }

    setIsLoading(true);
    setMessages((prev) => [...prev, {
      role: 'user',
      content: `📎 Загружен файл: ${file.name}`
    }]);
    setMessages((prev) => [...prev, { role: 'assistant', content: '' }]);

    try {
      const pdfText = await extractTextFromPDF(file);
      console.log('Extracted PDF text:', pdfText.substring(0, 200));

      // Store the document text for future questions
      setUploadedDocumentText(pdfText);
      setUploadedFileName(file.name);

      // Send PDF text to LLM for analysis
      const analysisMessage = { role: 'user', content: `Проанализируй следующий документ и кратко опиши его содержание:\n\n${pdfText.substring(0, 4000)}` };

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [analysisMessage]
        }),
      });

      if (!response.ok) throw new Error('Failed to get response');

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let assistantMessage = '';

      while (true) {
        const { done, value } = await reader!.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6).trim();
            if (data === '[DONE]' || data === '') continue;

            try {
              const parsed = JSON.parse(data);
              if (parsed.content) {
                assistantMessage += parsed.content;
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
    } catch (error) {
      console.error('PDF upload error:', error);
      setMessages((prev) => [
        ...prev.slice(0, -1),
        { role: 'assistant', content: 'Ошибка при обработке PDF файла.' },
      ]);
    } finally {
      setIsLoading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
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
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf"
          onChange={handleFileUpload}
          style={{ display: 'none' }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isLoading}
          onMouseEnter={() => setUploadButtonHover(true)}
          onMouseLeave={() => setUploadButtonHover(false)}
          style={{
            width: '56px',
            height: '56px',
            background: isLoading ? '#1a1a1a' : uploadButtonHover ? 'linear-gradient(135deg, #1e40af 0%, #3b82f6 100%)' : '#252525',
            color: isLoading ? '#444' : uploadButtonHover ? '#ffffff' : '#888',
            border: `2px solid ${isLoading ? '#333' : uploadButtonHover ? '#3b82f6' : '#404040'}`,
            borderRadius: '12px',
            fontSize: '24px',
            cursor: isLoading ? 'not-allowed' : 'pointer',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            transform: uploadButtonHover && !isLoading ? 'scale(1.15) rotate(5deg)' : 'scale(1) rotate(0deg)',
            boxShadow: uploadButtonHover && !isLoading ? '0 8px 20px rgba(59, 130, 246, 0.4)' : '0 2px 4px rgba(0, 0, 0, 0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          📎
        </button>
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
