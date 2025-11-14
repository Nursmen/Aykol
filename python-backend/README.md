# Python RAG Backend

This is the Python backend for the RAG (Retrieval-Augmented Generation) system.

## Setup

1. Create a virtual environment:
```bash
python -m venv venv
```

2. Activate the virtual environment:
```bash
# Windows
venv\Scripts\activate

# Linux/Mac
source venv/bin/activate
```

3. Install dependencies:
```bash
pip install -r requirements.txt
```

4. Create a `.env` file:
```bash
cp .env.example .env
```

5. Add your OpenAI API key to the `.env` file

## Run

```bash
python app.py
```

The server will start on `http://localhost:5000`

## API Endpoints

- `GET /health` - Health check
- `POST /chat` - Send a message and get streaming response
- `POST /upload` - Upload a document to the vector store

## TODO: Implement Full RAG System

1. **Vector Database**: Replace the simple list with ChromaDB or Pinecone
2. **Document Processing**: Add PDF parsing, text chunking
3. **Embeddings**: Generate embeddings using OpenAI or open-source models
4. **Semantic Search**: Implement proper similarity search
5. **Document Management**: Add document deletion, listing, metadata
