/**
 * 企业/研究机构 URL 验证模块
 * 
 * 当论文来自知名企业、研究机构或学术出版商时，
 * 这些论文可能不在 CrossRef/Semantic Scholar 中，
 * 但可以通过 URL 进行验证。
 */

export interface ResearchUrlResult {
  /** 是否检测到已知的 URL */
  detected: boolean;
  /** 机构/出版商名称 */
  institution?: string;
  /** 验证说明 */
  reason?: string;
  /** 论文链接 */
  url?: string;
}

/** 已知研究机构 URL 模式 */
const RESEARCH_INSTITUTIONS: { pattern: RegExp; name: string }[] = [
  { pattern: /machinelearning\.apple\.com\/research/i, name: 'Apple Machine Learning Research' },
  { pattern: /research\.ibm\.com\/publications/i, name: 'IBM Research' },
  { pattern: /ai\.google(?:\.dev)?\/research/i, name: 'Google AI Research' },
  { pattern: /research\.google\/pubs/i, name: 'Google Research' },
  { pattern: /openai\.com\/research/i, name: 'OpenAI Research' },
  { pattern: /microsoft\.com\/en-us\/research/i, name: 'Microsoft Research' },
  { pattern: /meta\.ai\/research/i, name: 'Meta AI Research' },
  { pattern: /amazon\.science/i, name: 'Amazon Science' },
  { pattern: /deepmind\.google\/research/i, name: 'Google DeepMind' },
  { pattern: /nvidia\.com\/research/i, name: 'NVIDIA Research' },
  { pattern: /huggingface\.co\/papers/i, name: 'Hugging Face Papers' },
  { pattern: /arxiv\.org\/(?:abs|html)\/\d{4}\.\d{4,5}/i, name: 'arXiv' },
  { pattern: /semanticscholar\.org\/paper/i, name: 'Semantic Scholar' },
];

/** 知名学术出版商 URL 模式（URL 本身是强证据） */
const PUBLISHERS: { pattern: RegExp; name: string }[] = [
  { pattern: /nature\.com\/articles\//i, name: 'Nature' },
  { pattern: /science\.org\/doi\//i, name: 'Science' },
  { pattern: /cell\.com\//i, name: 'Cell Press' },
  { pattern: /nejm\.org\/doi\//i, name: 'NEJM' },
  { pattern: /thelancet\.com\//i, name: 'The Lancet' },
  { pattern: /bmj\.com\/content\//i, name: 'BMJ' },
  { pattern: /pnas\.org\/doi\//i, name: 'PNAS' },
  { pattern: /jamanetwork\.com\//i, name: 'JAMA' },
  { pattern: /ieee\.org\//i, name: 'IEEE' },
  { pattern: /acm\.org\//i, name: 'ACM' },
  { pattern: /springer\.com\//i, name: 'Springer' },
  { pattern: /sciencedirect\.com\//i, name: 'ScienceDirect' },
  { pattern: /wiley\.com\//i, name: 'Wiley' },
  { pattern: /mdpi\.com\//i, name: 'MDPI' },
  { pattern: /frontiersin\.org\//i, name: 'Frontiers' },
  { pattern: /plos\.org\//i, name: 'PLOS' },
];

/** 学术会议/审稿平台 URL 模式 */
const CONFERENCE_PLATFORMS: { pattern: RegExp; name: string }[] = [
  { pattern: /openreview\.net\/forum\?id=/i, name: 'OpenReview' },
  { pattern: /openreview\.net\/group\?id=/i, name: 'OpenReview' },
  { pattern: /proceedings\.neurips\.cc/i, name: 'NeurIPS Proceedings' },
  { pattern: /icml\.cc/i, name: 'ICML' },
  { pattern: /iclr\.cc/i, name: 'ICLR' },
  { pattern: /cvf\.(?:access\.)?openaccess\.thecvf\.com/i, name: 'CVF / CVPR / ICCV' },
  { pattern: /aclweb\.org\/anthology/i, name: 'ACL Anthology' },
  { pattern: /aaai\.org/i, name: 'AAAI' },
  { pattern: /ijcai\.org/i, name: 'IJCAI' },
];

/**
 * 从文本中提取第一个 URL
 */
function extractUrl(text: string): string | undefined {
  const match = text.match(/https?:\/\/[^\s,;]+/);
  return match ? match[0] : undefined;
}

/**
 * 检测是否包含学术会议/审稿平台 URL（OpenReview, NeurIPS, ICML 等）
 */
export function detectConferenceUrl(text: string): ResearchUrlResult {
  if (!text) return { detected: false };

  for (const { pattern, name } of CONFERENCE_PLATFORMS) {
    if (pattern.test(text)) {
      const url = extractUrl(text);
      return {
        detected: true,
        institution: name,
        url,
        reason: `检测到 ${name} 会议论文链接。此类会议论文通常真实存在，建议通过链接手动确认。`,
      };
    }
  }

  return { detected: false };
}

/**
 * 检测是否包含知名学术出版商 URL
 */
export function detectPublisherUrl(text: string): ResearchUrlResult {
  if (!text) return { detected: false };

  for (const { pattern, name } of PUBLISHERS) {
    if (pattern.test(text)) {
      const url = extractUrl(text);
      return {
        detected: true,
        institution: name,
        url,
        reason: `检测到 ${name} 出版商论文链接。此类论文通常真实存在，建议通过链接手动确认。`,
      };
    }
  }

  return { detected: false };
}

/**
 * 已知学术出版商 DOI 前缀映射
 * 用于判断 DOI 是否来自正规出版商，区分"太新的论文"和"编造的 DOI"
 */
export const KNOWN_DOI_PREFIXES: Record<string, string> = {
  '10.3390': 'MDPI',
  '10.1038': 'Nature',
  '10.1126': 'Science',
  '10.1016': 'Elsevier/Cell Press',
  '10.1007': 'Springer',
  '10.1109': 'IEEE',
  '10.1145': 'ACM',
  '10.1371': 'PLOS',
  '10.1002': 'Wiley',
  '10.48550': 'arXiv',
  '10.3389': 'Frontiers',
  '10.1136': 'BMJ',
  '10.1073': 'PNAS',
  '10.1001': 'JAMA',
  '10.1056': 'NEJM',
  '10.1093': 'Oxford',
  '10.1017': 'Cambridge',
  '10.1080': 'Taylor & Francis',
  '10.1177': 'SAGE',
  '10.1021': 'ACS',
  '10.1063': 'AIP',
  '10.1103': 'APS',
  '10.3847': 'AAS',
  '10.1117': 'SPIE',
  '10.1515': 'De Gruyter',
  '10.1155': 'Hindawi',
  '10.1108': 'Emerald',
  '10.1039': 'RSC',
  '10.1088': 'IOP',
  '10.1049': 'IET',
  '10.1006': 'Academic Press',
  '10.1111': 'Wiley-Blackwell',
  '10.1214': 'IMS',
  '10.1257': 'AEA',
  '10.1534': 'Genetics Society',
  '10.18632': 'Impact Journals',
  '10.7554': 'eLife',
  '10.2147': 'Dove Press',
  '10.1186': 'BioMed Central',
  '10.1379': 'Landes Bioscience',
  '10.4161': 'Landes/Taylor',
  '10.52547': 'Iranian',
  '10.22266': 'Tech Science',
  '10.20944': 'MDPI Preprints',
  '10.14257': 'Springer Proceedings',
};

/**
 * 检查 DOI 前缀是否来自已知学术出版商
 */
export function getDOIPublisher(doi: string): string | undefined {
  if (!doi || !/^10\.\d{4,}\//.test(doi)) return undefined;
  const prefix = doi.split('/')[0];
  return KNOWN_DOI_PREFIXES[prefix];
}

/**
 * 检查 DOI 是否来自已知出版商（可访问的 DOI 链接）
 */
export function isKnownDOIPrefix(doi: string): boolean {
  return !!getDOIPublisher(doi);
}

/**
 * 从文本中检测研究机构 URL
 */
export function detectResearchUrl(text: string): ResearchUrlResult {
  if (!text) return { detected: false };

  for (const { pattern, name } of RESEARCH_INSTITUTIONS) {
    const match = text.match(pattern);
    if (match) {
      const url = extractUrl(text);
      return {
        detected: true,
        institution: name,
        url,
        reason: `检测到 ${name} 论文链接。此类企业研究论文可能不在传统学术数据库中，请通过链接手动确认。`,
      };
    }
  }

  return { detected: false };
}

/**
 * 从常见出版商 URL 中提取 DOI
 * 例如: nature.com/articles/XXX → 10.1038/XXX
 */
export function extractDOIFromUrl(text: string): string | undefined {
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
  const ieeeDoiMatch = text.match(/ieee\.org.*doi\/(10\.\d{4,}\/[^\s,;)]+)/i);
  if (ieeeDoiMatch) return ieeeDoiMatch[1];

  // ScienceDirect / Elsevier: sciencedirect.com/science/article/pii/xxx 或 article/doi/10.xxx
  const elsevierMatch = text.match(/sciencedirect\.com\/science\/article\/doi\/(10\.\d{4,}\/[^\s,;)]+)/i);
  if (elsevierMatch) return elsevierMatch[1];

  // Cell 文章: cell.com/xxx/fulltext/xxx → 10.1016/xxx
  const cellMatch = text.match(/cell\.com\/(?:cell|neuron|immuni|molecular-cell|cell-stem-cell|cell-metabolism|cancer-cell|chemistry-biology|structure|current-biology|biochemical-pharmacology|trends)\/fulltext\/(10\.\d{4,}\/[^\s,;)]+)/i);
  if (cellMatch) return cellMatch[1];

  // PNAS: pnas.org/doi/10.1073/xxx
  const pnasMatch = text.match(/pnas\.org\/doi\/(10\.\d{4,}\/[^\s,;)]+)/i);
  if (pnasMatch) return pnasMatch[1];

  // BMJ: bmj.com/content/xxx → 10.1136/xxx
  const bmjMatch = text.match(/bmj\.com\/content\/(10\.\d{4,}\/[^\s,;)]+)/i);
  if (bmjMatch) return bmjMatch[1];

  return undefined;
}

/**
 * 检查 URL 是否来自已知的研究机构
 */
export function isKnownResearchUrl(url: string): boolean {
  if (!url) return false;
  return RESEARCH_INSTITUTIONS.some(({ pattern }) => pattern.test(url));
}

/**
 * 获取研究机构名称（如果 URL 匹配）
 */
export function getInstitutionName(url: string): string | undefined {
  if (!url) return undefined;
  const match = RESEARCH_INSTITUTIONS.find(({ pattern }) => pattern.test(url));
  return match?.name;
}
