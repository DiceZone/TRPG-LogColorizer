// 编辑格式日志的标题行：青果的「-」日期、只有账号没有昵称的行，都要认得出来。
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
const source = fs.readFileSync(path.join(root, 'src/logManager/editLogHeader.ts'), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
} }).outputText;
const { reEditLogTest, splitBareId, unwrapName } = (() => {
  const exports = {};
  vm.runInNewContext(code, { exports }, { filename: 'editLogHeader.ts' });
  return exports;
})();

const header = (line) => {
  const m = reEditLogTest.exec(line);
  if (!m) return null;
  const [name, id] = splitBareId(unwrapName(m[1]), m[2]);
  return { name, id, date: m[5]?.trim(), time: m[6] };
};

test('slash date keeps working', () => {
  assert.deepEqual(header('希亞(10001) 2000/01/02 03:04:05'),
    { name: '希亞', id: '(10001)', date: '2000/01/02', time: '03:04:05' });
});

test('OlivaDice dash date does not leak into the nickname', () => {
  assert.deepEqual(header('希亞(10001) 2000-01-02 03:04:05'),
    { name: '希亞', id: '(10001)', date: '2000-01-02', time: '03:04:05' });
});

test('CRLF line ending is accepted', () => {
  assert.deepEqual(header('希亞(10001) 2000-01-02 03:04:05\r'),
    { name: '希亞', id: '(10001)', date: '2000-01-02', time: '03:04:05' });
});

test('line with only an account uses the account as the nickname', () => {
  assert.deepEqual(header('(10001) 2000-01-02 03:04:05'),
    { name: '10001', id: '(10001)', date: '2000-01-02', time: '03:04:05' });
});

test('brackets inside the nickname stay in the nickname', () => {
  assert.deepEqual(header('希亞（骰娘）(10001) 2000-01-02 03:04:05'),
    { name: '希亞（骰娘）', id: '(10001)', date: '2000-01-02', time: '03:04:05' });
});

test('old Dice!Next <name>(id) header', () => {
  assert.deepEqual(header('<希亞>(10001) 2000/01/02 03:04:05'),
    { name: '希亞', id: '(10001)', date: '2000/01/02', time: '03:04:05' });
});

test('time-only header without account', () => {
  assert.deepEqual(header('希亞 03:04:05'),
    { name: '希亞', id: undefined, date: undefined, time: '03:04:05' });
});

test('ordinary message text is not a header', () => {
  assert.equal(header('今天天气不错。'), null);
});
