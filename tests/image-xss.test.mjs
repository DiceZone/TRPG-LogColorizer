// 日志里的图片地址不能跳出 <img src>。
// 2026-11-16 有人上传带引号的图片码，想让地址后半截变成 onerror 属性在染色器里执行脚本。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const modules = new Map();
function load(relative) {
  if (modules.has(relative)) return modules.get(relative);
  const source = fs.readFileSync(path.join(root, relative), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  } }).outputText;
  const exports = {};
  const localRequire = (name) => {
    if (name === './qqOfficialFace') return load('src/utils/qqOfficialFace.ts');
    if (name === './cqImage') return load('src/utils/cqImage.ts');
    if (name === './types' || name === './rkey') return {};
    throw new Error('Unexpected dependency: ' + name);
  };
  vm.runInNewContext(code, { exports, require: localRequire, URL }, { filename: relative });
  modules.set(relative, exports);
  return exports;
}
const { msgAtFormat, msgCommandFormat, msgImageFormat, msgIMUseridFormat, msgOffTopicFormat } = load('src/utils/index.ts');

// 预览组件里的 escapeHTML 用文本节点转义，只处理 < > &，引号原样留下。
const escapeHTML = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const render = (message) => msgImageFormat(escapeHTML(message), {}, true);

// 结果里的每个标签只能带固定属性，地址只进 src 与 data-src，属性值里不能再有引号。
function assertOnlySafeImages(html) {
  const tags = html.match(/<[^>]*>/g) || [];
  for (const tag of tags) {
    assert.match(tag, /^<img class="lc-log-img" style="max-width: 300px" src="[^"]*" alt="" data-src="[^"]*"(?: crossorigin="anonymous")? \/>$/, tag);
  }
  assert.doesNotMatch(html.replace(/<img [^>]*>/g, ''), /[<>]/, html);
}

const payloads = [
  '[CQ:image,file=x,url="><img src=x onerror="window.__xss=1">]',
  '[CQ:image,summary=[动画表情],file=x,url=" onerror="window.__xss=1" x="]',
  '[CQ:image,file=x,url=\' onerror=\'window.__xss=1\' x=\']',
  '[图:"onerror="window.__xss=1" x="]',
  '[image:" onload="window.__xss=1]',
  '<svg onload="window.__xss=1">',
];

for (const payload of payloads) {
  test(`图片地址不会变成别的属性：${payload.slice(0, 32)}`, () => {
    assertOnlySafeImages(render(payload));
  });
}

test('正常的图片码照常显示', () => {
  const a = 'https://example.com/a.png?x=1&amp;y=2';
  const b = 'https://example.com/b.png';
  assert.equal(
    render('[CQ:image,file=a.image,url=https://example.com/a.png?x=1&y=2]'),
    `<img class="lc-log-img" style="max-width: 300px" src="${a}" alt="" data-src="${a}" />`,
  );
  assert.equal(render('[图:https://example.com/b.png]'),
    `<img class="lc-log-img" style="max-width: 300px" src="${b}" alt="" data-src="${b}" />`);
});

// 预览组件里的整条处理顺序：图片、@、场外、指令、残留标记。后面的步骤不能把前面生成的标签拆开。
const people = [
  { IMUserId: '10001', name: '希亚' },
  { IMUserId: '10002', name: '<img src=x onerror="window.__xss=1">' },
  { IMUserId: '10003', name: '" onerror="window.__xss=1" x="' },
  { IMUserId: '10004', name: '[CQ:zz,q' },
  { IMUserId: '1(', name: '括号' },
];
const preview = (message, options = {}) => {
  let msg = msgImageFormat(escapeHTML(message), options, true);
  msg = msgAtFormat(msg, people);
  msg = msgOffTopicFormat(msg, options);
  msg = msgCommandFormat(msg, options);
  msg = msgIMUseridFormat(msg, options);
  return msgOffTopicFormat(msg, options);
};

const pipelinePayloads = [
  '[CQ:at,qq=1,name=<img src=x onerror="window.__xss=1">]',
  '[CQ:at,qq=1,name=&lt;img src=x onerror=window.__xss=1&gt;]',
  '[CQ:at,qq=10002]',
  '<@10002> (met)10002(met)',
  '[CQ:image,file=x,url=https://a/<@10003>]',
  '[CQ:image,file=x,url=https://a/(met)10004(met)] ] " onerror="window.__xss=1" x="',
  '[CQ:image,file=x,url=https://a/[CQ:at,qq=5,name=" onerror="window.__xss=1" x="]',
  '[CQ:image,file=x,url=https://a/[CQ:zz,q] ] " onerror="window.__xss=1" x="',
  '[CQ:image,file=https://a/&#91;CQ:zz&#44;q] ] " onerror="window.__xss=1" x="',
  '[图:https://a/[mirai:zz:q] ] " onerror="window.__xss=1" x="',
  '[CQ:image,file=x,url=https://a/\n(场外]\n" onerror="window.__xss=1" x="',
];
for (const payload of pipelinePayloads) {
  test(`整条处理链不会产生别的标签或属性：${payload.slice(0, 48)}`, () => {
    for (const options of [{}, { offTopicHide: true, commandHide: true, userIdHide: true }]) {
      assertOnlySafeImages(preview(payload, options));
    }
  });
}

test('@ 显示为玩家名，名字里的符号按原样显示', () => {
  assert.equal(preview('[CQ:at,qq=10001] 你好'), '@希亚 你好');
  assert.equal(preview('[CQ:at,qq=1,name=A&#44;B&amp;C]'), '@A,B&amp;C');
  assert.equal(preview('[CQ:at,qq=1,name=@希亚]'), '@希亚');
  assert.equal(preview('<@10001> (met)10001(met) (met)1((met)'), '@希亚 @希亚 @括号');
  // 纯文字的场合（例如交给 Markdown 之前）不转义。
  assert.equal(msgAtFormat('[CQ:at,qq=1,name=A&amp;<B>]', people, false), '@A&<B>');
});
