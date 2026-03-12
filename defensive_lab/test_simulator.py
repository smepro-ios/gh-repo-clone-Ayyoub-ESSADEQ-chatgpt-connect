"""
Test Simulator — Cybersecurity Training Lab

This script simulates common scraping patterns against the lab's target app
so students can observe how each defense mechanism responds.

It demonstrates (for EDUCATIONAL DEFENSE purposes only):
  1. Normal browser-like requests (should pass)
  2. Bot User-Agent requests (should be flagged)
  3. Rapid-fire rate-limit triggering (should be blocked)
  4. Sequential page crawling (should be flagged)
  5. Honeypot trap trigger (should be blocked)
  6. Hidden form field trigger (should be blocked)

Usage:
    1. Start the target app:  python target_app.py
    2. Run this simulator:    python test_simulator.py
    3. Watch the dashboard:   http://localhost:5000/dashboard

IMPORTANT: This is for testing YOUR OWN lab only. Never use against real sites.
"""

import time
import json
import sys

try:
    import requests
except ImportError:
    print("ERROR: 'requests' library is required.")
    print("Install it with: pip install requests")
    sys.exit(1)


BASE_URL = "http://localhost:5000"

# Colors for terminal output
GREEN = "\033[92m"
RED = "\033[91m"
YELLOW = "\033[93m"
CYAN = "\033[96m"
BOLD = "\033[1m"
RESET = "\033[0m"


def header(title):
    print(f"\n{BOLD}{CYAN}{'='*60}")
    print(f"  TEST: {title}")
    print(f"{'='*60}{RESET}\n")


def result(test_name, response, expected_blocked=False):
    status = response.status_code
    if expected_blocked and status in (403, 429):
        print(f"  {GREEN}PASS{RESET} | {test_name}")
        print(f"       Status: {status} (correctly blocked)")
    elif not expected_blocked and status == 200:
        print(f"  {GREEN}PASS{RESET} | {test_name}")
        print(f"       Status: {status} (allowed through)")
    else:
        print(f"  {YELLOW}INFO{RESET} | {test_name}")
        print(f"       Status: {status} (expected {'block' if expected_blocked else 'pass'})")
    return status


def check_server():
    """Verify the target app is running."""
    try:
        r = requests.get(BASE_URL, timeout=3, headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            "Accept-Language": "en-US,en;q=0.9",
            "Accept-Encoding": "gzip, deflate",
        })
        return r.status_code == 200
    except requests.ConnectionError:
        return False


def test_normal_browser():
    """Test 1: Normal browser request — should PASS."""
    header("Normal Browser Request")
    print("  Simulating a real browser with proper headers...\n")

    r = requests.get(f"{BASE_URL}/directory/page/1", headers={
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
        "Accept-Encoding": "gzip, deflate, br",
        "Referer": "https://www.google.com/",
    })
    result("Browser-like request to /directory/page/1", r, expected_blocked=False)


def test_bot_user_agent():
    """Test 2: Bot User-Agent — should be FLAGGED."""
    header("Bot User-Agent Detection")
    print("  Sending requests with known bot User-Agents...\n")

    bot_agents = [
        ("python-requests/2.31.0", "Python Requests"),
        ("Scrapy/2.11", "Scrapy Spider"),
        ("curl/8.4.0", "cURL"),
    ]

    for ua, name in bot_agents:
        r = requests.get(f"{BASE_URL}/directory/page/1", headers={
            "User-Agent": ua,
        })
        result(f"{name} (User-Agent: {ua})", r, expected_blocked=False)
        time.sleep(0.5)

    print(f"\n  {CYAN}NOTE:{RESET} Bot UAs are flagged in logs but not always blocked.")
    print(f"  Check the dashboard to see the detection events.")


def test_missing_headers():
    """Test 3: Missing browser headers — should be FLAGGED."""
    header("Missing Browser Headers")
    print("  Sending request without Accept-Language or Accept-Encoding...\n")

    r = requests.get(f"{BASE_URL}/directory/page/2", headers={
        "User-Agent": "Mozilla/5.0 (compatible)",
        # Deliberately omitting Accept-Language and Accept-Encoding
    })
    result("Request with missing browser headers", r, expected_blocked=False)


def test_rate_limit():
    """Test 4: Rate limit — should be BLOCKED after threshold."""
    header("Rate Limit Detection (30 req/min)")
    print("  Sending 35 rapid requests to trigger rate limiting...\n")

    blocked_at = None
    for i in range(1, 36):
        try:
            r = requests.get(f"{BASE_URL}/directory/page/1", headers={
                "User-Agent": "Mozilla/5.0 (Test-Rate-Limit)",
                "Accept-Language": "en-US",
                "Accept-Encoding": "gzip",
            })
            if r.status_code == 429:
                blocked_at = i
                print(f"  {GREEN}PASS{RESET} | Blocked at request #{i} (status 429)")
                break
            elif i % 10 == 0:
                print(f"  {YELLOW}...{RESET}  | Request #{i} — status {r.status_code}")
        except requests.ConnectionError:
            print(f"  {RED}ERROR{RESET} | Connection refused at request #{i}")
            break

    if not blocked_at:
        print(f"  {YELLOW}INFO{RESET} | Completed 35 requests without block")
        print(f"       Rate limit may need adjustment or requests were too slow")


def test_sequential_access():
    """Test 5: Sequential page crawling — should be FLAGGED."""
    header("Sequential Page Access Detection")
    print("  Crawling pages 1 through 8 sequentially...\n")

    for page in range(1, 9):
        r = requests.get(f"{BASE_URL}/directory/page/{page}", headers={
            "User-Agent": "Mozilla/5.0 (Sequential-Test)",
            "Accept-Language": "en-US",
            "Accept-Encoding": "gzip",
        })
        status = "flagged" if page >= 5 else "ok"
        print(f"  {'YELLOW' if page >= 5 else '  '}  Page {page} — status {r.status_code}")
        time.sleep(0.3)

    print(f"\n  {CYAN}NOTE:{RESET} Sequential access is detected after 5+ consecutive pages.")
    print(f"  Check the dashboard for sequential_access events.")


def test_honeypot_link():
    """Test 6: Honeypot hidden link — should be BLOCKED."""
    header("Honeypot Trap (Hidden Link)")
    print("  Following the hidden honeypot link that only bots would find...\n")

    r = requests.get(f"{BASE_URL}/honeypot-trap", headers={
        "User-Agent": "Mozilla/5.0 (Honeypot-Test)",
        "Accept-Language": "en-US",
        "Accept-Encoding": "gzip",
    })
    result("GET /honeypot-trap (hidden link)", r, expected_blocked=True)


def test_honeypot_form():
    """Test 7: Honeypot form field — should be BLOCKED."""
    header("Honeypot Trap (Hidden Form Field)")
    print("  Submitting a form with the hidden honeypot field filled in...\n")

    r = requests.post(f"{BASE_URL}/search", data={
        "query": "technology",
        "website_url": "http://spam-site.example.com",  # Honeypot field!
    }, headers={
        "User-Agent": "Mozilla/5.0 (Form-Test)",
        "Accept-Language": "en-US",
        "Accept-Encoding": "gzip",
    })
    result("POST /search with honeypot field filled", r, expected_blocked=True)


def show_detection_summary():
    """Fetch and display the detection dashboard data."""
    header("Detection Summary")
    try:
        r = requests.get(f"{BASE_URL}/api/detection-stats", headers={
            "User-Agent": "Mozilla/5.0 (Dashboard)",
            "Accept-Language": "en-US",
            "Accept-Encoding": "gzip",
        })
        data = r.json()

        print(f"  Total Events:  {BOLD}{data['total_events']}{RESET}")
        print(f"  Blocked:       {RED}{data['blocked']}{RESET}")
        print(f"  Flagged:       {YELLOW}{data['flagged']}{RESET}")
        print(f"  Honeypot IPs:  {data['honeypot_ips']}")
        print()
        print(f"  {BOLD}Detection Breakdown:{RESET}")
        for dtype, count in data.get("detection_breakdown", {}).items():
            print(f"    {dtype:25s} {count}")
        print()
        print(f"  {CYAN}View full dashboard: http://localhost:5000/dashboard{RESET}")

    except Exception as e:
        print(f"  {RED}Could not fetch stats: {e}{RESET}")


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def main():
    print(f"\n{BOLD}{CYAN}")
    print("=" * 60)
    print("  SCRAPE DEFENSE LAB — Test Simulator")
    print("  Testing defensive mechanisms against common attack patterns")
    print("=" * 60)
    print(f"{RESET}")

    # Check if server is running
    print("Checking if target app is running...")
    if not check_server():
        print(f"\n{RED}ERROR: Target app is not running!{RESET}")
        print(f"Start it first with: python target_app.py")
        sys.exit(1)
    print(f"{GREEN}Target app is running at {BASE_URL}{RESET}\n")

    # Run all tests
    tests = [
        test_normal_browser,
        test_bot_user_agent,
        test_missing_headers,
        test_rate_limit,
        test_sequential_access,
        test_honeypot_link,
        test_honeypot_form,
    ]

    for test_fn in tests:
        test_fn()
        time.sleep(1)  # Brief pause between tests

    # Show summary
    show_detection_summary()

    print(f"\n{BOLD}{GREEN}")
    print("=" * 60)
    print("  All tests complete!")
    print("  Review the dashboard at: http://localhost:5000/dashboard")
    print("=" * 60)
    print(f"{RESET}")


if __name__ == "__main__":
    main()
