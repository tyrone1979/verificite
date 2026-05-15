import { CONFIG } from '@/config';

/**
 * OpenAlex API 验证模块
 * 
 * 作为 Semantic Scholar 的备用数据源。
 * OpenAlex 是免费的开放学术图谱 API，覆盖 2 亿多篇论文，
 * CORS 支持良好，响应稳定。
 * 
 * API 文档: https://docs.openalex.org/
 */

export interface OpenAlexResult {
  exists: boolean;
  apiCallSuccess?: boolean;
  errorType?: string;
  realTitle?: string;
  realAuthors?: string[];
  realYear?: string;
  venue?: string;
  doi?: string;
  url?: string;
  citationCount?: number;
  titleSimilarity?: number;
  authorMatch?: boolean;
  matchQuality?: 'high' | 'medium' | 'low';
}

interface OpenAlexWork {
  id: string;
  doi?: string;
  title?: string;
  authorships?: { author: { display_name: string } }[];
  publication_year?: number;
  host_venue?: { display_name: string };
  primary_location?: { source: { display_name: string } };
  cited_by_count?: number;
  open_access?: { is_oa: boolean; oa_url?: string };
}

interface OpenAlexResponse {
  meta: {
    count: number;
    db_response_time_ms: number;
  };
  results: OpenAlexWork[];
}

/**
 * 带超时的 fetch 请求
 */
async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 25000): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'User-Agent': CONFIG.USER_AGENT,
        ...(options.headers || {}),
      },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

/**
 * 扩展学术缩写词（如 ai → artificial, intelligence）
 */
function expandAbbreviations(words: string[]): string[] {
  const expansions: Record<string, string[]> = {
    'ai': ['artificial', 'intelligence'],
    'nlp': ['natural', 'language', 'processing'],
    'ml': ['machine', 'learning'],
    'dl': ['deep', 'learning'],
    'llm': ['large', 'language', 'model'],
    'uav': ['unmanned', 'aerial', 'vehicle'],
    'uavs': ['unmanned', 'aerial', 'vehicles'],
    'cnn': ['convolutional', 'neural', 'network'],
    'rnn': ['recurrent', 'neural', 'network'],
    'gan': ['generative', 'adversarial', 'network'],
    'rl': ['reinforcement', 'learning'],
    'slam': ['simultaneous', 'localization', 'mapping'],
    'iot': ['internet', 'things'],
    '5g': ['fifth', 'generation'],
    '4g': ['fourth', 'generation'],
    '3d': ['three', 'dimensional'],
    '2d': ['two', 'dimensional'],
    'vr': ['virtual', 'reality'],
    'ar': ['augmented', 'reality'],
    'gui': ['graphical', 'user', 'interface'],
    'api': ['application', 'programming', 'interface'],
    'gpu': ['graphics', 'processing', 'unit'],
    'cpu': ['central', 'processing', 'unit'],
    'ram': ['random', 'access', 'memory'],
    'ssd': ['solid', 'state', 'drive'],
    'url': ['uniform', 'resource', 'locator'],
    'http': ['hypertext', 'transfer', 'protocol'],
    'https': ['hypertext', 'transfer', 'protocol', 'secure'],
    'html': ['hypertext', 'markup', 'language'],
    'xml': ['extensible', 'markup', 'language'],
    'json': ['javascript', 'object', 'notation'],
    'sql': ['structured', 'query', 'language'],
    'ocr': ['optical', 'character', 'recognition'],
    'asr': ['automatic', 'speech', 'recognition'],
    'tts': ['text', 'to', 'speech'],
    'mt': ['machine', 'translation'],
    'qa': ['question', 'answering'],
    'ir': ['information', 'retrieval'],
    'kg': ['knowledge', 'graph'],
    'kb': ['knowledge', 'base'],
    'nmt': ['neural', 'machine', 'translation'],
    'bert': ['bidirectional', 'encoder', 'representations', 'transformers'],
    'gpt': ['generative', 'pre', 'trained', 'transformer'],
    'svm': ['support', 'vector', 'machine'],
    'knn': ['k', 'nearest', 'neighbors'],
    'pca': ['principal', 'component', 'analysis'],
    'lda': ['latent', 'dirichlet', 'allocation'],
    'hmm': ['hidden', 'markov', 'model'],
    'crf': ['conditional', 'random', 'field'],
    'vae': ['variational', 'autoencoder'],
    'lstm': ['long', 'short', 'term', 'memory'],
    'gru': ['gated', 'recurrent', 'unit'],
    'mlp': ['multilayer', 'perceptron'],
    'sgd': ['stochastic', 'gradient', 'descent'],
    'adam': ['adaptive', 'moment', 'estimation'],
    'relu': ['rectified', 'linear', 'unit'],
    'mse': ['mean', 'squared', 'error'],
    'mae': ['mean', 'absolute', 'error'],
    'auc': ['area', 'under', 'curve'],
    'roc': ['receiver', 'operating', 'characteristic'],
    'fpr': ['false', 'positive', 'rate'],
    'tpr': ['true', 'positive', 'rate'],
    'fnr': ['false', 'negative', 'rate'],
    'tnr': ['true', 'negative', 'rate'],
    'pde': ['partial', 'differential', 'equation'],
    'ode': ['ordinary', 'differential', 'equation'],
    'fem': ['finite', 'element', 'method'],
    'cfd': ['computational', 'fluid', 'dynamics'],
    'fea': ['finite', 'element', 'analysis'],
    'cad': ['computer', 'aided', 'design'],
    'cam': ['computer', 'aided', 'manufacturing'],
    'cnc': ['computer', 'numerical', 'control'],
    'vrp': ['vehicle', 'routing', 'problem'],
    'tsp': ['traveling', 'salesman', 'problem'],
    'mst': ['minimum', 'spanning', 'tree'],
    'dag': ['directed', 'acyclic', 'graph'],
    'bfs': ['breadth', 'first', 'search'],
    'dfs': ['depth', 'first', 'search'],
    'dnn': ['deep', 'neural', 'network'],
    'resnet': ['residual', 'network'],
    'vgg': ['visual', 'geometry', 'group'],
    'yolo': ['you', 'only', 'look', 'once'],
    'rcnn': ['region', 'based', 'convolutional', 'neural', 'network'],
    'fastrcnn': ['fast', 'region', 'based', 'convolutional', 'neural', 'network'],
    'maskrcnn': ['mask', 'region', 'based', 'convolutional', 'neural', 'network'],
    'ssdnet': ['single', 'shot', 'detector'],
    'unet': ['u', 'shaped', 'network'],
    'transformer': ['attention', 'is', 'all', 'you', 'need'],
    'vit': ['vision', 'transformer'],
    'swin': ['shifted', 'window'],
    'detr': ['detection', 'transformer'],
    'clip': ['contrastive', 'language', 'image', 'pre', 'training'],
    'align': ['attention', 'guided', 'line'],
    'bit': ['bidirectional', 'image', 'text'],
    'sam': ['segment', 'anything', 'model'],
    'dino': ['detr', 'improved'],
    'moco': ['momentum', 'contrast'],
    'simclr': ['simple', 'contrastive', 'learning', 'representations'],
    'byol': ['bootstrap', 'your', 'own', 'latent'],
    'swav': ['swapping', 'assignments', 'between', 'views'],
    'barlow': ['barlow', 'twins'],
    'moco_v3': ['momentum', 'contrast', 'version', '3'],
    'ibot': ['image', 'bert', 'pre', 'training'],
    'beit': ['bert', 'pre', 'training', 'image', 'transformers'],
    'mae_cv': ['masked', 'autoencoder'],
  };
  const result: string[] = [...words];
  for (const word of words) {
    if (expansions[word]) {
      result.push(...expansions[word]);
    }
  }
  return result;
}

/**
 * 计算两个标题的相似度
 */
function calculateTitleSimilarity(query: string, target: string): number {
  if (!query || !target) return 0;

  const normalize = (s: string) =>
    s.toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 2);

  const queryWords = normalize(query);
  const targetWords = normalize(target);

  if (queryWords.length === 0 || targetWords.length === 0) return 0;

  // 扩展缩写词，使 "AI" 和 "Artificial Intelligence" 能互相匹配
  const expandedTargetWords = expandAbbreviations(targetWords);

  let matches = 0;
  for (const qw of queryWords) {
    for (const tw of expandedTargetWords) {
      if (tw === qw || tw.includes(qw) || qw.includes(tw)) {
        matches++;
        break;
      }
    }
  }

  return matches / Math.max(queryWords.length, targetWords.length);
}

/**
 * 检查作者是否匹配
 */
export function checkAuthorMatch(inputAuthor: string, returnedAuthors: string[]): boolean {
  if (!inputAuthor || inputAuthor === 'Unknown' || !returnedAuthors || returnedAuthors.length === 0) {
    return false;
  }

  const inputLower = inputAuthor.toLowerCase();
  const inputNames = inputLower.split(/[\s,;&]+/).filter(n => n.length > 0);

  const skipWords = new Set(['et', 'al', 'and', '&', 'dr', 'prof', 'mr', 'ms', 'jr', 'sr']);
  const filteredNames = inputNames.filter(n => !skipWords.has(n));

  if (filteredNames.length === 0) return false;

  const returnedLower = returnedAuthors.map(a => a.toLowerCase());

  let matchCount = 0;
  for (const rawName of filteredNames) {
    const name = rawName.replace(/\./g, '');
    if (name.length === 0) continue;

    let matched = false;
    for (const returned of returnedLower) {
      const retParts = returned.split(/\s+/);

      // 单字母只做首字母匹配，不做子串匹配（避免 'h' 匹配 'coeckelbergh' 末尾的 'h'）
      if (name.length === 1) {
        const firstChars = retParts.map(p => p.charAt(0));
        if (firstChars.includes(name)) {
          matched = true;
          break;
        }
      } else {
        // 多字母：完整包含匹配
        if (returned.includes(name) || name.includes(returned)) {
          matched = true;
          break;
        }

        for (const part of retParts) {
          if (part === name || part.includes(name) || name.includes(part)) {
            matched = true;
            break;
          }
        }
      }
      if (matched) break;
    }

    if (matched) matchCount++;
  }

  const required = Math.max(1, Math.ceil(filteredNames.length * 0.4));
  return matchCount >= required;
}

/**
 * 验证 DOI 格式
 */
function isValidDOI(doi: string): boolean {
  return /^10\.\d{4,}\/.+/.test(doi);
}

/**
 * 构建正确的 DOI URL
 */
function buildDOIUrl(doi: string): string | undefined {
  if (!isValidDOI(doi)) return undefined;
  return `https://doi.org/${doi}`;
}

/**
 * 分类 fetch 错误
 */
function classifyFetchError(error: unknown): { type: string; message: string } {
  if (error instanceof Error) {
    if (error.name === 'AbortError') {
      return { type: 'timeout', message: '请求超时（25秒）' };
    }
    return { type: 'network', message: '网络连接失败' };
  }
  return { type: 'unknown', message: 'Unknown error' };
}

/**
 * 通过 DOI 查询 OpenAlex
 */
export async function checkByDOI(doi: string): Promise<OpenAlexResult> {
  if (!doi || !isValidDOI(doi)) {
    return { exists: false };
  }

  try {
    const url = `https://api.openalex.org/works/doi:${encodeURIComponent(doi)}`;
    const response = await fetchWithTimeout(url, {}, 25000);

    if (response.status === 200) {
      const work = (await response.json()) as OpenAlexWork;
      const authors = (work.authorships || []).map(a => a.author.display_name);
      const venue = work.primary_location?.source?.display_name || work.host_venue?.display_name || '';

      return {
        exists: true,
        apiCallSuccess: true,
        errorType: 'none',
        doi: work.doi?.replace('https://doi.org/', '') || doi,
        realTitle: work.title || '',
        realAuthors: authors,
        realYear: String(work.publication_year || ''),
        venue,
        url: work.open_access?.oa_url || buildDOIUrl(doi),
        citationCount: work.cited_by_count || 0,
        titleSimilarity: 1,
        matchQuality: 'high',
      };
    }

    if (response.status === 404) {
      return { exists: false, apiCallSuccess: true, errorType: 'not_found' };
    }

    return { exists: false, apiCallSuccess: true, errorType: `http_${response.status}` };
  } catch (error) {
    const { type, message } = classifyFetchError(error);
    console.warn(`OpenAlex DOI API error [${type}]: ${message}`);
    return { exists: false, apiCallSuccess: false, errorType: type };
  }
}

/**
 * 通过标题查询 OpenAlex
 */
export async function checkByTitle(title: string): Promise<OpenAlexResult> {
  if (!title || title.length < 3) {
    return { exists: false, apiCallSuccess: false, errorType: 'invalid_input' };
  }

  try {
    const url = new URL('https://api.openalex.org/works');
    url.searchParams.set('title.search', title);
    url.searchParams.set('per_page', '10');

    const response = await fetchWithTimeout(url.toString(), {}, 30000);

    if (response.status === 200) {
      const data = (await response.json()) as OpenAlexResponse;
      const works = data.results || [];

      if (works.length === 0) {
        return { exists: false, apiCallSuccess: true, errorType: 'none' };
      }

      // 过滤掉标题为空的候选
      const validWorks = works.filter(w => w.title && w.title.trim().length >= 5);
      if (validWorks.length === 0) {
        return { exists: false, apiCallSuccess: true, errorType: 'invalid_response' };
      }

      const scoredWorks = validWorks.map(work => ({
        work,
        similarity: calculateTitleSimilarity(title, work.title || ''),
      }));

      scoredWorks.sort((a, b) => b.similarity - a.similarity);
      const best = scoredWorks[0];

      if (best.similarity >= 0.35) {
        const work = best.work;
        const authors = (work.authorships || []).map(a => a.author.display_name);
        const venue = work.primary_location?.source?.display_name || work.host_venue?.display_name || '';
        const doi = work.doi?.replace('https://doi.org/', '') || '';

        const matchQuality = best.similarity >= 0.7 ? 'high' : best.similarity >= 0.55 ? 'medium' : 'low';
        // 作者匹配在 checkByTitleAndAuthor 中处理，这里只看相似度
        const isGoodMatch = best.similarity >= 0.55;

        return {
          exists: isGoodMatch,
          apiCallSuccess: true,
          errorType: 'none',
          doi: doi || undefined,
          realTitle: work.title || '',
          realAuthors: authors,
          realYear: String(work.publication_year || ''),
          venue,
          url: work.open_access?.oa_url || (doi ? buildDOIUrl(doi) : undefined),
          citationCount: work.cited_by_count || 0,
          titleSimilarity: best.similarity,
          matchQuality,
        };
      }

      return { exists: false, apiCallSuccess: true, errorType: 'low_similarity' };
    }

    if (response.status === 404) {
      return { exists: false, apiCallSuccess: true, errorType: 'not_found' };
    }

    return { exists: false, apiCallSuccess: true, errorType: `http_${response.status}` };
  } catch (error) {
    const { type, message } = classifyFetchError(error);
    console.warn(`OpenAlex title API error [${type}]: ${message}`);
    return { exists: false, apiCallSuccess: false, errorType: type };
  }
}

/**
 * 通过标题+作者查询 OpenAlex
 */
export async function checkByTitleAndAuthor(title: string, author: string): Promise<OpenAlexResult> {
  const result = await checkByTitle(title);

  if (result.realAuthors && result.realAuthors.length > 0) {
    const authorMatch = checkAuthorMatch(author, result.realAuthors);
    result.authorMatch = authorMatch;

    if (authorMatch) {
      result.matchQuality = (result.titleSimilarity || 0) >= 0.7 ? 'high' : 'medium';
    } else {
      // 作者不匹配 → 尝试 DOI 二次验证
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

      // 降级为低匹配
      result.exists = false;
      result.errorType = 'low_similarity';
      result.matchQuality = 'low';
    }
  }

  return result;
}
