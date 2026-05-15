/**
 * DOI 链接验证模块
 *
 * 当 CrossRef/Semantic Scholar/OpenAlex 都找不到 DOI 时，
 * 直接尝试访问 https://doi.org/{doi} 来验证链接是否有效。
 */

export interface DOILinkResult {
  /** DOI 链接是否可访问 */
  reachable: boolean;
  /** HTTP 状态码（如果获取到） */
  status?: number;
  /** 错误类型 */
  errorType?: 'ok' | 'not_found' | 'cors' | 'network' | 'timeout';
  /** 错误说明 */
  message?: string;
  /** 最终跳转的 URL（如果获取到） */
  finalUrl?: string;
}

/**
 * 尝试验证 DOI 链接是否可访问
 *
 * 使用 fetch HEAD 请求检查 doi.org 响应。
 * 注意：浏览器 CORS 可能阻止读取响应，但网络错误可以捕获。
 */
export async function verifyDOILink(doi: string): Promise<DOILinkResult> {
  if (!doi || !/^10\.\d{4,}\/.+/.test(doi)) {
    return { reachable: false, errorType: 'not_found', message: 'DOI 格式无效' };
  }

  const url = `https://doi.org/${encodeURIComponent(doi)}`;

  try {
    // 先尝试 HEAD 请求，减少数据传输
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    const response = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    // doi.org 通常返回 302 重定向到出版商页面，或 200
    if (response.status === 200 || response.status === 301 || response.status === 302 || response.status === 307 || response.status === 308) {
      return {
        reachable: true,
        status: response.status,
        errorType: 'ok',
        message: response.status === 200 ? 'DOI 链接可访问' : 'DOI 链接有效（已重定向到出版商页面）',
        finalUrl: response.url,
      };
    }

    // 明确 404 = DOI 不存在
    if (response.status === 404) {
      return {
        reachable: false,
        status: 404,
        errorType: 'not_found',
        message: 'DOI 不存在（返回 404）',
      };
    }

    // 其他状态码（403, 500等）——链接存在但可能有问题
    return {
      reachable: response.status < 400, // 2xx/3xx 视为可达
      status: response.status,
      errorType: response.status < 400 ? 'ok' : 'not_found',
      message: `HTTP ${response.status}`,
    };
  } catch (error) {
    // 处理 fetch 错误
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        return {
          reachable: false,
          errorType: 'timeout',
          message: 'DOI 链接验证超时（15秒）',
        };
      }
      // TypeError 通常是 CORS 或网络问题
      if (error.message.includes('fetch') || error.message.includes('Failed to fetch')) {
        return {
          reachable: false,
          errorType: 'cors',
          message: '浏览器阻止了 DOI 链接验证（CORS）——DOI 格式正确但无法直接访问',
        };
      }
    }

    return {
      reachable: false,
      errorType: 'network',
      message: error instanceof Error ? error.message : '网络错误',
    };
  }
}
