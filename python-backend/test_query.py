import json
from sentence_transformers import SentenceTransformer
import os
import sys
import mysql.connector
from mysql.connector import Error
import torch
import numpy as np
import asyncio
from openai import AsyncAzureOpenAI
import config

# Fix encoding for Windows console
if sys.platform == 'win32':
    sys.stdout.reconfigure(encoding='utf-8')

os.environ["TOKENIZERS_PARALLELISM"] = "false"

# Check if CUDA is available
device = 'cuda' if torch.cuda.is_available() else 'cpu'
print(f"Using device: {device}")

# MySQL connection settings
db_config = {
    'host': 'localhost',
    'user': 'root',
    'password': '',
    'database': 'law_rag_db'
}

def create_connection():
    try:
        connection = mysql.connector.connect(**db_config)
        if connection.is_connected():
            print("✓ Successfully connected to MySQL database")
            return connection
    except Error as e:
        print(f"✗ Error connecting to MySQL: {e}")
        return None

def cosine_similarity(vec1, vec2):
    """Calculate cosine similarity between two vectors"""
    dot_product = np.dot(vec1, vec2)
    norm1 = np.linalg.norm(vec1)
    norm2 = np.linalg.norm(vec2)
    return dot_product / (norm1 * norm2)

def search_similar_laws(connection, query_vector, top_k=5):
    """Search for most similar laws using cosine similarity"""
    cursor = connection.cursor(dictionary=True)
    cursor.execute("SELECT id, source_doc, title, text, vector FROM vectorized_laws")

    results = []
    for row in cursor.fetchall():
        stored_vector = np.array(json.loads(row['vector']))
        similarity = cosine_similarity(query_vector, stored_vector)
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

async def get_llm_response(user_query, top_results):
    """Send top results to LLM for analysis"""
    # Prepare context from top 3 results
    context = "\n\n".join([
        f"Документ {i+1} (Similarity: {result['similarity']:.4f}):\n"
        f"Источник: {result['source_doc']}\n"
        f"Название: {result['title']}\n"
        f"Текст: {result['text']}"
        for i, result in enumerate(top_results[:3])
    ])

    prompt = f"""На основе следующих релевантных статей закона, ответь на вопрос пользователя.

Вопрос: {user_query}

Релевантные статьи:
{context}

Пожалуйста, дай подробный ответ, ссылаясь на конкретные статьи."""

    try:
        client = AsyncAzureOpenAI(
            azure_deployment=config.AZURE_DEPLOYMENT,
            api_version=config.AZURE_API_VERSION,
            azure_endpoint=config.AZURE_ENDPOINT,
            api_key=config.AZURE_OPENAI_API_KEY
        )

        response = await client.chat.completions.create(
            model=config.AZURE_DEPLOYMENT,
            messages=[
                {"role": "system", "content": "Ты юридический помощник, который помогает людям понимать законы."},
                {"role": "user", "content": prompt}
            ],
            temperature=0.7,
            max_tokens=2000
        )
        return response.choices[0].message.content
    except Exception as e:
        print(f"✗ Error calling LLM: {e}")
        return None

async def main():
    user_input = "На сколько лет выбирают президента"
    print(f"\n{'='*80}")
    print(f"Вопрос: {user_input}")
    print(f"{'='*80}\n")

    # Load model
    print("Loading sentence transformer model...")
    model = SentenceTransformer("sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2", device=device)
    print("✓ Model loaded\n")

    # Generate embedding
    print("Generating query embedding...")
    vector = model.encode(user_input)
    print("✓ Embedding generated\n")

    # Connect to database
    print("Connecting to database...")
    connection = create_connection()

    if connection:
        try:
            print("\nSearching for similar laws...")
            results = search_similar_laws(connection, vector, top_k=5)

            print(f"\n{'='*80}")
            print(f"Top {len(results)} most similar laws:")
            print(f"{'='*80}\n")

            for i, result in enumerate(results, 1):
                print(f"{i}. Similarity: {result['similarity']:.4f}")
                print(f"   Source: {result['source_doc']}")
                print(f"   Title: {result['title']}")
                print(f"   Text: {result['text'][:200]}...")
                print()

            # Get LLM response
            print(f"\n{'='*80}")
            print("Getting response from Azure OpenAI...")
            print(f"{'='*80}\n")

            llm_response = await get_llm_response(user_input, results)
            if llm_response:
                print("✓ LLM Response:")
                print(llm_response)

        finally:
            connection.close()
            print("\n✓ Database connection closed")
    else:
        print("\n✗ Failed to connect to database")
        print("\nPlease check:")
        print("1. MySQL service is running")
        print("2. Database 'law_rag_db' exists")
        print("3. Connection settings are correct")

if __name__ == "__main__":
    asyncio.run(main())
