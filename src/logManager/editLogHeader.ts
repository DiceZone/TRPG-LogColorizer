// 昵称可以包含括号；账号是时间戳前最后一组 (...) 或 <...>。
// 非贪婪地匹配昵称，避免吞掉账号；保留昵称中的其他括号和 ID 中的全角括号。
// <昵称>(账号) 是旧版 Dice!Next 日志使用过的格式，也需要继续支持。
// 日期可以用 / 或 -：青果（OlivaDice）的 .trpglog 写成 2000-01-02 03:04:05。只认 / 的时候，
// 「(账号) 日期」会被吞进昵称，每换一天就多出一个角色，长日志因此多出上千个角色、导入卡死。
export const reEditLogTest = /^((?:<[^<>\r\n]+>)|[^<\r\n]+?)(\(([^()\r\n]+)\)|<[^<>\r\n]+>)?([ \t]+)(\d{4}[\/-]\d{1,2}[\/-]\d{1,2} )?(\d{1,2}:\d{1,2}:\d{2})( #\d+)?\r?$/m

/**
 * 青果取不到昵称时只写「(账号) 时间」，昵称这一组就成了「(账号)」、账号那组为空。
 * 拆回账号，昵称用账号代替（空昵称在角色列表里没法辨认）。
 */
export function splitBareId(name: string, idGroup: string | undefined): [string, string | undefined] {
  if (idGroup) return [name, idGroup];
  const m = /^\(([^()\r\n]+)\)$/.exec(name);
  return m ? [m[1], `(${m[1]})`] : [name, idGroup];
}

export function unwrapName(name: string): string {
  if (name.length > 2 && name.startsWith('<') && name.endsWith('>')) {
    return name.slice(1, -1);
  }
  return name;
}
