/* ============================================
   SMEPRO ORCHESTRATOR — App Logic
   AI messaging with Claude/Gemini-style
   rich, actionable, interactive responses
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {
  // DOM elements
  const messageInput = document.getElementById('messageInput');
  const sendBtn = document.getElementById('sendBtn');
  const chatArea = document.getElementById('chatArea');
  const welcomeScreen = document.getElementById('welcomeScreen');
  const messagesContainer = document.getElementById('messagesContainer');
  const newChatBtn = document.getElementById('newChatBtn');
  const modelSelector = document.getElementById('modelSelector');
  const modelDropdown = document.getElementById('modelDropdown');
  const modelName = document.getElementById('modelName');
  const sessionList = document.getElementById('sessionList');

  // Configure marked for safe markdown rendering
  if (typeof marked !== 'undefined') {
    marked.setOptions({
      highlight: function (code, lang) {
        if (typeof hljs !== 'undefined' && lang && hljs.getLanguage(lang)) {
          return hljs.highlight(code, { language: lang }).value;
        }
        return typeof hljs !== 'undefined' ? hljs.highlightAuto(code).value : code;
      },
      breaks: true,
      gfm: true,
    });
  }

  // State
  let chatHistory = [];
  let isStreaming = false;
  let sessions = JSON.parse(localStorage.getItem('smepro_sessions') || '[]');

  // ============================================
  // Auto-resize textarea
  // ============================================
  messageInput.addEventListener('input', () => {
    messageInput.style.height = 'auto';
    messageInput.style.height = Math.min(messageInput.scrollHeight, 200) + 'px';
    sendBtn.classList.toggle('active', messageInput.value.trim().length > 0);
  });

  // ============================================
  // Send message
  // ============================================
  function sendMessage() {
    const text = messageInput.value.trim();
    if (!text || isStreaming) return;

    // Hide welcome, show messages
    welcomeScreen.style.display = 'none';
    messagesContainer.classList.add('active');

    // Add user message
    addMessage('user', text);
    chatHistory.push({ role: 'user', content: text });

    // Clear input
    messageInput.value = '';
    messageInput.style.height = 'auto';
    sendBtn.classList.remove('active');

    // Generate AI response
    generateAIResponse(text);

    // Save session
    saveSession(text);
  }

  sendBtn.addEventListener('click', sendMessage);
  messageInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  // ============================================
  // Suggestion cards
  // ============================================
  document.querySelectorAll('.suggestion-card').forEach((card) => {
    card.addEventListener('click', () => {
      const prompt = card.dataset.prompt;
      messageInput.value = prompt;
      sendMessage();
    });
  });

  // ============================================
  // Add message to chat
  // ============================================
  function addMessage(role, content, isRaw = false) {
    const msg = document.createElement('div');
    msg.className = `message ${role}-message`;

    const avatarLetter = role === 'user' ? 'Y' : 'S';
    const senderName = role === 'user' ? 'You' : 'Orchestrator';

    let bodyHtml;
    if (role === 'ai' && !isRaw) {
      bodyHtml = renderMarkdown(content);
    } else if (isRaw) {
      bodyHtml = content;
    } else {
      bodyHtml = `<p>${escapeHtml(content)}</p>`;
    }

    msg.innerHTML = `
      <div class="message-header">
        <div class="message-avatar">${avatarLetter}</div>
        <span class="message-sender">${senderName}</span>
      </div>
      <div class="message-body">${bodyHtml}</div>
      ${role === 'ai' ? `
      <div class="message-actions">
        <button class="msg-action-btn" onclick="copyMessage(this)" title="Copy">
          <span class="material-icons-outlined">content_copy</span>
        </button>
        <button class="msg-action-btn" title="Good response">
          <span class="material-icons-outlined">thumb_up</span>
        </button>
        <button class="msg-action-btn" title="Bad response">
          <span class="material-icons-outlined">thumb_down</span>
        </button>
        <button class="msg-action-btn" title="Share">
          <span class="material-icons-outlined">share</span>
        </button>
        <button class="msg-action-btn" title="More options">
          <span class="material-icons-outlined">more_horiz</span>
        </button>
      </div>` : ''}
    `;

    messagesContainer.appendChild(msg);
    scrollToBottom();
    return msg;
  }

  // ============================================
  // Render markdown safely
  // ============================================
  function renderMarkdown(text) {
    if (typeof marked === 'undefined') return escapeHtml(text);

    let html = marked.parse(text);

    // Add code block headers with copy buttons
    html = html.replace(
      /<pre><code class="language-(\w+)">/g,
      `<pre><div class="code-block-header"><span class="code-lang">$1</span><button class="copy-code-btn" onclick="copyCodeBlock(this)"><span class="material-icons-outlined">content_copy</span> Copy</button></div><code class="language-$1">`
    );

    // Add headers for code blocks without language
    html = html.replace(
      /<pre><code>(?!<div class="code-block-header">)/g,
      `<pre><div class="code-block-header"><span class="code-lang">code</span><button class="copy-code-btn" onclick="copyCodeBlock(this)"><span class="material-icons-outlined">content_copy</span> Copy</button></div><code>`
    );

    // Sanitize
    if (typeof DOMPurify !== 'undefined') {
      html = DOMPurify.sanitize(html, {
        ADD_TAGS: ['button', 'span'],
        ADD_ATTR: ['onclick', 'class', 'title'],
      });
    }

    return html;
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // ============================================
  // AI Response Generation (simulated streaming)
  // ============================================
  function generateAIResponse(userMessage) {
    isStreaming = true;

    // Show typing indicator
    const typingMsg = document.createElement('div');
    typingMsg.className = 'message ai-message';
    typingMsg.id = 'typing-indicator';
    typingMsg.innerHTML = `
      <div class="message-header">
        <div class="message-avatar">S</div>
        <span class="message-sender">Orchestrator</span>
      </div>
      <div class="message-body">
        <div class="typing-indicator">
          <span></span><span></span><span></span>
        </div>
      </div>
    `;
    messagesContainer.appendChild(typingMsg);
    scrollToBottom();

    // Simulate thinking delay
    const thinkTime = 800 + Math.random() * 1200;
    setTimeout(() => {
      // Remove typing indicator
      typingMsg.remove();

      // Generate contextual response
      const response = generateContextualResponse(userMessage);

      // Stream the response
      streamResponse(response);
    }, thinkTime);
  }

  // ============================================
  // Streaming effect
  // ============================================
  function streamResponse(fullText) {
    const msg = document.createElement('div');
    msg.className = 'message ai-message';
    msg.innerHTML = `
      <div class="message-header">
        <div class="message-avatar">S</div>
        <span class="message-sender">Orchestrator</span>
      </div>
      <div class="message-body"><span class="streaming-cursor"></span></div>
    `;
    messagesContainer.appendChild(msg);

    const body = msg.querySelector('.message-body');
    let charIndex = 0;
    const totalChars = fullText.length;
    // Adaptive speed: faster for longer texts
    const baseSpeed = totalChars > 1000 ? 3 : totalChars > 500 ? 5 : 8;

    function streamChunk() {
      if (charIndex >= totalChars) {
        // Done streaming — render final markdown
        body.innerHTML = renderMarkdown(fullText);

        // Add action buttons
        const actions = document.createElement('div');
        actions.className = 'message-actions';
        actions.innerHTML = `
          <button class="msg-action-btn" onclick="copyMessage(this)" title="Copy">
            <span class="material-icons-outlined">content_copy</span>
          </button>
          <button class="msg-action-btn" title="Good response">
            <span class="material-icons-outlined">thumb_up</span>
          </button>
          <button class="msg-action-btn" title="Bad response">
            <span class="material-icons-outlined">thumb_down</span>
          </button>
          <button class="msg-action-btn" title="Share">
            <span class="material-icons-outlined">share</span>
          </button>
          <button class="msg-action-btn" title="More options">
            <span class="material-icons-outlined">more_horiz</span>
          </button>
        `;
        msg.appendChild(actions);

        chatHistory.push({ role: 'assistant', content: fullText });
        isStreaming = false;
        scrollToBottom();
        return;
      }

      // Chunk by words/lines for natural feel
      let chunkEnd = charIndex;
      const chunkSize = 3 + Math.floor(Math.random() * 5);
      for (let i = 0; i < chunkSize && chunkEnd < totalChars; i++) {
        chunkEnd++;
        // Try to break at word boundaries
        while (chunkEnd < totalChars && fullText[chunkEnd] !== ' ' && fullText[chunkEnd] !== '\n') {
          chunkEnd++;
        }
      }

      charIndex = chunkEnd;
      const partialText = fullText.substring(0, charIndex);

      // Render partial markdown + cursor
      body.innerHTML = renderMarkdown(partialText) + '<span class="streaming-cursor"></span>';
      scrollToBottom();

      setTimeout(streamChunk, baseSpeed + Math.random() * 15);
    }

    streamChunk();
  }

  // ============================================
  // Contextual AI Response Generator
  // ============================================
  function generateContextualResponse(userMessage) {
    const lower = userMessage.toLowerCase();

    // REST API / backend
    if (lower.includes('api') || lower.includes('rest') || lower.includes('backend') || lower.includes('endpoint')) {
      return `## Building a REST API

Here's a comprehensive approach to building a production-ready REST API for your project:

### 1. Project Setup

\`\`\`bash
mkdir my-api && cd my-api
npm init -y
npm install express cors helmet morgan dotenv
npm install -D nodemon typescript @types/express
\`\`\`

### 2. Server Configuration

\`\`\`javascript
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const app = express();

// Middleware
app.use(helmet());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json());

// Routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api/resources', async (req, res) => {
  try {
    const resources = await ResourceService.getAll(req.query);
    res.json({ data: resources, count: resources.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/resources', async (req, res) => {
  try {
    const resource = await ResourceService.create(req.body);
    res.status(201).json({ data: resource });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(\`Server running on port \${PORT}\`));
\`\`\`

### 3. Recommended Architecture

| Layer | Purpose | Example |
|-------|---------|---------|
| **Routes** | URL mapping & validation | \`/api/users\` |
| **Controllers** | Request/response handling | Parse body, send response |
| **Services** | Business logic | Create user, validate data |
| **Models** | Data access | Database queries |

### Next Steps

> **Pro tip:** Use an API-first approach — define your OpenAPI specification before writing any code. This ensures consistency and enables auto-generated documentation.

- Add **input validation** with a library like \`joi\` or \`zod\`
- Set up **authentication** (JWT or OAuth2)
- Add **rate limiting** with \`express-rate-limit\`
- Configure **automated testing** with Jest + Supertest
- Set up **CI/CD** for deployment

Would you like me to dive deeper into any of these areas?`;
    }

    // App / build / application
    if (lower.includes('app') || lower.includes('application') || lower.includes('build')) {
      return `## Let's Build Your Application

I'll walk you through creating a robust, scalable application step by step.

### Architecture Overview

\`\`\`
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│   Frontend   │────▶│   API Layer  │────▶│  Database    │
│   (React)    │◀────│  (Express)   │◀────│ (PostgreSQL) │
└─────────────┘     └──────────────┘     └─────────────┘
       │                    │
       ▼                    ▼
 ┌──────────┐       ┌──────────────┐
 │   Auth   │       │   Services   │
 │  (OAuth) │       │   (Queue)    │
 └──────────┘       └──────────────┘
\`\`\`

### Step 1: Initialize the Project

\`\`\`bash
npx create-react-app my-app --template typescript
cd my-app
npm install @tanstack/react-query axios react-router-dom
\`\`\`

### Step 2: Core Component Structure

\`\`\`tsx
// src/App.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Dashboard } from './pages/Dashboard';
import { Settings } from './pages/Settings';

const queryClient = new QueryClient();

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
\`\`\`

### Key Features to Include

1. **Authentication** — Secure user login with OAuth 2.0 or JWT tokens
2. **State Management** — React Query for server state, Context for UI state
3. **Data Persistence** — PostgreSQL with Prisma ORM
4. **Real-time Updates** — WebSocket integration for live data
5. **Error Handling** — Global error boundary with user-friendly messages

### Database Schema

\`\`\`sql
CREATE TABLE users (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email       VARCHAR(255) UNIQUE NOT NULL,
  name        VARCHAR(255) NOT NULL,
  created_at  TIMESTAMP DEFAULT NOW()
);

CREATE TABLE projects (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID REFERENCES users(id),
  title       VARCHAR(255) NOT NULL,
  status      VARCHAR(50) DEFAULT 'active',
  created_at  TIMESTAMP DEFAULT NOW()
);
\`\`\`

> **Recommendation:** Start with an MVP that covers your core use case, then iterate. Ship fast, improve continuously.

Shall I generate the full project scaffold, or focus on a specific feature?`;
    }

    // Deploy / container / hosting
    if (lower.includes('deploy') || lower.includes('container') || lower.includes('docker') || lower.includes('host')) {
      return `## Deploying a Containerized Application

Here's a production-ready deployment guide using Docker and modern cloud infrastructure.

### 1. Create a Dockerfile

\`\`\`dockerfile
# Multi-stage build for minimal image size
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
RUN addgroup --system app && adduser --system --ingroup app app
COPY --from=builder --chown=app:app /app/dist ./dist
COPY --from=builder --chown=app:app /app/node_modules ./node_modules
USER app

EXPOSE 3000
HEALTHCHECK CMD wget --quiet --tries=1 --spider http://localhost:3000/health || exit 1
CMD ["node", "dist/server.js"]
\`\`\`

### 2. Docker Compose for Local Development

\`\`\`yaml
version: '3.8'
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=postgresql://user:pass@db:5432/myapp
    depends_on:
      db:
        condition: service_healthy

  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: myapp
      POSTGRES_USER: user
      POSTGRES_PASSWORD: pass
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: pg_isready -U user -d myapp
      interval: 5s

volumes:
  pgdata:
\`\`\`

### 3. Deployment Options

| Platform | Best For | Cost |
|----------|----------|------|
| **AWS ECS** | Enterprise, scalable | $$ |
| **Google Cloud Run** | Serverless containers | $ |
| **Azure Container Apps** | Microsoft ecosystem | $$ |
| **Railway / Render** | Quick prototypes | Free tier |

### 4. CI/CD Pipeline

\`\`\`yaml
# .github/workflows/deploy.yml
name: Deploy
on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Build & Push
        run: |
          docker build -t myapp:latest .
          docker push registry/myapp:latest
      - name: Deploy
        run: |
          kubectl set image deployment/myapp \\
            app=registry/myapp:latest
\`\`\`

> **Security:** Always scan your images with \`docker scout\` or \`trivy\` before deploying. Never run containers as root in production.

Would you like details on a specific platform, or help setting up monitoring and logging?`;
    }

    // Website / tracking / analytics
    if (lower.includes('website') || lower.includes('tracking') || lower.includes('analytics')) {
      return `## Website Tracking & Analytics Implementation

Let me help you set up comprehensive tracking for your website.

### 1. Core Analytics Setup

\`\`\`html
<!-- Add to your <head> tag -->
<script async src="https://www.googletagmanager.com/gtag/js?id=GA_MEASUREMENT_ID"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  gtag('js', new Date());
  gtag('config', 'GA_MEASUREMENT_ID');
</script>
\`\`\`

### 2. Custom Event Tracking

\`\`\`javascript
// Track user interactions
class Analytics {
  static trackEvent(category, action, label, value) {
    gtag('event', action, {
      event_category: category,
      event_label: label,
      value: value
    });
  }

  static trackPageView(path, title) {
    gtag('event', 'page_view', {
      page_path: path,
      page_title: title
    });
  }

  static trackConversion(transactionId, value) {
    gtag('event', 'purchase', {
      transaction_id: transactionId,
      value: value,
      currency: 'USD'
    });
  }
}

// Usage examples
Analytics.trackEvent('CTA', 'click', 'hero_signup_button');
Analytics.trackPageView('/pricing', 'Pricing Page');
Analytics.trackConversion('TXN_123', 49.99);
\`\`\`

### 3. Privacy-Compliant Implementation

\`\`\`javascript
// Cookie consent handler
function initializeTracking(consent) {
  if (consent.analytics) {
    gtag('consent', 'update', {
      analytics_storage: 'granted'
    });
  }
  if (consent.marketing) {
    gtag('consent', 'update', {
      ad_storage: 'granted'
    });
  }
}
\`\`\`

### Key Metrics to Track

- **Page views** & session duration
- **Conversion funnels** — where users drop off
- **Click heatmaps** — what users interact with
- **Core Web Vitals** — LCP, FID, CLS performance scores
- **Custom events** — signups, purchases, feature usage

> **Best practice:** Implement a **Tag Management System** (Google Tag Manager) so you can update tracking without code deployments.

Need help with a specific analytics platform or setting up custom dashboards?`;
    }

    // Loop / Python
    if (lower.includes('loop') || lower.includes('python') || lower.includes('iterate') || lower.includes('list')) {
      return `## Iterating Through Data in Python

Here are the most effective patterns for looping through data structures:

### Basic Iteration

\`\`\`python
# Simple list iteration
items = ['apple', 'banana', 'cherry', 'date']

for item in items:
    print(f"Processing: {item}")

# With index
for i, item in enumerate(items):
    print(f"{i + 1}. {item}")
\`\`\`

### Advanced Patterns

\`\`\`python
# Dictionary iteration
config = {'host': 'localhost', 'port': 8080, 'debug': True}

for key, value in config.items():
    print(f"{key}: {value}")

# List comprehension (Pythonic)
squares = [x ** 2 for x in range(10)]
evens = [x for x in range(20) if x % 2 == 0]

# Generator for large datasets (memory efficient)
def process_large_file(filepath):
    with open(filepath) as f:
        for line in f:
            yield line.strip().split(',')

# Parallel iteration
names = ['Alice', 'Bob', 'Charlie']
scores = [95, 87, 92]

for name, score in zip(names, scores):
    print(f"{name}: {score}")
\`\`\`

### Performance Comparison

| Method | Speed | Memory | Best For |
|--------|-------|--------|----------|
| \`for\` loop | Medium | Low | General use |
| List comprehension | Fast | Higher | Transformations |
| Generator | Fast | **Lowest** | Large datasets |
| \`map()\` | Fastest | Medium | Simple transforms |

### When to Use Each

- **\`for\` loop** — When you need side effects or complex logic
- **List comprehension** — When building a new list from an existing one
- **Generators** — When processing millions of records
- **\`map()\`/\`filter()\`** — For simple, functional transformations

> **Pro tip:** For data-heavy work, consider using **pandas** DataFrames which are optimized for vectorized operations — often 100x faster than Python loops.

Want me to show patterns for async iteration or parallel processing?`;
    }

    // Hello / greeting
    if (lower.includes('hello') || lower.includes('hi') || lower.includes('hey') || lower.includes('good')) {
      return `Hello! I'm **Orchestrator**, your SMEPRO autonomous development assistant.

I can help you with:

- **Building applications** — Full-stack web apps, APIs, mobile apps
- **Code generation** — Write, debug, and optimize code in any language
- **Architecture design** — System design, database schemas, API contracts
- **Deployment** — Docker, CI/CD, cloud infrastructure
- **Problem solving** — Debug issues, optimize performance, refactor code

### Quick Start Suggestions

> Try asking me to build something specific — I'll provide actionable code and step-by-step guidance.

What would you like to build today?`;
    }

    // Default response for any other query
    return `## Here's What I Can Help With

Based on your request, let me provide a structured approach:

### Analysis

I've analyzed your query and here's my assessment:

${userMessage.length > 20 ? `Your request about *"${userMessage.substring(0, 80)}${userMessage.length > 80 ? '...' : ''}"* involves several components that I can help orchestrate.` : `Let me help you with that.`}

### Recommended Approach

1. **Define Requirements** — Clarify the specific goals, constraints, and success criteria
2. **Design Solution** — Create an architecture that's scalable and maintainable
3. **Implement** — Build iteratively with testing at each step
4. **Deploy & Monitor** — Ship to production with proper observability

### Example Implementation

\`\`\`javascript
// A starting template based on your needs
class Orchestrator {
  constructor(config) {
    this.config = config;
    this.agents = new Map();
  }

  async execute(task) {
    const plan = await this.plan(task);
    const results = await Promise.all(
      plan.steps.map(step => this.runStep(step))
    );
    return this.aggregate(results);
  }

  async plan(task) {
    return {
      steps: this.decompose(task),
      dependencies: this.resolveDeps(task),
      timeline: this.estimate(task)
    };
  }
}
\`\`\`

### Resources

| Resource | Description |
|----------|-------------|
| **Documentation** | Detailed guides for each feature |
| **Templates** | Pre-built project scaffolds |
| **Best Practices** | Industry-standard patterns |

> **Tip:** Be as specific as possible in your requests — I can generate production-ready code, database schemas, API specifications, deployment configs, and more.

What specific aspect would you like me to focus on?`;
  }

  // ============================================
  // Model Selector
  // ============================================
  modelSelector.addEventListener('click', (e) => {
    e.stopPropagation();
    modelDropdown.classList.toggle('open');
  });

  document.querySelectorAll('.model-option').forEach((opt) => {
    opt.addEventListener('click', (e) => {
      e.stopPropagation();
      document.querySelectorAll('.model-option').forEach((o) => o.classList.remove('active'));
      opt.classList.add('active');
      modelName.textContent = opt.textContent.trim();
      modelDropdown.classList.remove('open');
    });
  });

  document.addEventListener('click', () => {
    modelDropdown.classList.remove('open');
  });

  // ============================================
  // New Chat
  // ============================================
  newChatBtn.addEventListener('click', () => {
    chatHistory = [];
    messagesContainer.innerHTML = '';
    messagesContainer.classList.remove('active');
    welcomeScreen.style.display = '';
    messageInput.value = '';
    messageInput.style.height = 'auto';
    isStreaming = false;
  });

  // ============================================
  // Session Management
  // ============================================
  function saveSession(firstMessage) {
    if (chatHistory.length === 1) {
      const session = {
        id: Date.now(),
        title: firstMessage.substring(0, 40) + (firstMessage.length > 40 ? '...' : ''),
        timestamp: new Date().toISOString(),
      };
      sessions.unshift(session);
      if (sessions.length > 20) sessions.pop();
      localStorage.setItem('smepro_sessions', JSON.stringify(sessions));
      renderSessions();
    }
  }

  function renderSessions() {
    sessionList.innerHTML = sessions
      .map(
        (s) => `
        <a href="#" class="session-item" data-id="${s.id}">
          <span class="session-text">${escapeHtml(s.title)}</span>
        </a>
      `
      )
      .join('');
  }

  renderSessions();

  // ============================================
  // Utility
  // ============================================
  function scrollToBottom() {
    chatArea.scrollTop = chatArea.scrollHeight;
  }

  // ============================================
  // Sidebar toggle (mobile)
  // ============================================
  const menuToggle = document.getElementById('menuToggle');
  const sidebar = document.getElementById('sidebar');

  if (menuToggle) {
    menuToggle.addEventListener('click', () => {
      sidebar.classList.toggle('sidebar-open');
    });
  }
});

// ============================================
// Global functions for button handlers
// ============================================
function copyMessage(btn) {
  const body = btn.closest('.message').querySelector('.message-body');
  navigator.clipboard.writeText(body.innerText).then(() => {
    const icon = btn.querySelector('.material-icons-outlined');
    icon.textContent = 'check';
    setTimeout(() => {
      icon.textContent = 'content_copy';
    }, 2000);
  });
}

function copyCodeBlock(btn) {
  const pre = btn.closest('pre');
  const code = pre.querySelector('code');
  navigator.clipboard.writeText(code.innerText).then(() => {
    btn.innerHTML = '<span class="material-icons-outlined">check</span> Copied!';
    setTimeout(() => {
      btn.innerHTML =
        '<span class="material-icons-outlined">content_copy</span> Copy';
    }, 2000);
  });
}
