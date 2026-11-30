import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeHtml, plainText, highlights, terms, toAnkiFront, oneLine, parseHtml, hasFormatting, isEmptyHtml } from '../../src/core/richtext.js';

test('sanitize remove scripts, eventos e tags estranhas', () => {
  const out = sanitizeHtml('<b onclick="x()">oi</b><script>alert(1)</script><img src=x onerror=y><a href="javascript:1">link</a>');
  assert.equal(out, '<b>oi</b>link');
});

test('sanitize mantém cor, cor do sublinhado e termos com nota', () => {
  const html = '<span style="color: rgb(255, 0, 0); position:absolute">red</span> <u style="text-decoration-color:#0ff">x</u> <span class="term evil" data-note="nota &quot;aqui&quot;">t</span>';
  const out = sanitizeHtml(html);
  assert.match(out, /<span style="color: rgb\(255, 0, 0\)">red<\/span>/);
  assert.match(out, /<u style="text-decoration-color: #0ff">x<\/u>/);
  assert.match(out, /<span class="term" data-note="nota &quot;aqui&quot;">t<\/span>/);
  assert.doesNotMatch(out, /position/);
});

test('sanitize bloqueia url() em estilos', () => {
  assert.equal(sanitizeHtml('<span style="color:red;background-color:url(http://x)">a</span>'), '<span style="color: red">a</span>');
});

test('font color vira span', () => {
  assert.equal(sanitizeHtml('<font color="#ff0000">a</font>'), '<span style="color: #ff0000">a</span>');
});

test('plainText ignora notas e converte blocos', () => {
  assert.equal(plainText('<div>I <span class="term" data-note="explicação">gave up</span></div><div>on it</div>'), 'I gave up\non it');
  assert.equal(oneLine('<div>a</div><div>b&nbsp;c</div>'), 'a b c');
  assert.equal(plainText('Tom &amp; Jerry &lt;3'), 'Tom & Jerry <3');
});

test('highlights agrupa trechos formatados vizinhos', () => {
  assert.deepEqual(highlights('I <b>ran</b> <i>out</i> of time and <u>gave up</u>.'), ['ran out', 'gave up']);
  assert.deepEqual(highlights('No formatting here'), []);
  assert.deepEqual(highlights('<span style="color: red">color</span> works'), ['color']);
  assert.deepEqual(highlights('<span style="font-weight: 700">bold</span> span'), ['bold']);
  assert.deepEqual(highlights('<span class="term" data-note="x">term</span> too'), ['term']);
  assert.equal(hasFormatting('<span style="font-size: 20px">big</span>'), false);
});

test('terms e toAnkiFront', () => {
  const html = 'She <span class="term" data-note="desistiu">gave up</span> fast';
  assert.deepEqual(terms(html), [{ text: 'gave up', note: 'desistiu' }]);
  const front = toAnkiFront(html);
  assert.match(front, /↳ <b>gave up<\/b>: desistiu/);
  assert.equal(toAnkiFront('plain'), 'plain');
});

test('parser tolera HTML quebrado', () => {
  assert.equal(plainText('<b>abc<i>def</b>ghi'), 'abcdefghi');
  assert.equal(plainText('a < b'), 'a < b');
  assert.ok(parseHtml('<div><span>').children.length === 1);
  assert.equal(isEmptyHtml('<div><br></div>'), true);
});
