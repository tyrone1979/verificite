import type { Reference } from '@/types/reference';
import { validateFormat } from './formatValidator';
export { validateFormat, listSupportedFormats } from './formatValidator';
export type { FormatValidationResult, SupportedFormat } from './formatValidator';

/**
 * 参考文献解析器 - 支持多种引用格式
 * 包括: APA, MLA, IEEE, GB/T 7714 等格式
 */

// 生成唯一 ID
let idCounter = 0;
function generateId(): string {
  return `ref-${++idCounter}-${Date.now()}`;
}

/**
 * 清理标题中的常见元信息（如 arXiv 编号、版本号等）
 */
function cleanTitle(title: string): string {
  return title
    .replace(/\s*\(\s*No\.?\s*\d{4}\.\d{4,5}v?\d*\s*\)/gi, '')
    .replace(/\s*\(\s*arXiv\s*[:#]?\s*\d{4}\.\d{4,5}v?\d*\s*\)/gi, '')
    .replace(/\s*arXiv\s*[:#]?\s*\d{4}\.\d{4,5}v?\d*/gi, '')
    // 去除 GB/T 7714 文献类型标识符 [J]、[M]、[C]、[N]、[R]、[D]、[S]、[P]、[G]、[Z]
    .replace(/\s*\[[JMCNRDSPGZ]\]\s*$/, '')
    .trim();
}

/**
 * 从常见出版商 URL 中提取 DOI
 * 例如: nature.com/articles/XXX → 10.1038/XXX
 */
function extractDOIFromUrl(text: string): string | undefined {
  // 直接匹配 DOI 链接 (doi.org/10.xxxx)
  const doiOrgMatch = text.match(/doi\.org\/(10\.\d{4,}\/[^\s,;)]+)/i);
  if (doiOrgMatch) return doiOrgMatch[1];

  // Nature 文章: nature.com/articles/10.1038/xxx 或 nature.com/articles/xxx → 10.1038/xxx
  const natureMatch = text.match(/nature\.com\/articles\/(10\.\d{4,}\/[^\s,;)]+)/i);
  if (natureMatch) return natureMatch[1];
  // 简写形式: nature.com/articles/s41746-026-02630-5 → 10.1038/s41746-026-02630-5
  const natureShortMatch = text.match(/nature\.com\/articles\/([a-z]?\d[\w\-]+)/i);
  if (natureShortMatch && !natureShortMatch[1].startsWith('10.')) {
    return `10.1038/${natureShortMatch[1]}`;
  }

  // Science: science.org/doi/10.1126/xxx
  const scienceMatch = text.match(/science\.org\/doi\/(10\.\d{4,}\/[^\s,;)]+)/i);
  if (scienceMatch) return scienceMatch[1];

  // PLOS: journals.plos.org/.../article?id=10.1371/xxx
  const plosMatch = text.match(/plos\.org\/.*[?&]id=(10\.\d{4,}\/[^\s,;)]+)/i);
  if (plosMatch) return plosMatch[1];

  // Wiley: onlinelibrary.wiley.com/doi/10.1002/xxx 或 /doi/abs/10.xxx
  const wileyMatch = text.match(/wiley\.com\/doi(?:\/abs)?\/(10\.\d{4,}\/[^\s,;)]+)/i);
  if (wileyMatch) return wileyMatch[1];

  // Springer: link.springer.com/article/10.1007/xxx
  const springerMatch = text.match(/springer\.com\/article\/(10\.\d{4,}\/[^\s,;)]+)/i);
  if (springerMatch) return springerMatch[1];

  // Springer 章节: link.springer.com/chapter/10.1007/xxx
  const springerChapterMatch = text.match(/springer\.com\/chapter\/(10\.\d{4,}\/[^\s,;)]+)/i);
  if (springerChapterMatch) return springerChapterMatch[1];

  // ACM: dl.acm.org/doi/10.1145/xxx
  const acmMatch = text.match(/dl\.acm\.org\/doi\/(10\.\d{4,}\/[^\s,;)]+)/i);
  if (acmMatch) return acmMatch[1];

  // IEEE Xplore: ieeexplore.ieee.org/document/xxx (通常有 DOI 链接)
  // 如果 URL 中包含 DOI
  const ieeeDoiMatch = text.match(/ieee\.org.*doi\/(10\.\d{4,}\/[^\s,;)]+)/i);
  if (ieeeDoiMatch) return ieeeDoiMatch[1];

  // ScienceDirect / Elsevier: sciencedirect.com/science/article/pii/xxx 或 article/doi/10.xxx
  const elsevierMatch = text.match(/sciencedirect\.com\/science\/article\/doi\/(10\.\d{4,}\/[^\s,;)]+)/i);
  if (elsevierMatch) return elsevierMatch[1];

  // Cell 文章: cell.com/xxx/fulltext/xxx → 10.1016/xxx
  const cellMatch = text.match(/cell\.com\/(?:cell|neuron|immuni|molecular-cell|cell-stem-cell|cell-metabolism|cancer-cell|chemistry-biology|structure|current-biology|biochemical-pharmacology|trends)\/fulltext\/(10\.\d{4,}\/[^\s,;)]+)/i);
  if (cellMatch) return cellMatch[1];
  // 简写形式
  const cellShortMatch = text.match(/cell\.com\/[^/]+\/fulltext\/([Ss]?\d[\w\-]+(?:\([\d\-]+\))?)/i);
  if (cellShortMatch && !cellShortMatch[1].startsWith('10.')) {
    // Cell Press DOI 前缀通常是 10.1016
    return `10.1016/${cellShortMatch[1]}`;
  }

  // PNAS: pnas.org/doi/10.1073/xxx
  const pnasMatch = text.match(/pnas\.org\/doi\/(10\.\d{4,}\/[^\s,;)]+)/i);
  if (pnasMatch) return pnasMatch[1];

  // PubMed Central: ncbi.nlm.nih.gov/pmc/articles/PMCxxx
  // (PMC 没有直接 DOI，但有 PMID)

  // BMJ: bmj.com/content/xxx → 10.1136/xxx
  const bmjMatch = text.match(/bmj\.com\/content\/(10\.\d{4,}\/[^\s,;)]+)/i);
  if (bmjMatch) return bmjMatch[1];

  // JAMA: jamanetwork.com/journals/xxx/fullarticle/xxx
  const jamaMatch = text.match(/jamanetwork\.com\/.*fullarticle\/(\d+)/i);
  if (jamaMatch) {
    // JAMA 文章通常有 DOI 10.1001/jama.YYYY.xxxxx
    // 无法直接从 URL 推断，返回 undefined
  }

  // PMLR (Proceedings of Machine Learning Research): proceedings.mlr.press/vxx/xxx.html
  // 通常 DOI 是 10.48550/arXiv.xxx 或没有 DOI

  // NeurIPS / ICML proceedings (via mlr.press): proceedings.mlr.press/vxx/xxx.html
  const pmlrMatch = text.match(/proceedings\.mlr\.press\/v\d+\/([^/\s.]+)/i);
  if (pmlrMatch) {
    // PMLR 通常没有标准 DOI，但可能有 arXiv
  }

  return undefined;
}

/**
 * 解析 LLM 输出文本，提取所有参考文献
 */
/**
 * 解析文本，提取所有参考文献
 * @param text 包含参考文献的文本
 * @param skipValidation 是否跳过格式校验（默认 false，会先做格式校验）
 * @returns 解析出的参考文献列表（格式校验失败时返回空数组）
 */
export function extractReferences(text: string, skipValidation = false): Reference[] {
  if (!text || typeof text !== 'string') {
    return [];
  }

  // 先做格式校验
  if (!skipValidation) {
    const formatResult = validateFormat(text);
    if (!formatResult.valid) {
      // 格式校验失败，返回空数组
      // 错误信息可以通过 validateFormat(text) 单独获取
      return [];
    }
  }

  const references: Reference[] = [];
  const seenContents = new Set<string>(); // 基于完整内容去重（防止同一条目被多个模式匹配）

  // 1. 解析 APA 格式: Author, A. A. (Year). Title. Journal, Vol(Issue), pages.
  const apaPattern = /([A-Z][a-zA-Z\-\s',]+(?:et\s+al\.?)?)\s*\((\d{4}[a-z]?)\)\.\s*([^./]+)\.?\s*([^.,]+)(?:,\s*(\d+))?(?:\s*\((\d+)\))?(?:,\s*([\d\-–]+))?/g;

  // 3. 解析 MLA 格式: Author. "Title." Journal, vol., no., year, pp.
  const mlaPattern = /([A-Z][a-zA-Z\-\s',]+)\.\s*"([^"]+)"\.?\s*([^.,]+)(?:,\s*(?:vol\.\s*)?(\d+))?(?:,\s*(?:no\.\s*)?(\d+))?(?:,\s*(\d{4}))?/gi;

  // 4. 解析 GB/T 7714 格式: [序号] 作者. 题目[J]. 期刊, 年, 卷(期): 页码.
  const gbPattern = /\[(\d+)\]\s*([\u4e00-\u9fa5a-zA-Z\s,．]+)\.\s*([^\[\].]+)[J M C D]\.\s*([^,，]+)[,，]\s*(\d{4})(?:[,，]\s*(\d+)(?:\((\d+)\))?(?::\s*([\d\-–]+))?)?/g;

  // 5. 解析 IEEE 格式: [1] A. Author, "Title," Journal, vol. X, no. Y, pp. Z, Year.
  const ieeePattern = /\[(\d+)\]\s*([A-Z]\.\s*[A-Za-z\-\s',]+(?:,\s*(?:and\s+)?[A-Z]\.\s*[A-Za-z\-\s',]+)*)[,\.]?\s*"([^"]+)"[,\.]?\s*([^,]+)[,\.]?\s*(?:vol\.\s*(\d+))?(?:[,\.]?\s*no\.\s*(\d+))?(?:[,\.]?\s*pp\.\s*([\d\-–]+))?(?:[,\.]?\s*(\d{4}))?/g;

  // 6. 解析数字标号格式: 1. Author. Title. Journal. Year.
  const numberedPattern = /^\s*(\d+)[.\)]\s+([A-Z][a-zA-Z\s',．]+(?:,\s*(?:and\s+)?[A-Z][a-zA-Z\s',．]+)*)[.\s]*([^./]+)[./\s]*([^,，./]+)(?:[,，/]\s*(\d{4}))?(?:[,，;]\s*(\d+)(?:\s*\((\d+)\))?(?::\s*([\d\-–]+))?)?/gm;

  // 7. 解析简单作者(年份)格式
  const simplePattern = /([A-Z][a-z]+(?:\s+(?:and|&)\s+[A-Z][a-z]+)?(?:\s+et\s+al\.?)?)\s*\((\d{4})\)\.\s*([^.]+)\.\s*([^.]+)/g;

  // 尝试各种模式匹配
  const patterns = [
    { name: 'ieee', pattern: ieeePattern },
    { name: 'numbered', pattern: numberedPattern },
    { name: 'gb', pattern: gbPattern },
    { name: 'apa', pattern: apaPattern },
    { name: 'mla', pattern: mlaPattern },
    { name: 'simple', pattern: simplePattern },
  ];

  // 先尝试按行分割，识别完整的参考文献条目
  const lines = text.split('\n');
  const refBlocks: string[] = [];
  let currentBlock = '';

  for (const line of lines) {
    const trimmedLine = line.trim();

    // 检查是否是新条目的开始
    // 使用 \p{L} (Unicode Letter) 支持带变音符号的字母如 Ö, é, ñ
    const isNewEntry =
      /^\s*\[\d+\]/.test(trimmedLine) ||                           // [1] IEEE/GB格式
      /^\s*\d+[.\)]\s+/.test(trimmedLine) ||                       // 1. 数字标号格式
      /^\s*\d+\s*\.\s*\p{L}/u.test(trimmedLine) ||
      /^\s*\p{L}[\p{L}\-']+/u.test(trimmedLine) && trimmedLine.includes('(') && /\d{4}/.test(trimmedLine) ||  // APA (Year)
      /^\s*\p{L}(?:\.\s+\p{L}|\.\s*\p{L})/u.test(trimmedLine) ||  // S. C. Nardone 首字母缩写
      /^\s*\p{L}[\p{L}\-']*\s+\p{L}[\p{L}\-']*(?:,\s+\p{L}[\p{L}\-']*\s+\p{L}[\p{L}\-']*)*\s+et\s+al\.?/iu.test(trimmedLine) ||  // Vancouver: Akbik A, Bergmann T et al.
      /^\s*\p{L}[\p{L}\-']*\s+\p{L}[\p{L}\-']*,\s+\p{L}[\p{L}\-']*\s+\p{L}/iu.test(trimmedLine) ||  // Vancouver: Cohen KB, Hunter LE
      /^\s*\p{L}[\p{L}\-']*(?:\s+\p{L}[\p{L}\-']*)?\.\s+\p{L}[^\n]{5,}/iu.test(trimmedLine);  // Vancouver: Dify. Title / Author. Title

    if (isNewEntry && currentBlock) {
      refBlocks.push(currentBlock.trim());
      currentBlock = trimmedLine;
    } else if (trimmedLine) {
      currentBlock += ' ' + trimmedLine;
    }
  }

  if (currentBlock) {
    refBlocks.push(currentBlock.trim());
  }

  // 对每个块尝试解析（block-based 解析保留所有条目，包括重复）
  for (const block of refBlocks) {
    const ref = parseReferenceBlock(block);
    if (ref) {
      references.push(ref);
    }
  }

  // 如果没有找到任何参考文献，尝试在整段文本中搜索
  if (references.length === 0) {
    for (const { pattern } of patterns) {
      let match;
      // 创建新的正则实例，避免 lastIndex 问题
      const regex = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g');

      while ((match = regex.exec(text)) !== null) {
        const ref = createReferenceFromMatch(match);
        if (ref) {
          // 基于完整内容去重（防止同一条目被多个模式匹配）
          const contentKey = ref.rawText.toLowerCase().replace(/\s+/g, ' ').trim();
          if (!seenContents.has(contentKey)) {
            seenContents.add(contentKey);
            references.push(ref);
          }
        }
      }
    }
  }

  return references;
}

/**
 * 解析单个参考文献块
 */
function parseReferenceBlock(block: string): Reference | null {
  block = block.trim();
  if (!block || block.length < 10) return null;

  // 移除开头的序号标记
  block = block.replace(/^\s*\[?\d+\]?\s*[.\]]?\s*/, '');

  // 尝试提取作者（支持 K. Hou 首字母缩写格式，也支持 & 分隔符）
  let author = 'Unknown';
  // 先用旧正则提取，然后通过多轮后处理截断标题词
  const authorMatch = block.match(/^([\p{L}][\p{L}\-\.\s',．&]*(?:,\s*(?:and\s+|&\s*)?[\p{L}][\p{L}\-\.\s',．&]*)*)/u);
  if (authorMatch) {
    author = authorMatch[1].trim().replace(/[,.]$/, '');

    // 如果匹配结果中包含 "et al"，截断到 "et al." 为止
    const etAlMatch = author.match(/^(.*?et\s+al\.?)/i);
    if (etAlMatch && etAlMatch[1].length < author.length) {
      author = etAlMatch[1].trim().replace(/\.$/, '');
    }

    // 后处理截断1：关键词截断（URL、期刊名等非作者内容）
    const nonAuthorKeywords = ['https://', 'http://', 'doi.org', 'journal', 'proceedings', 'conference', 'peer-reviewed', 'published', 'available'];
    for (const keyword of nonAuthorKeywords) {
      const idx = author.toLowerCase().indexOf(keyword);
      if (idx > 0) {
        author = author.substring(0, idx).trim().replace(/[,.]$/, '');
        break;
      }
    }

    // 后处理截断2：如果作者过长（>50字符），按逗号分割检查每段
    if (author.length > 50) {
      const commaParts = author.split(',').map(p => p.trim());
      if (commaParts.length > 2) {
        for (let i = 0; i < commaParts.length; i++) {
          const partLower = commaParts[i].toLowerCase();
          if (['peer', 'reviewed', 'journal', 'publishes', 'article', 'written', 'available', 'chatgpt', 'machine', 'learning'].some(w => partLower.includes(w))) {
            author = commaParts.slice(0, i).join(', ').trim().replace(/[,.]$/, '');
            break;
          }
        }
      }
    }

    // 后处理截断3：常见标题词直接截断
    const titleWords = ['Peer-reviewed', 'ChatGPT', 'Machine learning', 'GPU-accelerated', 'Neural', 'EPICEAg', 'Deep learning'];
    for (const word of titleWords) {
      const idx = author.indexOf(word);
      if (idx > 0) {
        author = author.substring(0, idx).trim().replace(/[,.]$/, '');
        break;
      }
    }

    // 后处理截断5：Vancouver 格式 — 检测 "Initial. TitleWord" 截断标题词
    // 限制在 et al 之前的作者区域内（或前60字符），避免误匹配标题中的 "R. Detection" 等
    const etAlIdx5 = author.search(/\bet\s+al\b/i);
    const regionEnd = etAlIdx5 > 0 ? etAlIdx5 : Math.min(author.length, 60);
    const authorRegion5 = author.substring(0, regionEnd);
    // 策略1: 检测 "Author. SameWord" 重复（如 "Dify. Dify:", "Flowise. Flowise"）
    const dupMatch5 = authorRegion5.match(/(\b\p{L}[\p{L}\-']*)\.\s+\1\b/u);
    if (dupMatch5 && dupMatch5.index !== undefined) {
      author = author.substring(0, dupMatch5.index + dupMatch5[1].length + 1).trim();
    } else if (authorRegion5.length > 20) {
      // 策略2: 从后往前找 "Initial. TitleWord"，TitleWord > 5 字符 或 block 中含冒号
      const vanMatches5 = [...authorRegion5.matchAll(/\b([A-Z][a-zA-Z]{0,20})\.\s+([A-Z][a-zA-Z]{2,})/gu)];
      for (let i = vanMatches5.length - 1; i >= 0; i--) {
        const m = vanMatches5[i];
        if (/^(et|al)$/i.test(m[1])) continue;
        const restOfString5 = block.substring((m.index ?? 0) + m[0].length);
        const isTitleWord5 = m[2].length >= 5 || (m[2].length > 2 && restOfString5.includes(':'));
        if (isTitleWord5 && (m.index ?? 0) > 0) {
          author = author.substring(0, (m.index ?? 0) + m[1].length + 1).trim();
          break;
        }
      }
    }
    // 去掉 Vancouver 截断可能留下的末尾点号
    author = author.replace(/\.$/, '');

    // 后处理截断4：GB/T 7714 中文格式 — 按句号分割，取第一段作者
    // 中文格式：作者. 题目[J]. 期刊... — 第一个句号后是标题
    if (!author && /[\u4e00-\u9fa5]/.test(block)) {
      const cnAuthorMatch = block.match(/^([\u4e00-\u9fa5][\u4e00-\u9fa5\w\-\.\s\',．&]*?)\./);
      if (cnAuthorMatch) {
        author = cnAuthorMatch[1].trim();
      }
    }
    // 如果作者过长且包含中文标题，按句号截断
    if (/[\u4e00-\u9fa5]/.test(author) && author.length > 20) {
      const periodIdx = author.indexOf('.');
      if (periodIdx > 3) {
        author = author.substring(0, periodIdx).trim().replace(/[,.]$/, '');
      }
    }
  }

  // 尝试提取年份
  let year = '';
  const yearMatch = block.match(/\((\d{4}[a-z]?)\)|[,\s](\d{4})[,\.\s]/);
  if (yearMatch) {
    year = (yearMatch[1] || yearMatch[2] || '').replace(/[,\.\s]/g, '');
  }

  // 尝试提取标题（在作者和期刊之间的部分）
  let title = '';
  const titlePatterns = [
    /"([^"]+)"/,           // 标准双引号 "..."
    /\u201c([^\u201c\u201d]+)\u201d/, // 智能引号 "..."
    /\u2018([^\u2018\u2019]+)\u2019/, // 单引号 '...'
    /\)\s*\.\s*([^.]+)/,    // 括号后的标题
  ];

  for (const pattern of titlePatterns) {
    const match = block.match(pattern);
    if (match && match[1] && match[1].length > 5) {
      let candidate = match[1].trim();
      // 过滤掉纯年份的误匹配（如 (2026)、2026.）
      if (/^\(\d{4}[a-z]?(?:,\s*[^)]+)?\)$/.test(candidate) || /^\d{4}[a-z]?[.,]?$/.test(candidate)) {
        continue;
      }
      // 过滤掉 URL/DOI 片段（如 "https://doi" 从 (4). https://doi.org... 中误匹配）
      if (/^https?:\/\//i.test(candidate) || /^doi/i.test(candidate)) {
        continue;
      }
      // 去掉尾部的逗号（IEEE 格式标题以逗号结尾）
      candidate = candidate.replace(/,$/, '');
      title = candidate;
      break;
    }
  }

  // 如果还没找到标题，尝试其他方式
  if (!title) {
    // 移除作者部分
    let afterAuthor = block.replace(author, '').trim().replace(/^[,.\s)/]+/, '');
    // 去掉开头的年份如 (2026), (2026, March), 2026.
    afterAuthor = afterAuthor.replace(/^\(\d{4}[a-z]?(?:,\s*[^)]+)?\)[.\s]*/, '');
    afterAuthor = afterAuthor.replace(/^\d{4}[a-z]?[.\s]*/, '');
    // 去掉期刊名后的年份+卷期（如 "... ACM Comput Surv 2015;47(4). https://doi.org/..."）
    afterAuthor = afterAuthor.replace(/\s+(?:19|20)\d{2}[a-z]?\b\s*[;:,]\s*\d+.*/g, '');
    // 去掉开头的引号（标准引号 + 智能引号 + 单引号）
    afterAuthor = afterAuthor.replace(/^["'“”‘’]/, '');
    // 取第一段作为标题（按句号分割，但保护 X.X 版本号如 PubTator 3.0）
    const protectedAuthor = afterAuthor.replace(/(\d)\.(\d)/g, '$1\x00$2');
    const parts = protectedAuthor.split(/[.]/).filter(p => p.trim().length > 5).map(p => p.replace(/\x00/g, '.'));
    if (parts.length > 0) {
      title = parts[0].trim();
      // 如果标题中包含 "," 且长度>30，检查逗号后是否像期刊名（含年份/卷期）
      const commaIdx = title.indexOf(',');
      if (commaIdx > 10 && title.length > 30) {
        const afterComma = title.substring(commaIdx + 1).trim();
        // 只有逗号后包含年份、卷号、页码等期刊特征时才截断
        const isJournalLike = /\b(?:19|20)\d{2}\b|(?:vol\.?|volume|no\.?|issue|pp\.?|pages?)\s*\d+/i.test(afterComma);
        if (isJournalLike) {
          title = title.substring(0, commaIdx).trim();
        }
        // 否则保留完整标题（逗号是标题的一部分）
      }
    }
  }

  // 尝试提取期刊/会议名称
  let journal = '';
  const journalPatterns = [
    /[“"']([^"']+)["']\s*[,.]?\s*([A-Z][^,]+)(?:,\s*\d)/,
    /[.\s]([A-Z][A-Za-z\s&]+)(?:,\s*(?:vol\.?\s*)?\d)/,
    /[,\.\s]([A-Z][A-Za-z\s]+Journal|Journal\s+of\s+[A-Za-z\s]+)/,
    // 会议论文格式: "In Proceedings of ... (CONF YYYY)" 或 "In Conference Name (CONF YYYY)"
    /\bIn\s+([A-Z][A-Za-z\s]+Conference\s+(?:on\s+)?[A-Za-z\s]+(?:\([^)]*\))?)/i,
    // 会议论文格式: "In The Xth International Conference on ... (CONF YYYY)"
    /\bIn\s+(The\s+(?:First|Second|Third|Fourth|Fifth|Sixth|Seventh|Eighth|Ninth|Tenth|[\d]+(?:st|nd|rd|th)?)\s+International\s+Conference\s+(?:on\s+)?[A-Za-z\s]+(?:\([^)]*\))?)/i,
    // 会议简称格式: "In Conference Name (ICLR 2026)"
    /\bIn\s+([A-Z][A-Za-z\s]+(?:\([A-Z]{2,}\s+\d{4}\)))/,
    // 会议简称格式: "In ICLR 2026"
    /\bIn\s+([A-Z]{2,}\s+\d{4})/,
  ];

  for (const pattern of journalPatterns) {
    const match = block.match(pattern);
    if (match && match[1] && match[1].length > 5) {
      journal = match[1].trim().replace(/[,.]$/, '');
      break;
    }
  }

  // 如果没从正则匹配到，但文本中有 "In " 后跟大写词，可能是会议名
  if (!journal) {
    const inMatch = block.match(/\bIn\s+([A-Z][A-Za-z\s&\-]+(?:Conference|Proceedings|Workshop|Symposium))/i);
    if (inMatch && inMatch[1].length > 10) {
      journal = inMatch[1].trim();
    }
  }

  // 尝试提取 DOI（直接匹配 + 从 URL 推断）
  let doi = '';
  const doiMatch = block.match(/(10\.\d{4,}\/[^\s,;]+)/);
  if (doiMatch) {
    doi = doiMatch[1];
  }
  // 如果没有直接匹配到 DOI，尝试从出版商 URL 中提取
  if (!doi) {
    doi = extractDOIFromUrl(block) || '';
  }

  // 尝试提取卷号和页码
  let volume = '';
  let pages = '';
  const volMatch = block.match(/(?:vol\.?\s*|Volume\s*)(\d+)/i);
  if (volMatch) volume = volMatch[1];

  const pageMatch = block.match(/(?:pp\.?\s*|pages?\s*)([\d\-–]+)/i);
  if (pageMatch) pages = pageMatch[1];

  // 清理标题中的 arXiv 编号等元信息
  title = cleanTitle(title);

  // 如果没有找到足够的信息，返回 null
  if (!title || title.length < 3) return null;

  return {
    id: generateId(),
    author: author || 'Unknown',
    year: year || '',
    title: title,
    journal: journal || undefined,
    volume: volume || undefined,
    pages: pages || undefined,
    doi: doi || undefined,
    rawText: block,
  };
}

/**
 * 从正则匹配结果创建 Reference 对象
 */
function createReferenceFromMatch(match: RegExpExecArray): Reference | null {
  // 根据匹配结果的组数和内容判断格式类型
  const groups = match.filter((g, i) => i > 0 && g); // 过滤掉 undefined 和完整匹配

  if (groups.length < 2) return null;

  let author = groups[0] || 'Unknown';
  let year = '';
  let title = '';
  let journal = '';
  let volume = '';
  let pages = '';

  // 尝试从各组中提取信息
  for (const group of groups) {
    const str = group.toString().trim();

    // 判断是否为年份
    if (/^\d{4}[a-z]?$/.test(str) && !year) {
      year = str;
      continue;
    }

    // 判断是否为卷号
    if (/^\d+$/.test(str) && str.length <= 4 && !volume) {
      volume = str;
      continue;
    }

    // 判断是否为页码
    if (/^[\d\-–]+$/.test(str) && str.length >= 2 && !pages) {
      pages = str;
      continue;
    }

    // 判断是否为作者（包含大写字母开头，可能包含逗号）
    if (/^[A-Z][a-zA-Z\-\s',．]+$/.test(str) && str.length > 3 && !title) {
      if (author === 'Unknown') {
        author = str;
      } else if (!journal && str.length > 5) {
        journal = str;
      }
      continue;
    }

    // 其他情况可能是标题或期刊
    if (str.length > 5) {
      if (!title && str.length > 10) {
        title = str;
      } else if (!journal && str.length > 3) {
        journal = str;
      }
    }
  }

  // 清理标题
  title = cleanTitle(title);

  // 提取 DOI
  let doi = '';
  const doiMatch = match[0].match(/(10\.\d{4,}\/[^\s,;]+)/);
  if (doiMatch) doi = doiMatch[1];

  if (!title || title.length < 5) return null;

  return {
    id: generateId(),
    author: author.replace(/[,.]$/, ''),
    year,
    title: title.replace(/[,.]$/, ''),
    journal: journal || undefined,
    volume: volume || undefined,
    pages: pages || undefined,
    doi: doi || undefined,
    rawText: match[0],
  };
}

/**
 * 清理重置 ID 计数器（用于测试）
 */
export function resetParser(): void {
  idCounter = 0;
}

/**
 * 快速提取可能的参考文献行
 */
export function extractPossibleReferences(text: string): string[] {
  const lines = text.split('\n');
  const possibleRefs: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (
      trimmed.length > 15 &&
      (trimmed.match(/^\[?\d+\]?/) ||
        trimmed.match(/\(\d{4}\)/) ||
        trimmed.match(/doi:|DOI:/i) ||
        trimmed.match(/Journal|Proceedings|Conference/i))
    ) {
      possibleRefs.push(trimmed);
    }
  }

  return possibleRefs;
}
