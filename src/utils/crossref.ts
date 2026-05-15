import axios from 'axios';
import type { VerificationSource } from '@/types/reference';
import { CONFIG } from '@/config';

const CROSSREF_API = 'https://api.crossref.org/works';

/**
 * CrossRef API 验证模块
 * 覆盖绝大多数有 DOI 的学术文献
 */

export interface CrossRefResult {
  exists: boolean;
  /** API 调用是否成功完成（即使未找到匹配） */
  apiCallSuccess?: boolean;
  /** 错误分类: 'network' | 'cors' | 'timeout' | 'http_error' | 'none' */
  errorType?: string;
  doi?: string;
  realTitle?: string;
  realAuthors?: string[];
  realJournal?: string;
  realYear?: string;
  url?: string;
  score?: number;
  titleSimilarity?: number;
  authorMatch?: boolean;
  matchQuality?: 'high' | 'medium' | 'low';
}

interface CrossRefAuthor {
  given?: string;
  family?: string;
}

interface CrossRefItem {
  DOI: string;
  title?: string[];
  author?: CrossRefAuthor[];
  'container-title'?: string[];
  score?: number;
  'published-print'?: { 'date-parts': number[][] };
  'published-online'?: { 'date-parts': number[][] };
  issued?: { 'date-parts': number[][] };
}

interface CrossRefResponse {
  message: {
    items: CrossRefItem[];
  };
}

interface CrossRefSingleResponse {
  message: CrossRefItem;
}

/**
 * 验证 DOI 格式是否正确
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
 * 计算两个标题的相似度 (0-1)
 */
export function calculateTitleSimilarity(query: string, target: string): number {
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
 * 检查作者是否匹配（支持首字母缩写格式，如 K. Hou ↔ Kaiyang Hou）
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
    // 去掉点号，如 "k." → "k", "hou" → "hou"
    const name = rawName.replace(/\./g, '');
    if (name.length === 0) continue;

    let matched = false;
    for (const returned of returnedLower) {
      const retParts = returned.split(/\s+/);

      // 检查1: 完整包含（surname匹配）
      // 单字母只做首字母匹配，不做子串匹配（避免 'h' 匹配 'coeckelbergh' 末尾的 'h'）
      if (name.length === 1) {
        // 单字母：只匹配首字母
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

        // 姓氏位置匹配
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

  // 要求至少40%的输入作者标识匹配（最少1个）
  const required = Math.max(1, Math.ceil(filteredNames.length * 0.4));
  return matchCount >= required;
}

/**
 * 验证返回的标题是否有效（过滤垃圾数据）
 */
function isValidReturnedTitle(title: string | undefined): boolean {
  if (!title) return false;
  const trimmed = title.trim();
  if (trimmed.length < 10) return false;
  const letterCount = (trimmed.match(/[a-zA-Z]/g) || []).length;
  if (letterCount < 3) return false;
  if (/^\d+[\/\-]\d+$/.test(trimmed)) return false;
  return true;
}

/**
 * 分类 axios 错误
 */
function classifyError(error: unknown): { type: string; message: string } {
  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED') {
      return { type: 'timeout', message: '请求超时' };
    }
    if (error.code === 'ERR_NETWORK' || !error.response) {
      return { type: 'network', message: '网络连接失败 - 可能是网络波动、浏览器扩展拦截或防火墙阻止' };
    }
    if (error.response?.status === 429) {
      return { type: 'rate_limit', message: '请求过于频繁(429)' };
    }
    if (error.response?.status >= 500) {
      return { type: 'server_error', message: `服务器错误(${error.response.status})` };
    }
    return { type: 'http_error', message: `HTTP ${error.response?.status || 'unknown'}` };
  }
  return { type: 'unknown', message: error instanceof Error ? error.message : 'Unknown error' };
}

/**
 * 通过标题查询 CrossRef
 */
export async function checkByTitle(title: string): Promise<CrossRefResult> {
  if (!title || title.length < 3) {
    return { exists: false, apiCallSuccess: false, errorType: 'invalid_input' };
  }

  try {
    const response = await axios.get<CrossRefResponse>(CROSSREF_API, {
      params: {
        'query.title': title,
        rows: 10,
        select: 'title,author,issued,DOI,container-title,score,published-print,published-online',
        mailto: CONFIG.EMAIL,
      },
      headers: {
        'User-Agent': CONFIG.USER_AGENT,
      },
      timeout: 15000,
    });

    if (response.status === 200 && response.data?.message?.items) {
      const items = response.data.message.items;

      if (items.length === 0) {
        return { exists: false, apiCallSuccess: true, errorType: 'none' };
      }

      // 计算每个候选的相似度，过滤掉标题为空的候选
      const scoredItems = items
        .filter(item => isValidReturnedTitle(item.title?.[0]))
        .map(item => ({
          item,
          similarity: calculateTitleSimilarity(title, item.title?.[0] || ''),
        }));

      if (scoredItems.length === 0) {
        return { exists: false, apiCallSuccess: true, errorType: 'invalid_response' };
      }

      // 按相似度排序
      scoredItems.sort((a, b) => b.similarity - a.similarity);

      // 取最佳匹配
      const best = scoredItems[0];
      const returnedTitle = best.item.title?.[0] || '';

      // 相似度阈值分层
      // >= 0.7: 高置信度匹配 (exists=true, matchQuality='high')
      // >= 0.55: 中等置信度匹配 (exists=true, matchQuality='medium') 需要作者匹配才可信
      // >= 0.35: 低置信度（返回结果但 exists=false，仅供参考）
      // < 0.35: 不匹配
      if (best.similarity >= 0.35) {
        const authors = (best.item.author || []).map((a: CrossRefAuthor) =>
          [a.given, a.family].filter(Boolean).join(' ')
        );

        // 验证 DOI 格式
        const doi = isValidDOI(best.item.DOI) ? best.item.DOI : undefined;
        const url = doi ? buildDOIUrl(doi) : undefined;

        // 相似度阈值判断（作者匹配在 checkByTitleAndAuthor 中处理）
        // >= 0.70: 高置信度直接匹配
        // >= 0.55: 中等置信度，需要后续作者匹配确认
        // >= 0.35: 低置信度，仅返回参考信息
        const isGoodMatch = best.similarity >= 0.55;
        const matchQuality = best.similarity >= 0.7 ? 'high' : best.similarity >= 0.55 ? 'medium' : 'low';

        return {
          exists: isGoodMatch,
          apiCallSuccess: true,
          errorType: 'none',
          doi,
          realTitle: returnedTitle,
          realAuthors: authors,
          realJournal: best.item['container-title']?.[0] || '',
          realYear: extractYear(best.item),
          url,
          score: best.item.score,
          titleSimilarity: best.similarity,
          matchQuality,
        };
      }

      // 找到了结果但相似度太低
      return { exists: false, apiCallSuccess: true, errorType: 'low_similarity' };
    }

    return { exists: false, apiCallSuccess: true, errorType: 'no_items' };
  } catch (error) {
    const { type, message } = classifyError(error);
    console.warn(`CrossRef API error [${type}]: ${message}`);
    return { exists: false, apiCallSuccess: false, errorType: type };
  }
}

/**
 * 通过标题+作者查询 CrossRef（更精确的匹配）
 */
export async function checkByTitleAndAuthor(title: string, author: string): Promise<CrossRefResult> {
  const result = await checkByTitle(title);

  if (result.realAuthors && result.realAuthors.length > 0) {
    const authorMatch = checkAuthorMatch(author, result.realAuthors);
    result.authorMatch = authorMatch;

    if (authorMatch) {
      // 作者匹配，保持 exists=true
      result.matchQuality = (result.titleSimilarity || 0) >= 0.7 ? 'high' : 'medium';
    } else {
      // 作者不匹配 → 尝试 DOI 二次验证确认是否误匹配
      if (result.doi && result.doi.length > 5) {
        try {
          const doiResult = await checkByDOI(result.doi);
          if (doiResult.exists && doiResult.realAuthors && doiResult.realAuthors.length > 0) {
            const doiAuthorMatch = checkAuthorMatch(author, doiResult.realAuthors);
            if (doiAuthorMatch) {
              // DOI 验证确认是真正的论文（如 BERT 标题搜索误匹配但 DOI 指向正确论文）
              result.authorMatch = true;
              result.matchQuality = 'high';
              result.titleSimilarity = 1.0;
              result.realTitle = doiResult.realTitle || result.realTitle;
              result.realAuthors = doiResult.realAuthors;
              result.realYear = doiResult.realYear || result.realYear;
              result.realJournal = doiResult.realJournal || result.realJournal;
              return result;
            }
          }
        } catch {
          // DOI 验证失败，继续降级
        }
      }

      // 作者不匹配且 DOI 验证失败 → 降级为低匹配
      result.exists = false;
      result.errorType = 'low_similarity';
      result.matchQuality = 'low';
    }
  }

  return result;
}

/**
 * 通过 DOI 查询 CrossRef
 */
export async function checkByDOI(doi: string): Promise<CrossRefResult> {
  if (!doi || !isValidDOI(doi)) {
    return { exists: false, apiCallSuccess: false, errorType: 'invalid_doi' };
  }

  try {
    const response = await axios.get<CrossRefSingleResponse>(`${CROSSREF_API}/${encodeURIComponent(doi)}`, {
      params: {
        mailto: CONFIG.EMAIL,
      },
      headers: {
        'User-Agent': CONFIG.USER_AGENT,
      },
      timeout: 15000,
    });

    if (response.status === 200 && response.data?.message) {
      const item = response.data.message;
      return {
        exists: true,
        apiCallSuccess: true,
        errorType: 'none',
        doi: item.DOI,
        realTitle: item.title?.[0] || '',
        realAuthors: (item.author || []).map((a: CrossRefAuthor) =>
          [a.given, a.family].filter(Boolean).join(' ')
        ),
        realJournal: item['container-title']?.[0] || '',
        realYear: extractYear(item),
        url: buildDOIUrl(item.DOI),
        score: 100,
        titleSimilarity: 1,
        matchQuality: 'high',
      };
    }

    return { exists: false, apiCallSuccess: true, errorType: 'not_found' };
  } catch (error) {
    // 404 = DOI 在 CrossRef 中未注册（论文可能太新）
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return { exists: false, apiCallSuccess: true, errorType: 'not_found' };
    }
    const { type, message } = classifyError(error);
    console.warn(`CrossRef DOI API error [${type}]: ${message}`);
    return { exists: false, apiCallSuccess: false, errorType: type };
  }
}

/**
 * 获取验证源信息
 */
export function getCrossRefSource(exists: boolean): VerificationSource {
  return {
    name: 'CrossRef',
    exists,
    url: 'https://crossref.org',
  };
}

/**
 * 从 CrossRef 条目中提取年份
 */
function extractYear(item: CrossRefItem): string {
  const publishedPrint = item['published-print']?.['date-parts'];
  if (publishedPrint?.[0]?.[0]) {
    return String(publishedPrint[0][0]);
  }

  const publishedOnline = item['published-online']?.['date-parts'];
  if (publishedOnline?.[0]?.[0]) {
    return String(publishedOnline[0][0]);
  }

  const issued = item.issued?.['date-parts'];
  if (issued?.[0]?.[0]) {
    return String(issued[0][0]);
  }

  return '';
}

/**
 * 批量检查标题
 */
export async function checkBatchByTitles(titles: string[]): Promise<Map<string, CrossRefResult>> {
  const results = new Map<string, CrossRefResult>();

  for (const title of titles) {
    const result = await checkByTitle(title);
    results.set(title, result);
    await new Promise(resolve => setTimeout(resolve, 300));
  }

  return results;
}

export { isValidDOI, buildDOIUrl };
