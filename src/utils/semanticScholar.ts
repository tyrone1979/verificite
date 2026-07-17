import axios, { AxiosError } from 'axios';
import { CONFIG } from '@/config';
import { checkAuthorMatch, calculateTitleSimilarity } from './crossref';

const S2_API = 'https://api.semanticscholar.org/graph/v1';

export interface S2Paper {
  paperId: string;
  title: string;
  authors: { name: string; authorId?: string }[];
  year?: number;
  externalIds?: Record<string, string>;
  citationCount?: number;
}

export interface S2Result {
  exists: boolean;
  apiCallSuccess: boolean;
  errorType?: string;
  doi?: string;
  titleSimilarity?: number;
  authorMatch?: boolean;
  matchQuality?: 'high' | 'medium' | 'low';
  realTitle?: string;
  realAuthors?: string[];
  realYear?: string;
  realJournal?: string;
}

// ===== 1请求/秒 全局限流控制 =====
// S2 API 要求: 1 request per second, cumulative across all endpoints
let lastS2RequestTime = 0;
const MIN_INTERVAL_MS = 1000; // 1000ms = 1秒

/**
 * 等待直到可以发送下一个 S2 请求
 * 确保任意两个请求之间至少间隔 1 秒
 */
async function throttleS2(): Promise<void> {
  const now = Date.now();
  const elapsed = now - lastS2RequestTime;
  if (elapsed < MIN_INTERVAL_MS) {
    const waitMs = MIN_INTERVAL_MS - elapsed;
    await new Promise(r => setTimeout(r, waitMs));
  }
  lastS2RequestTime = Date.now();
}

function classifyError(error: unknown): { type: string; message: string } {
  if (error instanceof AxiosError) {
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') return { type: 'timeout', message: error.message };
    if (error.response?.status === 429) return { type: 'rate_limit', message: 'Too many requests' };
    if (error.response?.status === 403) return { type: 'cors', message: 'CORS blocked' };
    if ((error.response?.status ?? 0) >= 500) return { type: 'server_error', message: `Server ${error.response?.status ?? 'unknown'}` };
    if (error.response?.status === 404) return { type: 'not_found', message: 'Not found' };
    return { type: 'network', message: error.message };
  }
  return { type: 'unknown', message: String(error) };
}

function getS2Headers(): Record<string, string> {
  return {
    'x-api-key': CONFIG.S2_API_KEY,
  };
}

/**
 * 带重试的 S2 API 请求
 */
async function s2RequestWithRetry<T>(
  url: string,
  config: Parameters<typeof axios.get>[1],
  retries = 1
): Promise<{ data?: T; status: number; error?: unknown }> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    await throttleS2();
    try {
      const response = await axios.get<T>(url, { ...config, timeout: 25000 });
      return { data: response.data, status: response.status };
    } catch (error) {
      const { type } = classifyError(error);
      // 网络错误 / 限流 / 超时：重试
      if ((type === 'network' || type === 'rate_limit' || type === 'timeout') && attempt < retries) {
        await new Promise(r => setTimeout(r, 2000));
        continue;
      }
      if (attempt === retries) return { status: 0, error };
      return { status: 0, error };
    }
  }
  return { status: 0 };
}

/**
 * 通过 DOI 查询 Semantic Scholar
 */
export async function checkByDOI(doi: string): Promise<S2Result> {
  if (!doi || doi.length < 5) {
    return { exists: false, apiCallSuccess: false, errorType: 'invalid_doi' };
  }

  const result = await s2RequestWithRetry<S2Paper>(
    `${S2_API}/paper/DOI:${encodeURIComponent(doi)}`,
    { params: { fields: 'title,authors,year,externalIds,citationCount' }, headers: getS2Headers() },
    1 // 1 次重试
  );

  if (result.error) {
    const { type, message } = classifyError(result.error);
    console.warn(`S2 DOI API error [${type}]: ${message}`);
    return { exists: false, apiCallSuccess: false, errorType: type };
  }

  if (result.data) {
    const paper = result.data;
    const authors = paper.authors?.map(a => a.name) || [];
    return {
      exists: true,
      apiCallSuccess: true,
      errorType: 'none',
      doi,
      titleSimilarity: 1.0,
      realTitle: paper.title,
      realAuthors: authors,
      realYear: paper.year?.toString(),
    };
  }
  return { exists: false, apiCallSuccess: true, errorType: 'not_found' };
}

/**
 * 通过标题查询 Semantic Scholar
 */
export async function checkByTitle(title: string): Promise<S2Result> {
  if (!title || title.length < 3) {
    return { exists: false, apiCallSuccess: false, errorType: 'invalid_input' };
  }

  const result = await s2RequestWithRetry<{ total: number; data: S2Paper[] }>(
    `${S2_API}/paper/search`,
    {
      params: { query: title, fields: 'title,authors,year,externalIds,citationCount', limit: 10 },
      headers: getS2Headers(),
    },
    1
  );

  if (result.error) {
    const { type, message } = classifyError(result.error);
    console.warn(`S2 Title API error [${type}]: ${message}`);
    return { exists: false, apiCallSuccess: false, errorType: type };
  }

  if (result.data?.data) {
    const papers = result.data.data;
    if (papers.length === 0) {
      return { exists: false, apiCallSuccess: true, errorType: 'none' };
    }

    const validPapers = papers.filter(p => p.title && p.title.trim().length >= 5);
    if (validPapers.length === 0) {
      return { exists: false, apiCallSuccess: true, errorType: 'invalid_response' };
    }

    const scoredPapers = validPapers.map(paper => ({
      paper,
      similarity: calculateTitleSimilarity(title, paper.title),
    }));

    scoredPapers.sort((a, b) => b.similarity - a.similarity);
    const best = scoredPapers[0];

    if (best.similarity >= 0.35) {
      const paper = best.paper;
      const authors = paper.authors?.map(a => a.name) || [];
      const isGoodMatch = best.similarity >= 0.55;

      return {
        exists: isGoodMatch,
        apiCallSuccess: true,
        errorType: 'none',
        titleSimilarity: best.similarity,
        realTitle: paper.title,
        realAuthors: authors,
        realYear: paper.year?.toString(),
        doi: paper.externalIds?.DOI,
      };
    }

    return {
      exists: false,
      apiCallSuccess: true,
      errorType: 'none',
      titleSimilarity: best.similarity,
      realTitle: best.paper.title,
      realAuthors: best.paper.authors?.map(a => a.name),
    };
  }
  return { exists: false, apiCallSuccess: true, errorType: 'none' };
}

/**
 * 通过标题+作者查询 Semantic Scholar
 */
export async function checkByTitleAndAuthor(title: string, author: string): Promise<S2Result> {
  const result = await checkByTitle(title);

  if (result.realAuthors && result.realAuthors.length > 0) {
    const authorMatch = checkAuthorMatch(author, result.realAuthors);
    result.authorMatch = authorMatch;

    if (authorMatch) {
      result.matchQuality = (result.titleSimilarity || 0) >= 0.7 ? 'high' : 'medium';
    } else {
      if (result.doi && result.doi.length > 5) {
        try {
          const doiResult = await checkByDOI(result.doi);
          if (doiResult.exists && doiResult.realAuthors && doiResult.realAuthors.length > 0) {
            const doiAuthorMatch = checkAuthorMatch(author, doiResult.realAuthors);
            if (doiAuthorMatch) {
              result.authorMatch = true;
              result.matchQuality = 'high';
              result.titleSimilarity = 1.0;
              result.realTitle = doiResult.realTitle || result.realTitle;
              result.realAuthors = doiResult.realAuthors;
              result.realYear = doiResult.realYear || result.realYear;
              return result;
            }
          }
        } catch {
          // DOI 验证失败
        }
      }

      result.exists = false;
      result.errorType = 'low_similarity';
      result.matchQuality = 'low';
    }
  }

  return result;
}
