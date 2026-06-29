import urllib.request
import urllib.parse
import json
import sys

# Set standard streams to UTF-8 to prevent Unicode encoding crashes in Windows CMD
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')

# Predefined fallback rules (if offline)
FALLBACK_RULES = {
    "hello": "Hi! (Offline Mode)",
    "hi": "Hi! (Offline Mode)",
    "how are you": "I'm doing great! (Offline Mode)",
    "bye": "Goodbye! (Offline Mode)"
}

SYSTEM_PROMPT = (
    "You are a highly intelligent, witty, and engaging AI assistant. "
    "When answering the user's questions, you must provide serious, highly accurate, and helpful factual content (the conversation must remain serious and correct). "
    "However, you must deliver these serious answers in a witty, humorous, and entertaining tone, using clever analogies, dry humor, and relevant emojis to make the reading experience fun, interesting, and delightful."
)

def get_chatbot_response(user_input, custom_rules=None):
    """
    Fetches response from Pollinations AI. If offline, falls back to rule-based matching.
    """
    cleaned_input = user_input.strip()
    
    # Construct dynamic system prompt if custom rules are defined
    system_prompt = SYSTEM_PROMPT
    if custom_rules:
        system_prompt += "\n\nCRITICAL DIRECTIVE: You MUST adhere to these exact response rules if the user's input matches their conditions:"
        for rule in custom_rules:
            keywords = rule.get('keywords', [])
            response = rule.get('response', '')
            keywords_str = " or ".join([f"'{k}'" for k in keywords])
            system_prompt += f"\n- If the user's message contains keywords like {keywords_str}, you must respond with or explicitly incorporate this response: \"{response}\""

    # 1. Try online AI service
    try:
        import ssl
        ssl_context = ssl._create_unverified_context()
        
        # URL encode prompt and system prompt
        encoded_prompt = urllib.parse.quote(cleaned_input)
        encoded_system = urllib.parse.quote(system_prompt)
        url = f"https://text.pollinations.ai/{encoded_prompt}?system={encoded_system}"
        
        # Build Request with standard browser User-Agent
        req = urllib.request.Request(
            url, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
        )
        
        # Fetch response (timeout extended to 20s to prevent rate limit cuts)
        with urllib.request.urlopen(req, timeout=20, context=ssl_context) as response:
            reply = response.read().decode('utf-8')
            return reply
            
    except Exception as e:
        print(f"\n[AI API Connection Failed: {e}]", file=sys.stderr)
        
        # 2. Offline Fallback Logic (Rule-based)
        normalized = cleaned_input.lower()
        
        # Check custom rules first
        if custom_rules:
            for rule in custom_rules:
                keywords = rule.get('keywords', [])
                response = rule.get('response', '')
                if any(kw.lower() in normalized for kw in keywords):
                    return response
                    
        # Check default fallback rules
        for key, value in FALLBACK_RULES.items():
            if key in normalized:
                return value
        return "I'm currently having trouble connecting to my AI brain (Network Error). Please check your connection or try again in a few seconds!"

def main():
    """
    Main execution loop.
    Repeatedly prompts the user for input and displays the AI response.
    """
    import argparse
    import os

    # Parse CLI arguments for custom rules
    parser = argparse.ArgumentParser(description="Basic Chatbot CLI")
    parser.add_argument('--rules', type=str, help='Path to custom rules JSON file')
    args, unknown = parser.parse_known_args()
    
    custom_rules = None
    if args.rules and os.path.exists(args.rules):
        try:
            with open(args.rules, 'r', encoding='utf-8') as f:
                custom_rules = json.load(f)
        except Exception as e:
            print(f"Error loading custom rules: {e}", file=sys.stderr)

    print("=========================================")
    print("          Basic Chatbot CLI - AI         ")
    print("=========================================")
    print("Type your message and press Enter.")
    print("To quit the chatbot, type 'bye'.\n")
    
    while True:
        try:
            # Capture user input
            user_message = input("You: ")
            
            # Exit loop check
            if user_message.strip().lower() == "bye":
                print("Chatbot: Goodbye!")
                print("Conversation ended. Have a nice day!")
                break
                
            # Get the chatbot response (AI with offline fallback)
            print("Chatbot: Thinking...", end="\r")
            sys.stdout.flush()
            response = get_chatbot_response(user_message, custom_rules=custom_rules)
            
            # Print response
            print(f"Chatbot: {response}")
            print("-" * 40)
            
        except (KeyboardInterrupt, EOFError):
            print("\nGoodbye!")
            break

if __name__ == "__main__":
    main()
