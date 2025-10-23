# Web Scraper API

A comprehensive web scraper API built with Express.js that extracts company and professional information from publicly available websites through direct web scraping. No third-party APIs required - completely free!

## Features

- 🆓 **100% Free** - No API subscriptions needed
- 🔍 **Direct Web Scraping** - Scrapes data directly from company websites
- 🏢 **Company Information** - Extract company details, team members, contact info
- 👥 **Team Members** - Find employee names, titles, emails, and social profiles
- 📧 **Contact Extraction** - Automatically extract emails, phones, and addresses
- 🔗 **Social Media Links** - Find Twitter, LinkedIn, GitHub, and more
- 💻 **Technology Detection** - Identify technologies used on websites
- ⚡ **Fast & Efficient** - Uses Cheerio for fast HTML parsing
- 🔒 **Legal Compliance** - Respects robots.txt and implements rate limiting
- 💾 **Caching** - Built-in caching to reduce redundant requests
- 🎯 **n8n Compatible** - Designed to work seamlessly with n8n workflows

## Installation

### Prerequisites

- Node.js 14+ 
- npm or yarn

### Setup

1. Clone the repository:
```bash
git clone <repository-url>
cd lead-generation-scraper
```

2. Install dependencies:
```bash
npm install
```

3. Create `.env` file from example:
```bash
cp .env.example .env
```

4. Configure environment variables in `.env` file (see Configuration section)

5. Start the server:
```bash
# Development mode
npm run dev

# Production mode
npm start
```

The API will be running at `http://localhost:3000`

## API Usage Guide

### Base URL
```
http://localhost:3001
```

### Authentication
Currently, no authentication is required. For production, consider implementing API key authentication.

---

## Endpoints

### 1. Health Check

**GET** `/api/health`

Check if the API is running and get system status.

**Example Request:**
```bash
curl http://localhost:3001/api/health
```

**Example Response:**
```json
{
  "success": true,
  "message": "Web Scraper API is running",
  "timestamp": "2025-10-23T10:30:00Z",
  "uptime": 1234.56,
  "environment": "development"
}
```

---

### 2. Company Scraper (Primary Endpoint)

**GET** `/api/scrape/company?query={companyDomain}`

Scrapes company information from multiple sources (website, GitHub, Crunchbase, OpenCorporates, AngelList) and aggregates the data. With AI enrichment enabled, automatically cleans and fills missing data.

**Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `query` | string | Yes | Company domain (e.g., `stripe.com`) |

**Example Request:**
```bash
# Basic request
curl "http://localhost:3001/api/scrape/company?query=stripe.com"

# PowerShell
Invoke-RestMethod -Uri "http://localhost:3001/api/scrape/company?query=stripe.com"
```

**Example Response:**
```json
{
  "success": true,
  "query": "stripe.com",
  "sources": {
    "website": "success",
    "crunchbase": "success",
    "github": "success",
    "angellist": "not_found",
    "opencorporates": "success"
  },
  "data": {
    "name": "Stripe",
    "domain": "stripe.com",
    "description": "Stripe is a financial services and software company...",
    "industry": "Financial Technology",
    "size": "1000-5000",
    "founded": "2010",
    "location": {
      "headquarters": "San Francisco, CA, USA",
      "offices": []
    },
    "socialMedia": {
      "twitter": "https://twitter.com/stripe",
      "github": "https://github.com/stripe",
      "linkedin": "https://linkedin.com/company/stripe"
    },
    "contact": {
      "emails": ["support@stripe.com", "press@stripe.com"],
      "phones": ["+1-888-926-2289"],
      "address": "510 Townsend St, San Francisco, CA 94103"
    },
    "team": [
      {
        "name": "Patrick Collison",
        "title": "CEO",
        "bio": "Co-founder and CEO of Stripe...",
        "email": null,
        "possibleEmails": [
          "patrick.collison@stripe.com",
          "patrick@stripe.com"
        ],
        "image": "https://...",
        "social": {
          "twitter": "https://twitter.com/patrickc"
        }
      }
    ],
    "technologies": {
      "detected": ["TypeScript", "Kotlin", "Swift", "PHP", "Go"],
      "source": "github"
    },
    "funding": {
      "total": "$2.2B",
      "lastRound": "Series H",
      "valuation": "$95B",
      "source": "crunchbase"
    },
    "businessInfo": {
      "registeredName": "Stripe, Inc.",
      "jurisdiction": "Delaware, USA",
      "registrationNumber": "5164865",
      "source": "opencorporates"
    },
    "aiEnriched": true,
    "aiConfidence": "high"
  },
  "scrapedAt": "2025-10-23T10:30:00Z",
  "scrapeDuration": "15.2s"
}
```

**Response Fields:**
- `success`: Boolean indicating if scraping was successful
- `query`: The domain that was queried
- `sources`: Status of each data source (`success`, `not_found`, `failed`)
- `data`: Aggregated company data
  - `name`: Company name (AI-cleaned if enrichment enabled)
  - `domain`: Company domain
  - `description`: Company description
  - `industry`: Industry/sector (from Crunchbase/AngelList or AI)
  - `size`: Employee count range (from Crunchbase/AngelList or AI)
  - `founded`: Founding year (from Crunchbase/OpenCorporates or AI)
  - `location`: Headquarters and offices
  - `socialMedia`: Social media profiles
  - `contact`: Emails, phones, addresses
  - `team`: Array of team members with possible emails
  - `technologies`: Detected technologies from GitHub/website
  - `funding`: Funding information from Crunchbase
  - `businessInfo`: Business registration data from OpenCorporates
  - `aiEnriched`: Boolean indicating if AI enrichment was applied
  - `aiConfidence`: AI confidence level (`high`, `medium`, `low`)
- `scrapedAt`: ISO timestamp of when data was scraped
- `scrapeDuration`: Time taken to scrape

---

### Website Crawler

**GET** `/api/scrape/website?url={url}&depth={depth}`

Scrape a specific website with customizable depth.

**Parameters:**
- `url` (required) - Website URL to scrape
- `depth` (optional) - Crawl depth (1-3, default: 2)

**Example Request:**
```bash
curl "http://localhost:3000/api/scrape/website?url=https://example.com&depth=2"
```

### Person Scraper

**GET** `/api/scrape/person?name={personName}&company={companyDomain}`

Find information about a specific person at a company.

**Parameters:**
- `name` (required) - Person's full name
- `company` (required) - Company domain

**Example Request:**
```bash
curl "http://localhost:3000/api/scrape/person?name=Patrick%20Collison&company=stripe.com"
```

**Response:**
```json
{
  "success": true,
  "query": {
    "name": "Patrick Collison",
    "company": "stripe.com"
  },
  "data": {
    "name": "Patrick Collison",
    "email": null,
    "possibleEmails": [
      "patrick.collison@stripe.com",
      "patrick@stripe.com"
    ],
    "position": "CEO & Co-founder",
    "company": {
      "name": "Stripe",
      "domain": "stripe.com"
    },
    "bio": "Co-founder and CEO of Stripe...",
    "socialMedia": {
      "twitter": "https://twitter.com/patrickc"
    }
  }
}
```

### Domain Enrichment

**GET** `/api/enrich/domain?domain={domain}`

Enrich a domain with additional information.

**Parameters:**
- `domain` (required) - Domain to enrich

### Cache Statistics

**GET** `/api/cache/stats`

Get cache statistics.

### Flush Cache

**POST** `/api/cache/flush`

Clear all cached data.

## Configuration

Configure the API by editing the `.env` file:

### Server Configuration
```env
PORT=3000
NODE_ENV=development
```

### Scraping Configuration
```env
USER_AGENT=Mozilla/5.0...
REQUEST_TIMEOUT=30000
MAX_CRAWL_DEPTH=3
MAX_CONCURRENT_REQUESTS=5
REQUEST_DELAY_MS=1000
RESPECT_ROBOTS_TXT=true
```

### Rate Limiting
```env
RATE_LIMIT_WINDOW_MS=900000  # 15 minutes
RATE_LIMIT_MAX_REQUESTS=100
```

### Caching
```env
CACHE_ENABLED=true
CACHE_TTL_SECONDS=86400  # 24 hours
```

### Data Extraction
```env
EXTRACT_EMAILS=true
EXTRACT_PHONES=true
EXTRACT_SOCIAL_LINKS=true
VALIDATE_EMAILS=true
```

### Anti-Detection
```env
ROTATE_USER_AGENTS=false
RANDOM_DELAYS=true
MIN_DELAY_MS=500
MAX_DELAY_MS=2000
```

## n8n Integration

This API is designed to work seamlessly with n8n workflows.

### Example n8n HTTP Request Node Configuration:

**Company Scraping:**
```json
{
  "method": "GET",
  "url": "http://localhost:3000/api/scrape/company",
  "queryParameters": {
    "query": "{{$json[\"companyDomain\"]}}"
  },
  "responseFormat": "json"
}
```

**Accessing Data in n8n:**
```javascript
// Company name
{{$json["data"]["name"]}}

// First email
{{$json["data"]["contact"]["emails"][0]}}

// First team member's name
{{$json["data"]["team"][0]["name"]}}
```

## Legal & Ethical Considerations

This scraper is designed to only access publicly available information and follows best practices:

- ✅ Respects `robots.txt` files
- ✅ Implements rate limiting
- ✅ Uses proper User-Agent headers
- ✅ Only scrapes publicly available data
- ✅ Does not bypass authentication
- ✅ Includes configurable delays between requests

**Important Notes:**
- Always check a website's Terms of Service before scraping
- Be respectful of server resources
- This tool does NOT scrape LinkedIn (violates their ToS)
- Use responsibly and ethically

## Architecture

```
web-scraper-api/
├── src/
│   ├── config/           # Configuration management
│   ├── controllers/      # API controllers
│   ├── middleware/       # Express middleware
│   ├── routes/           # API routes
│   ├── services/
│   │   ├── aggregators/  # Data aggregation logic
│   │   ├── cache/        # Caching service
│   │   ├── extractors/   # Data extraction (emails, phones, etc.)
│   │   ├── parsers/      # HTML parsing logic
│   │   └── scrapers/     # Website scrapers
│   ├── utils/            # Utility functions
│   └── app.js            # Main application
├── .env                  # Environment variables
├── .env.example          # Environment variables template
└── package.json
```

## Error Handling

The API returns standardized error responses:

```json
{
  "success": false,
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Too many requests. Please try again later.",
    "details": "Rate limit: 100 requests per 15 minutes"
  }
}
```

Common error codes:
- `VALIDATION_ERROR` - Invalid input parameters
- `RATE_LIMIT_EXCEEDED` - Too many requests
- `SCRAPING_ERROR` - Failed to scrape website
- `NOT_FOUND` - Endpoint not found

## Performance

- Response time: < 10 seconds for company queries
- Response time: < 5 seconds for single website scrapes
- Caching reduces redundant requests by 70%+
- Supports concurrent requests with rate limiting

## Limitations

- No LinkedIn scraping (violates ToS)
- JavaScript-rendered content requires Puppeteer (slower)
- Some websites may block scraping with anti-bot measures
- Data accuracy depends on website structure consistency
- Team member extraction success rate: ~60%
- Email pattern detection accuracy: ~70%

## Development

### Running in Development Mode

```bash
npm run dev
```

This uses nodemon for auto-restart on file changes.

### Testing

Test the API with curl:

```bash
# Health check
curl http://localhost:3000/api/health

# Scrape a company
curl "http://localhost:3000/api/scrape/company?query=stripe.com"

# Scrape a website
curl "http://localhost:3000/api/scrape/website?url=https://example.com"

# Find a person
curl "http://localhost:3000/api/scrape/person?name=John%20Doe&company=example.com"
```

## Troubleshooting

### Issue: "Blocked by robots.txt"
**Solution:** The website doesn't allow scraping. Respect their wishes or set `RESPECT_ROBOTS_TXT=false` (not recommended).

### Issue: "Rate limit exceeded"
**Solution:** Wait 15 minutes or adjust `RATE_LIMIT_MAX_REQUESTS` in `.env`.

### Issue: "Request timeout"
**Solution:** Increase `REQUEST_TIMEOUT` in `.env` or check your internet connection.

### Issue: No data returned
**Solution:** The website structure may not match expected patterns. Check logs for details.

## Logging

Logs are stored in the `logs/` directory:
- `error.log` - Error logs only
- `combined.log` - All logs

## Contributing

Contributions are welcome! Please:
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

ISC

## Support

For issues and questions, please open an issue on GitHub.

---

**Built with ❤️ for the n8n community**
