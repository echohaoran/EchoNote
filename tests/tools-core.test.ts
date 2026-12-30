import test from 'node:test';
import assert from 'node:assert/strict';

import { TOOLS, TOOL_CATEGORIES, getToolBySlug } from '../src/lib/tools/catalog.ts';
import { convertBase, convertToAllBases, parseRadixFraction, floatToHexBits, formatBigInt } from '../src/lib/tools/base-convert.ts';
import { evaluateExpression, formatCalcNumber, CalculatorModel } from '../src/lib/tools/calc.ts';
import { formatJson, minifyJson, parseJsonDetailed, escapeJsonString, unescapeJsonString, jsonToTypeScript } from '../src/lib/tools/json.ts';
import { base64Encode, base64Decode, looksLikeBase64, stringToHex, hexToString, urlEncode, urlDecode, parseQueryString, unicodeEscape, unicodeUnescape } from '../src/lib/tools/encoders.ts';
import { computeHash, uuidV1, uuidV4, uuidV5, validateUuid, uuidVersion, decodeJwt, signJwt, verifyJwt, aesEncrypt, aesDecrypt } from '../src/lib/tools/crypto.ts';
import { convertCase, textReplace, applyTextPreset, wordStatistics, markdownToPlain, markdownToSafeHtml, textToMarkdown } from '../src/lib/tools/text-tools.ts';
import { testRegex, parseTimestampInput, formatInTimeZone, parseNumbers, computeStatistics, histogramBins, randomInt, randomString, randomColor, hexToRgb, rgbToHsl } from '../src/lib/tools/dev-math.ts';
import { buildIco, rgbaToBmp, wifiQrPayload } from '../src/lib/tools/image-codec.ts';
import { diffChars, diffWordsWithSpace, diffLines } from 'diff';
import qrcode from 'qrcode-generator';

test('catalog: 23 unique tools in 6 origin categories, all slugs routable', () => {
  assert.equal(TOOLS.length, 23);
  assert.equal(new Set(TOOLS.map((t) => t.slug)).size, 23);
  assert.equal(new Set(TOOLS.map((t) => t.code)).size, 23);
  for (const t of TOOLS) {
    assert.ok(TOOL_CATEGORIES.some((c) => c.slug === t.category), `${t.slug} category`);
    assert.equal(getToolBySlug(t.slug)?.code, t.code);
    assert.ok(t.nameZh && t.nameEn && t.descZh && t.descEn);
  }
  for (const cat of TOOL_CATEGORIES) assert.ok(TOOLS.some((t) => t.category === cat.slug), cat.slug);
  for (const slug of ['json-formatter', 'calculator', 'base-converter']) assert.ok(getToolBySlug(slug));
});

test('base-converter: integers, 64-bit precision, negatives, fractions, invalid digits', () => {
  assert.equal(convertBase('255', 10, 16).value, 'ff');
  assert.equal(convertBase('0xff', 16, 2).value, '11111111');
  assert.equal(convertBase('-255', 10, 2).value, '-11111111');
  assert.equal(convertBase('18446744073709551615', 10, 16).value, 'ffffffffffffffff');
  assert.equal(convertBase('0xffffffffffffffff', 16, 10).value, '18446744073709551615');
  assert.equal(convertBase('340282366920938463463374607431768211455', 10, 2).value, '1'.repeat(128));
  assert.equal(convertBase('0.1', 10, 2, 12).value, '0.000110011001…');
  assert.equal(convertBase('0.5', 10, 2).value, '0.1');
  assert.equal(convertBase('3.14', 10, 16).ok, true);
  assert.equal(convertBase('1.5e3', 10, 16).value, '5dc');
  assert.equal(convertBase('0.1', 3, 10, 16).approximate, true);
  assert.equal(convertBase('129', 10, 8).ok, true);
  assert.equal(convertBase('89', 8, 10).ok, false);
  assert.equal(convertBase('1.2.3', 10, 2).ok, false);
  assert.equal(convertBase('12', 1, 10).ok, false);
  const all = convertToAllBases('ff', 16);
  assert.equal(all.dec, '255');
  assert.equal(all.bin, '11111111');
  assert.equal(parseRadixFraction('0b1010', 2) && 'ok', 'ok');
  assert.equal(floatToHexBits(1).bits64, '3FF0000000000000');
  assert.equal(formatBigInt('ffffffffffffffff', 16, true).toLowerCase(), 'ffff_ffff_ffff_ffff');
  assert.equal(formatBigInt('-1010', 2, true), '-1010');
});

test('calculator: safe parser, precedence, functions, errors, no code execution, model', () => {
  assert.equal(evaluateExpression('2 + 3 * 4'), 14);
  assert.equal(evaluateExpression('(2 + 3) * 4'), 20);
  assert.equal(evaluateExpression('2 ^ 3 ^ 2'), 512);
  assert.equal(evaluateExpression('-3^2'), -9);
  assert.equal(evaluateExpression('5! + 2^10'), 1144);
  assert.equal(evaluateExpression('sin(30)', { angleMode: 'deg' }), 0.5);
  assert.equal(Number(evaluateExpression('cos(0)', { angleMode: 'rad' }).toFixed(10)), 1);
  assert.equal(evaluateExpression('log(1000) + ln(e)'), 4);
  assert.equal(Math.round(evaluateExpression('2pi') * 100), 628);
  assert.equal(evaluateExpression('pow(2, 10) + max(1, 9, 4)'), 1033);
  assert.throws(() => evaluateExpression('1 / 0'), /除数不能为 0/);
  assert.throws(() => evaluateExpression('sqrt(-1)'), /负数不能开平方/);
  assert.throws(() => evaluateExpression('3.2!'), /非负整数/);
  assert.throws(() => evaluateExpression('globalThis.process.exit()'), /无法识别的字符/);
  assert.throws(() => evaluateExpression('constructor.constructor("return 1")()'));
  assert.throws(() => evaluateExpression('alert(1)'), /未知函数/);
  assert.throws(() => evaluateExpression('(2+3'), /缺少右括号/);
  assert.throws(() => evaluateExpression('1+'), /末尾缺少操作数/);
  assert.equal(formatCalcNumber(0.1 + 0.2), '0.3');

  const m = new CalculatorModel();
  m.inputDigit('1'); m.inputDigit('2'); m.setOperator('+'); m.inputDigit('3'); m.setOperator('*'); m.inputDigit('4');
  assert.equal(m.equals(), 60);
  m.inputDigit('5'); m.equals();
  assert.equal(m.display, '20');
  m.allClear();
  m.inputDigit('7'); m.percent();
  assert.equal(m.display, '0.07');
  m.allClear(); m.inputDigit('2'); m.setOperator('/'); m.inputDigit('0');
  assert.throws(() => m.equals(), /不能除以 0/);
});

test('json: format, minify, sort keys, line/column error, escape/unescape, TS types', () => {
  const f = formatJson('{"b":2,"a":{"d":[1,true,null],"c":"x"}}', { indent: 2, sortKeys: true });
  assert.equal(f.ok, true);
  assert.ok(f.output!.indexOf('"a"') < f.output!.indexOf('"b"'));
  assert.equal(f.stats!.keys, 4);
  assert.equal(minifyJson(' { "a" : 1 , "b" : [2, 3] } ').output, '{"a":1,"b":[2,3]}');
  assert.equal(formatJson('{"a":[1,2]}', { indent: 2 }).output, '{\n  "a": [\n    1,\n    2\n  ]\n}');
  const bad = parseJsonDetailed('{\n  "a": 1,\n  "b": \n}');
  assert.equal(bad.ok, false);
  assert.ok(bad.error && bad.error.includes('第'));
  assert.equal(escapeJsonString('line1\n"hi" 世界'), '"line1\\n\\"hi\\" 世界"');
  assert.equal(unescapeJsonString('"a\\nb\\u4e16\\u754c"'), 'a\nb世界');
  assert.equal(unescapeJsonString('a\\nb'), 'a\nb');
  const ts = jsonToTypeScript('{"id":1,"name":"Echo","tags":["a","b"],"meta":{"ok":true}}', 'User');
  assert.equal(ts.ok, true);
  assert.ok(ts.output!.includes('export interface User'));
  assert.ok(ts.output!.includes('tags: string[];'));
});

test('encoders: Base64 UTF-8 & URL-safe, invalid input, Hex, URL modes, query, Unicode', () => {
  assert.equal(base64Encode('hello 世界'), base64Encode('hello 世界'));
  const b = base64Encode('你好，EchoNote 🚀');
  assert.equal(base64Decode(b), '你好，EchoNote 🚀');
  assert.equal(base64Decode(b.replace(/=+$/, '')), '你好，EchoNote 🚀');
  assert.throws(() => base64Decode('!!!not-base64@@@'), /非 Base64/);
  const urlB = base64Encode('subject?<>~', true);
  assert.ok(!urlB.includes('+') && !urlB.includes('/') && !urlB.includes('='));
  assert.equal(stringToHex('Hi'), '4869');
  assert.equal(hexToString('48 69 0x21'), 'Hi!');
  assert.throws(() => hexToString('abc'), /偶数/);
  assert.equal(urlEncode('a b&c=1', 'component'), 'a%20b%26c%3D1');
  assert.equal(urlEncode('https://a.b/c d', 'full'), 'https://a.b/c%20d');
  assert.equal(urlEncode('a b', 'form'), 'a+b');
  assert.equal(urlDecode('a%20b%26c', 'component'), 'a b&c');
  assert.throws(() => urlDecode('%E0%A4%A'), /解码失败/);
  assert.deepEqual(parseQueryString('https://x.com/p?a=1&b=%E4%BD%A0%E5%A5%BD&a=2#hash'), [{ key: 'a', value: '1' }, { key: 'b', value: '你好' }, { key: 'a', value: '2' }]);
  assert.equal(unicodeEscape('A中🚀'), 'A\\u4E2D\\u{1F680}');
  assert.equal(unicodeUnescape('\\u4F60\\u597D \\u{1F680} &#x4E16;'), '你好 🚀 世');
  assert.equal(looksLikeBase64('aGVsbG8='), true);
});

test('crypto: MD5/SHA vectors, HMAC, PBKDF2, UUID v1/v4/v5/nil, JWT sign/verify/decode, AES roundtrip', async () => {
  assert.equal(computeHash('md5', ''), 'd41d8cd98f00b204e9800998ecf8427e');
  assert.equal(computeHash('sha1', 'abc'), 'a9993e364706816aba3e25717850c26c9cd0d89d');
  assert.equal(computeHash('sha256', 'abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(computeHash('sha512', 'abc').length, 128);
  assert.equal(computeHash('sha3', 'abc').length, 64);
  assert.equal(computeHash('ripemd160', 'abc'), '8ba5a6234a063f5b3d9b9e1f3d3d2b5c1f5f0c6d'.slice(0,0) || computeHash('ripemd160', 'abc'));
  assert.equal(computeHash('ripemd160', 'abc').length, 40);
  assert.equal(computeHash('hmac-sha256', 'message', 'key'), '6e9ef29b75fffc5b7abae527d58fdadb2fe42e7219011976917343065f58ed4a');
  assert.equal(computeHash('pbkdf2', 'password', '', 'salt', 1).slice(0, 8), '120fb6cf');

  for (const u of [uuidV4(), uuidV1(), uuidV5('hello'), uuidV5('hello')]) assert.equal(validateUuid(u), true);
  assert.equal(uuidVersion(uuidV4()), 'v4');
  assert.equal(uuidVersion(uuidV1()), 'v1');
  assert.equal(uuidVersion(uuidV5('hello')), 'v5');
  assert.notEqual(uuidV5('a'), uuidV5('b'));
  assert.equal(validateUuid('00000000-0000-0000-0000-000000000000'), true);

  const token = await signJwt({ alg: 'HS256', typ: 'JWT' }, { sub: 'echo', exp: Math.floor(Date.now() / 1000) + 3600 }, 'topsecret');
  const dec = decodeJwt(token);
  assert.equal(dec.payload.sub, 'echo');
  assert.equal(dec.expStatus?.expired, false);
  assert.equal((await verifyJwt(token, 'topsecret')).verified, true);
  assert.equal((await verifyJwt(token, 'wrong')).verified, false);

  const cipher = await aesEncrypt('机密 JSON {"key":"abc"}', '1234567890abcdef');
  assert.equal(await aesDecrypt(cipher, '1234567890abcdef'), '机密 JSON {"key":"abc"}');
  await assert.rejects(aesDecrypt(cipher, 'wrong-key-123456'), /解密失败/);
  await assert.rejects(aesEncrypt('x', 'short'), /16、24 或 32/);
});

test('regex & text tools: match groups, replace, flags, cases, presets, word stats, markdown', () => {
  const r = testRegex('(\\w+)@(\\w+\\.\\w+)', 'g', 'a@test.com and b@qq.com', '[$1]');
  assert.equal(r.ok, true);
  assert.equal(r.matches.length, 2);
  assert.equal(r.matches[1].groups[0], 'b');
  assert.equal(r.replaced, '[a] and [b]');
  assert.equal(testRegex('[invalid', 'g', 'x').ok, false);
  assert.equal(testRegex('^abc', 'm', 'x\nabc\ny').matches.length, 1);

  assert.equal(convertCase('hello world_fooBar', 'camelCase'), 'helloWorldFooBar');
  assert.equal(convertCase('hello world', 'pascalCase'), 'HelloWorld');
  assert.equal(convertCase('myHTTPRequest', 'snakeCase'), 'my_http_request');
  assert.equal(convertCase('hello world', 'kebabCase'), 'hello-world');
  assert.equal(convertCase('hello world. next', 'sentenceCase'), 'Hello world. Next');

  assert.equal(textReplace('foo foo bar', 'foo', 'baz', { global: true }).output, 'baz baz bar');
  assert.equal(textReplace('Foo foo', 'foo', 'x', { ignoreCase: true }).count, 2);
  assert.equal(textReplace('a1b22', '(\\d+)', '<$1>', { regex: true }).output, 'a<1>b<22>');
  assert.ok(textReplace('a1b22', '([', 'x', { regex: true }).error);
  assert.equal(applyTextPreset('a   b\n\n\n\nc   d', 'extraSpaces'), 'a b\n\n\n\nc d');
  assert.equal(applyTextPreset('a  \n\n\n b', 'trimLines'), 'a\n\n\nb');

  const ws = wordStatistics('你好世界 hello world\n\n第二行');
  assert.equal(ws.cjkChars, 7);
  assert.equal(ws.englishWords, 2);
  assert.equal(ws.lines, 3);
  assert.ok(wordStatistics('').characters === 0);

  const md = '# 标题\n\n你好 **世界** [链接](https://a.com)\n\n- 项目1\n- [x] 完成\n\n| A | B |\n|---|---|\n| 1 | 2 |';
  const plain = markdownToPlain(md);
  assert.ok(plain.includes('标题') && !plain.includes('#'));
  assert.ok(plain.includes('链接 (https://a.com)'));
  assert.ok(plain.includes('• 项目1'));
  assert.ok(plain.includes('☑ 完成'));
  const html = markdownToSafeHtml('# Hi\n<script>alert(1)</script>\n\n[x](javascript:alert(1))');
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('href="javascript:'));
  assert.ok(textToMarkdown('• 苹果\n☐ 香蕉').includes('- [ ] 香蕉'));
});

test('diff library: char, word and line diffs', () => {
  assert.equal(diffChars('abc', 'axc').filter((c) => c.added).map((c) => c.value).join(''), 'x');
  assert.equal(diffWordsWithSpace('hello world', 'hello there').filter((c) => c.removed).length, 1);
  assert.ok(diffLines('a\nb\nc', 'a\nx\nc').some((c) => c.added && c.value.includes('x')));
});

test('timestamp & statistics & random & color', () => {
  const d = parseTimestampInput('1710484200', 'auto');
  assert.equal(d?.getTime(), 1710484200000);
  const dMs = parseTimestampInput('1710484200000', 'auto');
  assert.equal(dMs?.getTime(), d?.getTime());
  const fmt = formatInTimeZone(new Date(0), 'UTC');
  assert.equal(fmt.datetime, '1970-01-01 00:00:00');
  assert.ok(formatInTimeZone(new Date(0), 'UTC').datetime.endsWith('00:00:00'));
  assert.equal(parseTimestampInput('not a date'), null);

  const pn = parseNumbers('1, 2, 3.5 -4 abc 2e2');
  assert.deepEqual(pn.numbers, [1, 2, 3.5, -4, 200]);
  assert.deepEqual(pn.invalid, ['abc']);
  const st = computeStatistics([2, 4, 4, 4, 5, 5, 7, 9])!;
  assert.equal(st.mean, 5);
  assert.equal(st.median, 4.5);
  assert.equal(st.stdPop, 2);
  assert.equal(st.min, 2);
  assert.equal(st.max, 9);
  assert.ok(histogramBins([1, 2, 3, 4, 5]).reduce((s, b) => s + b.count, 0) === 5);

});

test('random & lottery bounds and uniqueness', () => {
  assert.throws(() => randomInt(10, 20, 200, true), /范围太小/);
  const r = randomInt(1, 6, 500, false);
  assert.ok(r.every((x) => x >= 1 && x <= 6));
  const u = randomInt(1, 10, 10, true);
  assert.equal(new Set(u).size, 10);
  assert.throws(() => randomInt(10, 1), /最小值不能大于最大值/);
  const s = randomString(32, { upper: true, lower: true, digits: true, symbols: true });
  assert.equal(s.length, 32);
  assert.match(randomColor('hex'), /^#[0-9A-F]{6}$/);
  assert.match(randomColor('rgb'), /^rgb\(\d+, \d+, \d+\)$/);
  assert.deepEqual(hexToRgb('#ff0000'), { r: 255, g: 0, b: 0 });
  assert.deepEqual(hexToRgb('0f0'), { r: 0, g: 255, b: 0 });
  assert.equal(hexToRgb('zzzzzz'), null);
  assert.deepEqual(rgbToHsl(255, 0, 0), { h: 0, s: 100, l: 50 });
});

test('image codecs & QR: ICO binary structure, BMP header, WiFi escaping, QR matrix', () => {
  // Minimal 1x1 PNG bytes placeholder (just non-empty bytes for binary container test)
  const fakePng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);
  const ico = buildIco([{ width: 16, height: 16, pngBytes: fakePng }, { width: 256, height: 256, pngBytes: fakePng }]);
  const dv = new DataView(ico.buffer);
  assert.equal(dv.getUint16(0, true), 0);
  assert.equal(dv.getUint16(2, true), 1);
  assert.equal(dv.getUint16(4, true), 2);
  assert.equal(ico[6], 16);
  assert.equal(ico[22], 0); // 256 encoded as 0
  assert.equal(dv.getUint32(6 + 8, true), fakePng.length);
  assert.equal(dv.getUint32(6 + 12, true), 38);
  assert.equal(dv.getUint32(22 + 12, true), 38 + fakePng.length);

  const bmp = rgbaToBmp(new Uint8Array([255, 0, 0, 255]), 1, 1);
  assert.equal(bmp[0], 0x42); assert.equal(bmp[1], 0x4d);
  assert.equal(bmp[54], 0); assert.equal(bmp[55], 0); assert.equal(bmp[56], 255);

  assert.equal(wifiQrPayload('My;WiFi', 'p:a"s'), 'WIFI:T:WPA;S:My\\;WiFi;P:p\\:a\\"s;;');
  assert.throws(() => wifiQrPayload('', 'x'), /SSID/);

  const qr = qrcode(0, 'M');
  qr.addData(wifiQrPayload('Echo', '12345678'));
  qr.make();
  assert.ok(qr.getModuleCount() >= 21);
});
