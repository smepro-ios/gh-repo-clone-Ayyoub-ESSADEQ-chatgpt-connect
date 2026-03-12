"""
Scrape Detection Engine — Cybersecurity Training Lab

This module provides middleware and utilities for detecting, logging,
and blocking web scraping attempts. Designed for classroom use.

Detection signals:
  1. Request rate (requests per minute per IP)
  2. Missing/suspicious User-Agent headers
  3. Sequential page access patterns
  4. Honeypot trap triggers (hidden links only bots follow)
  5. Missing typical browser headers (Accept-Language, Referer)
  6. Abnormal request timing (too fast, too regular)
"""

import json
import time
import os
from collections import defaultdict
from datetime import datetime, timezone
from functools import wraps
from flask import request, abort, jsonify


# ---------------------------------------------------------------------------
# In-memory request tracking (per-IP)
# ---------------------------------------------------------------------------
class RequestTracker:
    """Tracks per-IP request metadata for anomaly detection."""

    def __init__(self):
        self.requests = defaultdict(list)       # ip -> [timestamp, ...]
        self.page_sequences = defaultdict(list)  # ip -> [path, ...]
        self.honeypot_hits = set()               # IPs that hit honeypots
        self.flagged_ips = {}                    # ip -> {reason, timestamp}

    def record(self, ip, path):
        now = time.time()
        self.requests[ip].append(now)
        self.page_sequences[ip].append(path)

        # Keep only last 5 minutes of data per IP
        cutoff = now - 300
        self.requests[ip] = [t for t in self.requests[ip] if t > cutoff]

    def get_rpm(self, ip):
        """Requests per minute for an IP."""
        now = time.time()
        one_min_ago = now - 60
        recent = [t for t in self.requests.get(ip, []) if t > one_min_ago]
        return len(recent)

    def is_sequential(self, ip, threshold=5):
        """Check if the IP is accessing pages in a sequential pattern."""
        pages = self.page_sequences.get(ip, [])
        if len(pages) < threshold:
            return False

        # Check for sequential page number access: /page/1, /page/2, ...
        recent = pages[-threshold:]
        numbers = []
        for p in recent:
            parts = p.rstrip("/").split("/")
            try:
                numbers.append(int(parts[-1]))
            except (ValueError, IndexError):
                return False

        if len(numbers) >= threshold:
            diffs = [numbers[i + 1] - numbers[i] for i in range(len(numbers) - 1)]
            if all(d == 1 for d in diffs):
                return True
        return False

    def record_honeypot(self, ip):
        self.honeypot_hits.add(ip)

    def flag(self, ip, reason):
        self.flagged_ips[ip] = {
            "reason": reason,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }


tracker = RequestTracker()

# ---------------------------------------------------------------------------
# Log file
# ---------------------------------------------------------------------------
LOG_FILE = os.path.join(os.path.dirname(__file__), "scrape_log.json")


def _append_log(entry):
    """Append a detection event to the JSON log file."""
    logs = []
    if os.path.exists(LOG_FILE):
        try:
            with open(LOG_FILE, "r") as f:
                logs = json.load(f)
        except (json.JSONDecodeError, IOError):
            logs = []

    logs.append(entry)

    # Keep last 500 entries
    logs = logs[-500:]

    with open(LOG_FILE, "w") as f:
        json.dump(logs, f, indent=2)


def log_detection(ip, detection_type, details, blocked=False):
    """Log a scraping detection event."""
    entry = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "ip": ip,
        "detection_type": detection_type,
        "details": details,
        "action": "BLOCKED" if blocked else "FLAGGED",
    }
    _append_log(entry)
    print(f"[DETECTION] {entry['action']} | {ip} | {detection_type} | {details}")


# ---------------------------------------------------------------------------
# Detection checks
# ---------------------------------------------------------------------------
KNOWN_BOT_AGENTS = [
    "python-requests",
    "scrapy",
    "httpclient",
    "urllib",
    "curl",
    "wget",
    "httpx",
    "aiohttp",
    "go-http-client",
    "java/",
    "python-httpx",
]

SUSPICIOUS_MISSING_HEADERS = ["Accept-Language", "Accept-Encoding"]


def check_user_agent(headers):
    """Check for missing or bot-like User-Agent."""
    ua = headers.get("User-Agent", "")
    if not ua:
        return True, "Missing User-Agent header"

    ua_lower = ua.lower()
    for bot_sig in KNOWN_BOT_AGENTS:
        if bot_sig in ua_lower:
            return True, f"Bot User-Agent detected: {bot_sig}"

    return False, None


def check_missing_headers(headers):
    """Browsers send Accept-Language, Accept-Encoding, etc. Bots often don't."""
    missing = []
    for h in SUSPICIOUS_MISSING_HEADERS:
        if h not in headers:
            missing.append(h)

    if len(missing) >= 2:
        return True, f"Missing browser headers: {', '.join(missing)}"
    return False, None


def check_rate(ip, max_rpm=30):
    """Check if request rate exceeds threshold."""
    rpm = tracker.get_rpm(ip)
    if rpm > max_rpm:
        return True, f"Rate {rpm} req/min exceeds limit of {max_rpm}"
    return False, None


def check_sequential(ip):
    """Check for sequential page access pattern."""
    if tracker.is_sequential(ip):
        return True, "Sequential page access pattern detected"
    return False, None


def check_honeypot(ip):
    """Check if IP has triggered a honeypot."""
    if ip in tracker.honeypot_hits:
        return True, "Honeypot trap triggered"
    return False, None


# ---------------------------------------------------------------------------
# Flask middleware decorator
# ---------------------------------------------------------------------------
def scrape_shield(max_rpm=30, block_on_honeypot=True):
    """
    Flask decorator that runs all detection checks on each request.

    Usage:
        @app.before_request
        @scrape_shield(max_rpm=30)
        def protect():
            pass
    """
    def decorator(f):
        @wraps(f)
        def wrapper(*args, **kwargs):
            ip = request.remote_addr
            path = request.path

            # Record the request
            tracker.record(ip, path)

            # Skip static assets
            if path.startswith("/static"):
                return f(*args, **kwargs)

            # Run detection checks
            checks = [
                ("user_agent", check_user_agent(request.headers)),
                ("missing_headers", check_missing_headers(request.headers)),
                ("rate_limit", check_rate(ip, max_rpm)),
                ("sequential_access", check_sequential(ip)),
                ("honeypot", check_honeypot(ip)),
            ]

            alerts = []
            should_block = False

            for check_name, (is_suspicious, detail) in checks:
                if is_suspicious:
                    alerts.append((check_name, detail))

                    # Honeypot = instant block
                    if check_name == "honeypot" and block_on_honeypot:
                        should_block = True

                    # High rate = block
                    if check_name == "rate_limit":
                        should_block = True

            # Log all alerts
            for check_name, detail in alerts:
                log_detection(ip, check_name, detail, blocked=should_block)
                tracker.flag(ip, detail)

            if should_block:
                abort(429, description="Too Many Requests — Suspicious activity detected.")

            return f(*args, **kwargs)
        return wrapper
    return decorator


# ---------------------------------------------------------------------------
# Dashboard data helper
# ---------------------------------------------------------------------------
def get_dashboard_data():
    """Return current detection stats for the monitoring dashboard."""
    logs = []
    if os.path.exists(LOG_FILE):
        try:
            with open(LOG_FILE, "r") as f:
                logs = json.load(f)
        except (json.JSONDecodeError, IOError):
            logs = []

    blocked_count = sum(1 for e in logs if e.get("action") == "BLOCKED")
    flagged_count = sum(1 for e in logs if e.get("action") == "FLAGGED")

    # Detection type breakdown
    type_counts = defaultdict(int)
    for entry in logs:
        type_counts[entry.get("detection_type", "unknown")] += 1

    return {
        "total_events": len(logs),
        "blocked": blocked_count,
        "flagged": flagged_count,
        "honeypot_ips": list(tracker.honeypot_hits),
        "flagged_ips": dict(tracker.flagged_ips),
        "detection_breakdown": dict(type_counts),
        "recent_events": logs[-20:],
    }
