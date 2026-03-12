"""
Target App — Fake Business Directory with Scrape Defenses

This Flask app serves a synthetic business directory for cybersecurity
training. It demonstrates multiple defensive layers:

  1. Rate limiting (via detection engine)
  2. Honeypot traps (hidden links and form fields)
  3. Bot User-Agent detection
  4. Sequential access pattern detection
  5. Real-time detection dashboard

ALL DATA IS FAKE. No real personal information is used.

Usage:
    python target_app.py
    # Visit http://localhost:5000/directory/page/1
    # Monitor at http://localhost:5000/dashboard
"""

import random
from flask import Flask, render_template, jsonify, request, abort
from detection_engine import scrape_shield, tracker, log_detection, get_dashboard_data

app = Flask(__name__)

# ---------------------------------------------------------------------------
# Synthetic (FAKE) business data generator
# ---------------------------------------------------------------------------
FAKE_INDUSTRIES = [
    "Technology", "Healthcare", "Finance", "Manufacturing",
    "Retail", "Education", "Construction", "Consulting",
    "Food & Beverage", "Transportation", "Energy", "Real Estate",
]

FAKE_FIRST_NAMES = [
    "Alex", "Jordan", "Taylor", "Morgan", "Casey", "Riley",
    "Quinn", "Avery", "Blake", "Drew", "Sage", "Finley",
]

FAKE_LAST_NAMES = [
    "Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia",
    "Miller", "Davis", "Rodriguez", "Martinez", "Anderson", "Thomas",
]

FAKE_COMPANY_PREFIXES = [
    "Apex", "Summit", "Vanguard", "Nexus", "Pinnacle", "Horizon",
    "Atlas", "Catalyst", "Vertex", "Forge", "Nova", "Zenith",
]

FAKE_COMPANY_SUFFIXES = [
    "Solutions", "Group", "Industries", "Corp", "Partners", "Labs",
    "Systems", "Dynamics", "Ventures", "Technologies", "Services", "Co",
]

FAKE_CITIES = [
    ("Springfield", "IL"), ("Riverside", "CA"), ("Fairview", "TX"),
    ("Clinton", "OH"), ("Georgetown", "VA"), ("Franklin", "TN"),
    ("Greenville", "SC"), ("Bristol", "CT"), ("Salem", "OR"),
    ("Madison", "WI"), ("Arlington", "MA"), ("Chester", "PA"),
]


def generate_fake_business(seed):
    """Generate a single fake business entry from a seed number."""
    rng = random.Random(seed)

    prefix = rng.choice(FAKE_COMPANY_PREFIXES)
    suffix = rng.choice(FAKE_COMPANY_SUFFIXES)
    first = rng.choice(FAKE_FIRST_NAMES)
    last = rng.choice(FAKE_LAST_NAMES)
    city, state = rng.choice(FAKE_CITIES)
    industry = rng.choice(FAKE_INDUSTRIES)

    return {
        "name": f"{prefix} {suffix}",
        "industry": industry,
        "contact": f"{first} {last}",
        "email": f"{first.lower()}.{last.lower()}@{prefix.lower()}{suffix.lower()}.example.com",
        "phone": f"({rng.randint(200,999)}) {rng.randint(200,999)}-{rng.randint(1000,9999)}",
        "city": city,
        "state": state,
    }


# Pre-generate 100 fake businesses
FAKE_BUSINESSES = [generate_fake_business(i) for i in range(100)]
ITEMS_PER_PAGE = 10
TOTAL_PAGES = len(FAKE_BUSINESSES) // ITEMS_PER_PAGE


# ---------------------------------------------------------------------------
# Middleware — apply scrape detection to all requests
# ---------------------------------------------------------------------------
@app.before_request
@scrape_shield(max_rpm=30, block_on_honeypot=True)
def protect():
    pass


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@app.route("/")
def index():
    return render_template(
        "directory.html",
        businesses=FAKE_BUSINESSES[:ITEMS_PER_PAGE],
        page=1,
        total_pages=TOTAL_PAGES,
    )


@app.route("/directory/page/<int:page>")
def directory_page(page):
    if page < 1 or page > TOTAL_PAGES:
        abort(404)

    start = (page - 1) * ITEMS_PER_PAGE
    end = start + ITEMS_PER_PAGE
    return render_template(
        "directory.html",
        businesses=FAKE_BUSINESSES[start:end],
        page=page,
        total_pages=TOTAL_PAGES,
    )


@app.route("/honeypot-trap")
def honeypot():
    """
    HONEYPOT: This page is linked via a hidden CSS element.
    Real users with browsers will never see or click it.
    Only bots parsing raw HTML will follow this link.
    """
    ip = request.remote_addr
    tracker.record_honeypot(ip)
    log_detection(ip, "honeypot", "Bot followed hidden honeypot link", blocked=True)
    abort(403, description="Access denied.")


@app.route("/search", methods=["POST"])
def search():
    """Search with honeypot form field detection."""
    ip = request.remote_addr

    # Check honeypot hidden field — real users won't fill this
    honeypot_field = request.form.get("website_url", "")
    if honeypot_field:
        tracker.record_honeypot(ip)
        log_detection(ip, "honeypot_form", f"Bot filled hidden form field: '{honeypot_field}'", blocked=True)
        abort(403, description="Access denied.")

    query = request.form.get("query", "").lower()
    results = [b for b in FAKE_BUSINESSES if query in b["name"].lower() or query in b["industry"].lower()]

    return render_template(
        "directory.html",
        businesses=results[:ITEMS_PER_PAGE],
        page=1,
        total_pages=1,
    )


# ---------------------------------------------------------------------------
# Detection Dashboard & API
# ---------------------------------------------------------------------------
@app.route("/dashboard")
def dashboard():
    return render_template("dashboard.html")


@app.route("/api/detection-stats")
def detection_stats():
    return jsonify(get_dashboard_data())


@app.route("/robots.txt")
def robots():
    """Serve robots.txt — bots that ignore this are suspicious."""
    return (
        "User-agent: *\n"
        "Disallow: /directory/\n"
        "Disallow: /search\n"
        "Disallow: /honeypot-trap\n"
        "Crawl-delay: 10\n",
        200,
        {"Content-Type": "text/plain"},
    )


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    print("=" * 60)
    print("  SCRAPE DEFENSE LAB — Target Application")
    print("  All data is FAKE / synthetic for training only")
    print("=" * 60)
    print()
    print("  Directory:  http://localhost:5000/directory/page/1")
    print("  Dashboard:  http://localhost:5000/dashboard")
    print("  Robots.txt: http://localhost:5000/robots.txt")
    print()
    print("  Run test_simulator.py in another terminal to test defenses")
    print("=" * 60)
    app.run(debug=True, port=5000)
