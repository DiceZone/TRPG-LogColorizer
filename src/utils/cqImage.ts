// CQ 参数与 HTML 是两层转义：预览先还原 HTML，再还原 CQ，最后安全写入 src 属性。
export function decodeCqParameter(value: string): string {
  return value.replaceAll('&#44;', ',').replaceAll('&#91;', '[')
    .replaceAll('&#93;', ']').replaceAll('&amp;', '&');
}

/** 日志里的图片地址可能带着 HTML / CQ 转义；赋给 img.src 之前要还原成真正的 URL。 */
export function unescapeImageUrl(value: string): string {
  return decodeCqParameter(
    value.replaceAll('&quot;', '"').replaceAll('&#39;', "'")
      .replaceAll('&lt;', '<').replaceAll('&gt;', '>')
      .replaceAll('&amp;', '&'),
  );
}

/**
 * 把一段文字写进预览 HTML（正文或属性值）之前的转义。
 * 预览在生成标签之后还会按 [CQ:…]、整行等规则删改文字，所以方括号要一并转义、换行换成空格，
 * 否则后面的步骤可能只删掉标签的后半截，让日志里的文字变成标签的属性。
 */
export function escapeMarkup(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
    .replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('[', '&#91;').replaceAll(']', '&#93;').replace(/[\r\n]+/g, ' ');
}

const NAMED_ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** 还原一层 HTML / CQ 转义。只处理文字，不经过 DOM，不会触发日志里夹带的标签。 */
export function decodeEntities(text: string): string {
  return text.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|(amp|lt|gt|quot|apos|nbsp));/gi, (match, dec, hex, name) => {
    if (name) return NAMED_ENTITIES[name.toLowerCase()];
    const code = dec ? Number(dec) : parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });
}

export function encodeCqParameter(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('[', '&#91;')
    .replaceAll(']', '&#93;').replaceAll(',', '&#44;');
}

export const LOG_IMAGE_CLASS = 'lc-log-img';

/** 预览用的 <img>。class / alt / data-src 都是固定的，地址只进 src 与 data-src。 */
export function logImageHtml(escapedSrc: string, extra = ''): string {
  return `<img class="${LOG_IMAGE_CLASS}" style="max-width: 300px" src="${escapedSrc}" alt="" data-src="${escapedSrc}"${extra} />`;
}

export function cqImageHtml(htmlEncodedUrl: string): string {
  const url = unescapeImageUrl(htmlEncodedUrl);
  if (!/^https?:\/\//.test(url) || /[\u0000-\u0020\u007f]/.test(url)) return '[图片]';
  return logImageHtml(escapeMarkup(url));
}
