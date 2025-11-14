"""
Script to authenticate with Hugging Face to access gated models like google/embeddinggemma-300m

Steps:
1. Get your Hugging Face token from: https://huggingface.co/settings/tokens
2. Run this script and paste your token when prompted
"""

from huggingface_hub import login
import sys

# Fix encoding for Windows console
if sys.platform == 'win32':
    sys.stdout.reconfigure(encoding='utf-8')

print("=" * 80)
print("Hugging Face Authentication")
print("=" * 80)
print("\nTo use the google/embeddinggemma-300m model, you need to:")
print("1. Go to: https://huggingface.co/google/embeddinggemma-300m")
print("2. Click 'Agree and access repository' (if you haven't already)")
print("3. Go to: https://huggingface.co/settings/tokens")
print("4. Create a new token (or use existing one)")
print("5. Copy the token and paste it below")
print("\n" + "=" * 80)

# Login to Hugging Face
try:
    # You can either:
    # Option 1: Paste token when prompted (interactive)
    login()

    # Option 2: Or directly provide token (uncomment and add your token)
    # login(token="your_token_here")

    print("\n✓ Successfully authenticated with Hugging Face!")
    print("✓ Your token has been saved. You can now use gated models.")

    # Test if we can now access the model
    print("\nTesting access to google/embeddinggemma-300m...")
    from sentence_transformers import SentenceTransformer
    import os
    os.environ["TOKENIZERS_PARALLELISM"] = "false"

    model = SentenceTransformer("google/embeddinggemma-300m")
    print("✓ Model loaded successfully!")
    print("\nYou're all set! Your search.py should now work.")

except Exception as e:
    print(f"\n✗ Authentication failed: {e}")
    print("\nPlease make sure you:")
    print("1. Have requested access to google/embeddinggemma-300m on Hugging Face")
    print("2. Have a valid Hugging Face token")
    print("3. The token has read permissions")

print("\n" + "=" * 80)
