# VerifiCite — Reference Authenticity Checker

A web application for verifying the authenticity of academic references. Cross-checks references against multiple academic databases (CrossRef, OpenAlex, Semantic Scholar) to detect fabricated or hallucinated citations.

## Features

- **Multi-Format Parsing**: Supports APA 7th, MLA 9th, IEEE, GB/T 7714, numbered lists, Nature, Springer, IEEE Xplore, ACM, and generic formats
- **Multi-Source API Verification**: Queries CrossRef, OpenAlex, and Semantic Scholar APIs for DOI and title+author matching
- **Batch Processing**: Validates multiple references simultaneously with progress tracking
- **Bilingual Interface**: English and Chinese UI throughout
- **Duplicate Detection**: Identifies duplicate entries and identical citations
- **Smart Quote Support**: Handles both standard and smart quotes in titles
- **Chinese Reference Support**: Parses GB/T 7714 format with Chinese authors and journals
- **Abbreviation Expansion**: Recognizes 100+ academic abbreviations (AI, NLP, ML, DL, etc.)
- **Visual Report**: Color-coded results with detailed match quality analysis

## Supported Reference Formats

| Format | Example |
|--------|---------|
| APA 7th | `Author, A. A. (2024). Title. *Journal*, 15(3), 45-67.` |
| MLA 9th | `Author. "Title." *Journal*, vol. 15, 2024, pp. 45-67.` |
| IEEE | `[1] A. Author, "Title," *Journal*, vol. 15, pp. 45-67, 2024.` |
| GB/T 7714 | `[1] Author. Title[J]. Journal, 2024, 15(3): 45-67.` |
| Numbered | `1. Author. Title. *Journal*. 2024.` |
| Nature | `Author, A. B. Title. *Nature* 615, 123 (2024).` |
| Springer | `Author, A. Title. *Journal* 15, 45 (2024).` |
| IEEE Xplore | `A. Author, "Title," *IEEE Trans.*, vol. 15, 2024.` |
| ACM | `A. Author. 2024. Title. *Proc. Conf.*, 45-67.` |

## Installation

### Prerequisites

- Node.js 18+ and npm

### Setup

```bash
# Clone the repository
git clone <repository-url>
cd app

# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

The built files will be in the `dist/` directory.

## Configuration

API credentials are centralized in `src/config.ts`:

```typescript
export const CONFIG = {
  // CrossRef & OpenAlex polite pool email
  EMAIL: 'your-email@example.com',

  // Semantic Scholar API Key
  // Get your own key at: https://www.semanticscholar.org/product/api
  S2_API_KEY: 'your-s2-api-key',
};
```

**To use your own credentials:**

1. Open `src/config.ts`
2. Replace `EMAIL` with your email address (used for CrossRef/OpenAlex polite pool)
3. Replace `S2_API_KEY` with your Semantic Scholar API key (optional but recommended)

## Usage

### Batch Verification

1. Open the application in your browser (default: `http://localhost:5173`)
2. Paste references into the input textarea (one per line, or as a numbered list)
3. Click **Verify** to start validation
4. The tool queries all three academic databases and displays results

### Understanding Results

| Status | Color | Meaning |
|--------|-------|---------|
| **VERIFIED** | Green | Found in at least one academic database |
| **SUSPICIOUS** | Yellow | Not found in any database; manual check recommended |

**Match Quality Details:**
- **Title Similarity**: Text overlap between input and database title (0-100%)
- **Author Match**: Whether input authors match database authors
- **Data Sources**: Individual results from CrossRef, OpenAlex, and Semantic Scholar

## Project Structure

```
src/
  config.ts           # API credentials configuration
  utils/
    parser.ts         # Reference parser (multi-format)
    validator.ts      # Main validation orchestrator
    crossref.ts       # CrossRef API client
    openalex.ts       # OpenAlex API client
    semanticScholar.ts # Semantic Scholar API client
    arxiv.ts          # arXiv ID verifier
    urlVerifier.ts    # Publisher/institution URL detection
    formatValidator.ts # Pre-parse format validation
  components/
    ResultCard.tsx    # Verification result display
    StatsPanel.tsx    # Summary statistics
    ProgressBar.tsx   # Batch progress indicator
  types/
    reference.ts      # TypeScript type definitions
  App.tsx             # Main application component
```

## Architecture

```
Input Text
    |
    v
Format Validator (rejects non-reference input)
    |
    v
Parser (extracts author, title, year, journal, DOI)
    |
    v
Validator (parallel queries)
    |-- CrossRef DOI check
    |-- OpenAlex DOI check
    |-- Semantic Scholar DOI check
    |-- CrossRef Title+Author check
    |-- OpenAlex Title+Author check
    |-- Semantic Scholar Title+Author check
    |-- arXiv ID check (if applicable)
    |
    v
Result (VERIFIED or SUSPICIOUS with match details)
```

## API Data Sources

| Source | Coverage | Strength |
|--------|----------|----------|
| **CrossRef** | 150M+ DOIs | Best for journals with DOIs |
| **OpenAlex** | 250M+ works | Best for recent papers and open access |
| **Semantic Scholar** | 200M+ papers | Best for CS/AI/NLP conference papers |

## Limitations

- **Chinese Journals**: CrossRef/OpenAlex have limited coverage of Chinese-language journals. Recommend manual verification via CNKI/Wanfang for Chinese references.
- **Very Recent Papers**: Papers published in the current year may not yet be indexed by academic databases.
- **Semantic Scholar Rate Limit**: 1 request per second with API key. The tool enforces this automatically.
- **Institutional URLs**: Papers from corporate research labs may not appear in traditional academic databases.

## License

MIT
