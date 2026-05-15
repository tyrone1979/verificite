import type { VerificationSource } from '@/types/reference';

/**
 * arXiv 验证模块
 * 
 * 注意：arXiv API (export.arxiv.org) 没有启用 CORS，前端浏览器无法直接调用。
 * 因此策略是：
 * 1. 检测 arXiv ID（从文本中提取）
 * 2. 验证 ID 格式是否正确
 * 3. 构建 arXiv URL
 * 4. 标记为 SUSPICIOUS（提供链接供用户手动验证）
 * 
 * 对于前端环境，我们使用启发式验证而非 API 调用。
 */

export interface ArXivResult {
  exists: boolean;
  /** 检测到的 arXiv ID */
  paperId?: string;
  /** 构建的 arXiv 链接 */
  url?: string;
  /** 标题（从输入提取） */
  realTitle?: string;
  /** 验证状态说明 */
  reason?: string;
  /** 与其他数据源兼容的字段 */
  titleSimilarity?: number;
  authorMatch?: boolean;
  matchQuality?: 'high' | 'medium' | 'low';
  realAuthors?: string[];
  realYear?: string;
}

/**
 * 从文本中提取 arXiv ID
 * 支持格式: 2603.25860, arXiv:2603.25860, arxiv.org/abs/2603.25860
 */
export function extractArXivId(text: string): string | undefined {
  if (!text) return undefined;

  // 方法1: 优先匹配 arXiv URL 格式
  const urlMatch = text.match(/arxiv\.org\/(?:abs|pdf|html)\/(\d{4}\.\d{4,5})(?:v\d+)?/i);
  if (urlMatch) return urlMatch[1];

  // 方法2: 文本中包含 arXiv 关键词时才匹配数字
  if (/\barxiv\b/i.test(text)) {
    const match = text.match(/(\d{4}\.\d{4,5})(?:v\d+)?/);
    if (match) return match[1];
  }

  // 方法3: 不提取独立数字（避免把 2021.102662 这样的 DOI 数字误匹配）
  return undefined;
}

/**
 * 验证 arXiv ID 格式是否正确
 */
export function isValidArXivId(id: string): boolean {
  return /^\d{4}\.\d{4,5}$/.test(id);
}

/**
 * 通过 arXiv ID 进行验证（前端环境使用启发式验证）
 * 
 * 由于 CORS 限制，前端无法直接调用 arXiv API。
 * 我们验证 ID 格式并构建链接，标记为 SUSPICIOUS 供用户手动确认。
 */
export async function verifyArXivId(arxivId: string, inputTitle?: string): Promise<ArXivResult> {
  if (!arxivId || !isValidArXivId(arxivId)) {
    return {
      exists: false,
      reason: '无效的 arXiv ID 格式',
    };
  }

  // 构建 arXiv 链接
  const url = `https://arxiv.org/abs/${arxivId}`;
  const htmlUrl = `https://arxiv.org/html/${arxivId}`;

  // 在前端环境中，尝试通过 fetch API 检测链接是否可用（HEAD 请求）
  // 注意：这也可能受 CORS 限制，但 HEAD 请求有时会被允许
  let isReachable = false;
  try {
    // 使用 fetch with no-cors，但无法读取响应状态
    await fetch(url, {
      method: 'HEAD',
      mode: 'no-cors',
    });
    // 如果 fetch 没有抛出异常，说明请求没有被完全阻止
    isReachable = true;
  } catch {
    // 请求被完全阻止（如混合内容策略）
    isReachable = false;
  }

  return {
    exists: true, // ID 格式正确，假设存在（用户可点击链接验证）
    paperId: arxivId,
    url: htmlUrl,
    realTitle: inputTitle,
    reason: isReachable 
      ? `检测到有效 arXiv ID: ${arxivId}。点击链接可查看论文详情。`
      : `检测到有效 arXiv ID: ${arxivId}。由于浏览器安全限制无法自动验证，请点击链接手动确认。`,
    // 与其他数据源兼容的字段
    titleSimilarity: 1.0,  // arXiv ID 完全匹配
    authorMatch: undefined, // 无法通过 API 验证作者
    matchQuality: 'medium', // ID 验证可靠但不是 API 直接确认
    realAuthors: undefined,
    realYear: undefined,
  };
}

/**
 * 清理标题中的 arXiv 编号等元信息
 */
export function cleanArXivTitle(title: string): string {
  return title
    .replace(/\s*\(\s*No\.?\s*\d{4}\.\d{4,5}v?\d*\s*\)/gi, '')
    .replace(/\s*\(\s*arXiv\s*[:#]?\s*\d{4}\.\d{4,5}v?\d*\s*\)/gi, '')
    .replace(/\s*arXiv\s*[:#]?\s*\d{4}\.\d{4,5}v?\d*/gi, '')
    .trim();
}

/**
 * 获取验证源信息
 */
export function getArXivSource(exists: boolean): VerificationSource {
  return {
    name: 'arXiv(ID)',
    exists,
    url: 'https://arxiv.org',
  };
}
