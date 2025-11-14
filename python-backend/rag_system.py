import os
import json
from typing import List, Dict, Generator
import asyncio
from openai import AsyncAzureOpenAI
import mysql.connector
from mysql.connector import Error
from sentence_transformers import SentenceTransformer
import torch
import numpy as np
import config

# Check if CUDA is available
os.environ["TOKENIZERS_PARALLELISM"] = "false"
device = 'cuda' if torch.cuda.is_available() else 'cpu'
print(f"Using device: {device}")

# MySQL connection settings
db_config = {
    'host': 'localhost',
    'user': 'root',
    'password': '',
    'database': 'law_rag_db'
}

class RAGSystem:
    """
    RAG (Retrieval-Augmented Generation) System for legal documents using MySQL and Azure OpenAI.
    """

    def __init__(self):
        print("Initializing RAG system...")

        # Initialize Azure OpenAI client
        self.client = AsyncAzureOpenAI(
            azure_deployment=config.AZURE_DEPLOYMENT,
            api_version=config.AZURE_API_VERSION,
            azure_endpoint=config.AZURE_ENDPOINT,
            api_key=config.AZURE_OPENAI_API_KEY
        )
        print("✓ Azure OpenAI client initialized")

        # Load sentence transformer model - same as used to create the database
        print("Loading embedding model...")
        self.model = SentenceTransformer("google/embeddinggemma-300m", device=device)
        print("✓ Embedding model loaded")

        # Database connection - create once and reuse
        print("Connecting to database...")
        self.db_connection = self.create_connection()
        if self.db_connection:
            print("✓ Database connection cached successfully")

        # Warmup: preload model and database
        self._warmup()

    def create_connection(self):
        """Create MySQL database connection."""
        try:
            connection = mysql.connector.connect(**db_config)
            if connection.is_connected():
                print("Successfully connected to MySQL database")
                return connection
        except Error as e:
            print(f"Error connecting to MySQL: {e}")
            return None

    def _warmup(self):
        """Warmup: run a dummy query to preload everything."""
        print("Running warmup query...")
        try:
            # Create a simple embedding to warm up the model
            warmup_text = "тест"
            warmup_vector = self.model.encode(warmup_text)

            # Run a quick database query to warm up connection
            if self.db_connection and self.db_connection.is_connected():
                cursor = self.db_connection.cursor()
                cursor.execute("SELECT COUNT(*) FROM vectorized_laws")
                count = cursor.fetchone()[0]
                cursor.close()
                print(f"✓ Warmup complete! Database has {count} laws ready")
            else:
                print("⚠ Warmup skipped - database not connected")
        except Exception as e:
            print(f"⚠ Warmup warning: {str(e)}")

    def cosine_similarity(self, vec1, vec2):
        """Calculate cosine similarity between two vectors."""
        dot_product = np.dot(vec1, vec2)
        norm1 = np.linalg.norm(vec1)
        norm2 = np.linalg.norm(vec2)
        return dot_product / (norm1 * norm2)

    def search_similar_laws(self, connection, query_vector, top_k=5):
        """Search for most similar laws using cosine similarity."""
        cursor = connection.cursor(dictionary=True)
        cursor.execute("SELECT id, source_doc, title, text, vector FROM vectorized_laws")

        results = []
        for row in cursor.fetchall():
            stored_vector = np.array(json.loads(row['vector']))
            similarity = self.cosine_similarity(query_vector, stored_vector)
            results.append({
                'id': row['id'],
                'source_doc': row['source_doc'],
                'title': row['title'],
                'text': row['text'],
                'similarity': similarity
            })

        # Sort by similarity (descending) and return top_k
        results.sort(key=lambda x: x['similarity'], reverse=True)
        return results[:top_k]

    def query(self, user_message: str, conversation_history: List[Dict]) -> Generator[str, None, None]:
        """
        Query the RAG system with a user message.

        Args:
            user_message: The user's question
            conversation_history: Previous messages in the conversation

        Yields:
            Chunks of the response text
        """
        try:
            # Run async query in sync context
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            result = loop.run_until_complete(self._async_query(user_message, conversation_history))
            loop.close()

            # Yield the result in chunks
            for char in result:
                yield char

        except Exception as e:
            yield f"Error: {str(e)}"

    async def _async_query(self, user_message: str, conversation_history: List[Dict]) -> str:
        """Async query implementation."""
        # Step 1: Generate query embedding
        query_vector = self.model.encode(user_message)

        # Step 2: Search for similar documents - use cached connection
        if not self.db_connection or not self.db_connection.is_connected():
            print("Reconnecting to database...")
            self.db_connection = self.create_connection()
            if not self.db_connection:
                return "Error: Could not connect to database"

        try:
            top_results = self.search_similar_laws(self.db_connection, query_vector, top_k=3)

            # Step 3: Build context from top results
            context = "\n\n".join([
                f"Документ {i+1} (Similarity: {result['similarity']:.4f}):\n"
                f"Источник: {result['source_doc']}\n"
                f"Название: {result['title']}\n"
                f"Текст: {result['text']}"
                for i, result in enumerate(top_results)
            ])

            # Step 4: Create prompt for LLM
            prompt = f"""На основе следующих релевантных статей закона, ответь на вопрос пользователя.

Вопрос: {user_message}

Релевантные статьи:
{context}

Пожалуйста, дай подробный ответ, ссылаясь на конкретные статьи."""

            # Step 5: Get LLM response
            response = await self.client.chat.completions.create(
                model=config.AZURE_DEPLOYMENT,
                messages=[
                    {"role": "system", "content": "Ты юридический помощник, который помогает людям понимать законы."},
                    {"role": "user", "content": prompt}
                ],
                max_completion_tokens=2000
            )

            return response.choices[0].message.content

        except Exception as e:
            print(f"Query error: {str(e)}")
            return f"Error: {str(e)}"

    def add_document(self, file) -> Dict:
        """
        Process and add a document to the vector store.
        This would require implementing document parsing and vectorization.
        """
        return {
            "message": "Document upload not yet implemented. Use the existing vectorized_laws table.",
            "filename": file.filename
        }
