/**
 * 参考文献格式校验器
 *
 * 在解析之前先检测输入文本是否符合已知的参考文献格式。
 * 如果不符合任何已知格式，返回明确的错误信息，不再继续解析。
 */

export type SupportedFormat =
  | 'apa'
  | 'mla'
  | 'ieee'
  | 'gb-t-7714'
  | 'numbered'
  | 'vancouver'
  | 'nature'
  | 'springer'
  | 'ieee-xplore'
  | 'acm'
  | 'generic';

export interface FormatValidationResult {
  /** 是否通过格式校验 */
  valid: boolean;
  /** 检测到的格式类型列表 */
  detectedFormats: SupportedFormat[];
  /** 错误信息（valid=false 时有效） */
  error?: string;
  /** 格式描述（用于展示给用户） */
  formatDescription?: string;
}

/**
 * 已知格式的特征正则
 */
const FORMAT_SIGNATURES: { format: SupportedFormat; name: string; patterns: RegExp[]; minScore: number }[] = [
  {
    format: 'ieee',
    name: 'IEEE 格式',
    patterns: [
      /^\[\d+\]\s+[A-Z]\./m,                          // [1] A. Author
      /^\[\d+\]\s+[A-Z][a-z]+,\s*"[^"]+"/m,           // [1] Author, "Title"
      /^\[\d+\]\s+[A-Z][a-z]+.*vol\.\s*\d+/m,        // [1] Author... vol. 1
    ],
    minScore: 1,
  },
  {
    format: 'numbered',
    name: '数字标号格式',
    patterns: [
      /^\s*\d+[.\)]\s+[A-Z][a-z]+,\s+[A-Z]/m,        // 1. Author, A.
      /^\s*\d+[.\)]\s+[A-Z]\./m,                       // 1. A. Author
      /^\s*\d+[.\)]\s+[A-Z][a-z]+.*\(\d{4}\)/m,       // 1. Author (2024)
    ],
    minScore: 1,
  },
  {
    format: 'apa',
    name: 'APA 格式',
    patterns: [
      /[A-Z][a-z]+,\s+[A-Z]\.\s*\(\d{4}[a-z]?\)/,     // Author, A. (2024)
      /[A-Z][a-z]+,\s+[A-Z]\.\s*[,;&]/,               // Author, A., & Author, B.
      /\(\d{4}[a-z]?\)\.\s*[A-Z][^./]+\./,             // (2024). Title.
    ],
    minScore: 1,
  },
  {
    format: 'mla',
    name: 'MLA 格式',
    patterns: [
      /[A-Z][a-z]+\.\s*"[^"]+"\.?\s*[A-Z][a-z]+/i,    // Author. "Title." Journal
      /"[^"]+"\.\s*[A-Z][a-z]+/i,                       // "Title." Journal
    ],
    minScore: 1,
  },
  {
    format: 'gb-t-7714',
    name: 'GB/T 7714 格式',
    patterns: [
      /^\s*\[\d+\]\s*[\u4e00-\u9fa5]+/m,              // [1] 中文作者
      /^\s*\[\d+\]\s*[A-Z][a-z]+[^.]*[JMC]\./m,      // [1] Author. Title[J].
    ],
    minScore: 1,
  },
  {
    format: 'vancouver',
    name: 'Vancouver / NLM 格式',
    patterns: [
      /^[\p{L}][\p{L}\-']*\s+[\p{L}][\p{L}\-']*,\s+[\p{L}][\p{L}\-']+/um,     // Akbik A, Bergmann T
      /^[\p{L}][\p{L}\-']*\s+[\p{L}][\p{L}\-']*\set\sal\.?\s+[\p{L}]/ium,  // Author A et al. Title
      /[\p{L}][\p{L}\-']*\s+[\p{L}]\.?\s*\.\s*[\p{L}].*\d{4};\d+\(\d*\):/um, // ... Year;vol(issue):
      /[\p{L}][\p{L}\-']*\s+[\p{L}]\.?\s*\.\s*[\p{L}].*\d{4};\d+:/um,         // ... Year;vol:
    ],
    minScore: 1,
  },
  {
    format: 'nature',
    name: 'Nature 格式',
    patterns: [
      /[A-Z][a-z]+,\s+[A-Z]\.\s*[A-Z]\..*Nature/i,    // Author, A. B. ... Nature
    ],
    minScore: 1,
  },
  {
    format: 'springer',
    name: 'Springer 格式',
    patterns: [
      /[A-Z][a-z]+,\s+[A-Z]\.\s*[A-Z]\..*Springer/i,  // Author, A. B. ... Springer
    ],
    minScore: 1,
  },
  {
    format: 'ieee-xplore',
    name: 'IEEE Xplore 格式',
    patterns: [
      /[A-Z][a-z]+,\s+[A-Z]\.\s*[A-Z]\..*IEEE/i,      // Author, A. B. ... IEEE
    ],
    minScore: 1,
  },
  {
    format: 'acm',
    name: 'ACM 格式',
    patterns: [
      /[A-Z][a-z]+,\s+[A-Z]\.\s*[A-Z]\..*ACM/i,       // Author, A. B. ... ACM
    ],
    minScore: 1,
  },
];

/**
 * 通用参考文献格式特征（最宽松的检测）
 * 用于匹配不完全符合上述标准格式但明显是参考文献的内容
 */
const GENERIC_SIGNATURES: RegExp[] = [
  // 作者名 + 年份 (APA style)
  /[A-Z][a-z]+(?:,\s+[A-Z]\.?)*(?:\s+(?:and|&)\s+[A-Z][a-z]+(?:,\s+[A-Z]\.?)*)?\s*[,\(]?\s*\d{4}[a-z]?\s*[\)]?/,
  // 作者名首字母格式 A. B. Author (IEEE style)
  /[A-Z]\.(?:\s+[A-Z]\.)*\s+[A-Z][a-z]+(?:,\s+(?:and\s+)?[A-Z]\.(?:\s+[A-Z]\.)*\s+[A-Z][a-z]+)*/,
  // Vancouver: LastName Initial, LastName Initial. (e.g., "Akbik A, Bergmann T")
  /[\p{L}][\p{L}\-']*\s+[\p{L}][\p{L}\-']*(?:,\s+[\p{L}][\p{L}\-']*\s+[\p{L}][\p{L}\-']*)*(?:\s+et\s+al\.?)?/u,
  // Vancouver: Year;vol(issue):pages
  /\d{4};\d+\(\d*\):[\d–\-]+/,
  // 带 DOI
  /doi[:\s/]+10\.\d{4,}\//i,
  // 期刊名标识
  /(?:Journal|Proceedings|Conference|Transactions|Review|Letters|Bioinformatics|Nucleic\s+Acids)\s+(?:on|of|in|for)/i,
  // 卷期页码
  /(?:vol\.?\s*\d+|volume\s*\d+|pp\.?\s*\d+|pages?\s*\d+)/i,
];

/**
 * 检测文本是否为参考文献内容（而非随机文本）
 */
function isReferenceContent(text: string): boolean {
  const trimmed = text.trim();

  // 1. 检查是否包含至少一条参考文献格式特征
  let matchCount = 0;
  for (const pattern of GENERIC_SIGNATURES) {
    if (pattern.test(trimmed)) {
      matchCount++;
    }
  }

  // 至少需要匹配 2 个特征才认为是参考文献
  if (matchCount < 1) {
    return false;
  }

  // 2. 长度检查：参考文献通常有一定长度
  if (trimmed.length < 20) {
    return false;
  }

  // 3. 检查是否包含 URL 或 DOI（可选，有则加分）
  const hasUrl = /https?:\/\/|doi\.org\/|doi:\s*10\./i.test(trimmed);
  const hasYear = /\b(19|20)\d{2}\b/.test(trimmed);
  const hasAuthor = /[A-Z][a-z]+/.test(trimmed);

  // 至少需要 作者 + 年份 或 作者 + URL/DOI
  if (!hasAuthor) {
    return false;
  }

  if (!hasYear && !hasUrl) {
    // 没有年份也没有 URL，检查是否有期刊/会议标识
    const hasJournal = /(?:journal|proceedings|conference|transactions)/i.test(trimmed);
    if (!hasJournal) {
      return false;
    }
  }

  return true;
}

/**
 * 校验输入文本的格式
 * 返回格式校验结果，如果不符合任何已知格式则返回错误
 */
export function validateFormat(text: string): FormatValidationResult {
  if (!text || typeof text !== 'string') {
    return {
      valid: false,
      detectedFormats: [],
      error: '输入为空或不是文本内容',
    };
  }

  const trimmed = text.trim();

  if (trimmed.length === 0) {
    return {
      valid: false,
      detectedFormats: [],
      error: '输入内容为空',
    };
  }

  // 1. 先检测是否为参考文献内容（而非随机文本/对话）
  // 如果文本包含多行，逐行检查
  const lines = trimmed.split('\n').filter(l => l.trim().length > 5);

  if (lines.length === 0) {
    return {
      valid: false,
      detectedFormats: [],
      error: '输入内容过短，无法识别为参考文献',
    };
  }

  // 检查是否有至少一行符合参考文献特征
  let referenceLines = 0;
  for (const line of lines) {
    if (isReferenceContent(line)) {
      referenceLines++;
    }
  }

  // 如果没有一行符合参考文献特征
  if (referenceLines === 0) {
    return {
      valid: false,
      detectedFormats: [],
      error: '无法识别为参考文献格式。输入内容缺少作者名、年份、期刊名或 DOI 等参考文献特征。\n\n当前支持的格式包括：\n- APA 格式: Author, A. A. (Year). Title. Journal.\n- MLA 格式: Author. "Title." Journal, Year.\n- IEEE 格式: [1] A. Author, "Title," Journal, Year.\n- GB/T 7714 格式: [1] 作者. 题目[J]. 期刊, 年.\n- 数字标号格式: 1. Author. Title. Journal. Year.\n- Nature/Springer/IEEE Xplore/ACM 格式\n\n请检查输入是否为上述格式之一。',
    };
  }

  // 2. 检测具体格式类型
  const detectedFormats: SupportedFormat[] = [];
  const matchedNames: string[] = [];

  for (const sig of FORMAT_SIGNATURES) {
    let matchCount = 0;
    for (const pattern of sig.patterns) {
      for (const line of lines) {
        if (pattern.test(line)) {
          matchCount++;
          break; // 一个模式匹配一行即可
        }
      }
      if (matchCount >= sig.minScore) break;
    }

    if (matchCount >= sig.minScore) {
      detectedFormats.push(sig.format);
      matchedNames.push(sig.name);
    }
  }

  // 如果没有匹配到具体格式，但通过了通用参考文献检测
  if (detectedFormats.length === 0) {
    if (referenceLines > 0) {
      // 通过了通用检测但没有匹配到具体格式，标记为通用格式
      detectedFormats.push('generic');
      return {
        valid: true,
        detectedFormats: ['generic'],
        formatDescription: '通用参考文献格式（未匹配到特定标准格式，将尝试通用解析）',
      };
    }

    return {
      valid: false,
      detectedFormats: [],
      error: `检测到 ${lines.length} 行输入，但其中 ${lines.length - referenceLines} 行不符合已知的参考文献格式特征。\n\n当前支持的格式：\n${FORMAT_SIGNATURES.map(s => `- ${s.name}`).join('\n')}\n- 通用参考文献格式\n\n请确保每行包含作者名、年份(如2024)、期刊名或 DOI 等特征。`,
    };
  }

  // 3. 格式校验通过
  return {
    valid: true,
    detectedFormats,
    formatDescription: `检测到格式：${matchedNames.join('、')}${detectedFormats.includes('generic') ? '（含通用格式）' : ''}，共 ${referenceLines} 条参考文献`,
  };
}

/**
 * 列出所有支持的格式
 */
export function listSupportedFormats(): { format: SupportedFormat; name: string; example: string }[] {
  return [
    {
      format: 'apa',
      name: 'APA 第7版',
      example: 'Author, A. A. (2024). Title of the article. Journal Name, 15(3), 45-67. https://doi.org/10.xxxx/xxxxx',
    },
    {
      format: 'mla',
      name: 'MLA 第9版',
      example: 'Author, A. "Title of the Article." Journal Name, vol. 15, no. 3, 2024, pp. 45-67.',
    },
    {
      format: 'ieee',
      name: 'IEEE 格式',
      example: '[1] A. Author, "Title of the article," Journal Name, vol. 15, no. 3, pp. 45-67, 2024. doi: 10.xxxx/xxxxx',
    },
    {
      format: 'gb-t-7714',
      name: 'GB/T 7714-2015（中国国家标准）',
      example: '[1] 作者. 题目[J]. 期刊名, 2024, 15(3): 45-67.',
    },
    {
      format: 'numbered',
      name: '数字标号格式',
      example: '1. Author, A. Title of the article. Journal Name. 2024.',
    },
    {
      format: 'nature',
      name: 'Nature 系列格式',
      example: 'Author, A. B., Author, C. D. & Author, E. F. Title of the article. Nature 615, 123-456 (2024).',
    },
    {
      format: 'springer',
      name: 'Springer 格式',
      example: 'Author, A. B., Author, C. D. Title of the article. Journal Name 15, 45-67 (2024). https://doi.org/10.xxxx/xxxxx',
    },
    {
      format: 'ieee-xplore',
      name: 'IEEE Xplore 格式',
      example: 'A. Author, B. Author and C. Author, "Title of the Article," in IEEE Transactions, vol. 15, no. 3, pp. 45-67, 2024.',
    },
    {
      format: 'acm',
      name: 'ACM 格式',
      example: 'A. Author, B. Author, and C. Author. 2024. Title of the article. In Proceedings of the Conference (City, Country), 45-67.',
    },
    {
      format: 'generic',
      name: '通用参考文献格式（自动识别）',
      example: '作者. (2024). 标题. 期刊, 卷(期), 页码. doi: 10.xxxx/xxxxx',
    },
  ];
}
