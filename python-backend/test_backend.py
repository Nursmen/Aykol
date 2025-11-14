import requests
import json

# Test the chat endpoint
url = "http://localhost:5000/chat"
data = {
    "messages": [
        {"role": "user", "content": "Что такое гражданское право?"}
    ]
}

print("Sending request to backend...")
response = requests.post(url, json=data, stream=True)

print(f"Status code: {response.status_code}")
print("Response stream:")

for line in response.iter_lines():
    if line:
        decoded_line = line.decode('utf-8')
        print(decoded_line)
