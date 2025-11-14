# Minimal Chat - Legal RAG System

A minimal chat interface for your legal RAG system. Clean, simple, and ready to extend.

## Features

- Clean chat UI with message history
- Streaming responses from Claude API
- TypeScript support
- Ready for RAG integration

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Set Up API Key

Copy the example environment file:

```bash
cp .env.local.example .env.local
```

Then edit `.env.local` and add your Claude API key:

```
ANTHROPIC_API_KEY=your_actual_api_key_here
```

**Get your API key from:** https://console.anthropic.com/

### 3. Run the App

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
minimal-chat/
├── src/
│   └── app/
│       ├── page.tsx           # Main chat UI
│       └── api/
│           └── chat/
│               └── route.ts   # Chat API endpoint
├── .env.local                 # Your API keys (create this)
├── package.json
├── tsconfig.json
└── next.config.js
```

## Adding Your RAG System

To integrate your legal document RAG system:

### 1. Add Vector Database

Install your preferred vector DB:

```bash
npm install chromadb
# or
npm install @pinecone-database/pinecone
```

### 2. Modify the Chat API

Edit `src/app/api/chat/route.ts`:

```typescript
// 1. Add RAG retrieval before Claude call
const relevantDocs = await retrieveDocuments(userQuestion);

// 2. Add context to the prompt
const contextPrompt = `
Based on these legal documents:
${relevantDocs}

Answer the question: ${userQuestion}
`;

// 3. Pass to Claude with context
```

### 3. Add Document Upload

Create a new page for uploading legal documents and processing them into your vector database.

## Switching to OpenAI

To use OpenAI instead of Claude:

1. Install OpenAI SDK (already in package.json)
2. Edit `src/app/api/chat/route.ts`:

```typescript
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const stream = await openai.chat.completions.create({
  model: 'gpt-4',
  messages: messages,
  stream: true,
});
```

3. Update `.env.local` with `OPENAI_API_KEY`

## Next Steps

1. **Add Authentication** - Protect your chat with user authentication
2. **Add Database** - Store conversation history
3. **Implement RAG** - Connect your legal documents
4. **Add Citations** - Show which documents answers came from
5. **Improve UI** - Add markdown rendering, code highlighting, etc.

## Tech Stack

- **Framework:** Next.js 15 (App Router)
- **Language:** TypeScript
- **AI:** Claude 3.5 Sonnet (via Anthropic API)
- **Styling:** Inline styles (easy to replace with Tailwind/CSS)

## License

MIT


## Backend !!!

python app.py

Also use your own API keys