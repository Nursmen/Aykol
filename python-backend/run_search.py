import subprocess
import sys

# Run search.py and provide input
question = "На сколько лет выбирают президента"

process = subprocess.Popen(
    [sys.executable, "search.py"],
    stdin=subprocess.PIPE,
    stdout=subprocess.PIPE,
    stderr=subprocess.PIPE,
    text=True,
    encoding='utf-8'
)

stdout, stderr = process.communicate(input=question)

print(stdout)
if stderr:
    print("Errors:", stderr)
