import { describe, expect, test } from 'bun:test'
import { children, textOf } from './dom'
import { parseXml } from './xml'

function root(text: string) {
  const parsed = parseXml(text)
  if (!parsed.ok) throw new Error(parsed.detail)
  return parsed.root
}

describe('parseXml accepts the subset', () => {
  test('declaration, quotes, entities, character references', () => {
    const r = root(`<?xml version="1.0" encoding="UTF-8"?>\n<a:r xmlns:a='urn:a' k='v&amp;w' j="&#65;&#x42;"> t&lt;&apos;&quot;&gt; </a:r>\n`)
    expect(r.ns).toBe('urn:a')
    expect(r.local).toBe('r')
    expect(r.attrs.map((a) => a.value)).toEqual(['v&w', 'AB'])
    expect(textOf(r)).toBe(' t<\'"> ')
    expect(r.nsDecls).toEqual([{ prefix: 'a', uri: 'urn:a' }])
  })

  test('namespaces, default namespace and attribute namespaces resolve', () => {
    const r = root('<r xmlns="urn:d" xmlns:p="urn:p" p:k="1" k="2"><c/><p:c xmlns=""><d/></p:c></r>')
    expect(r.ns).toBe('urn:d')
    expect(r.attrs.map((a) => [a.ns, a.local])).toEqual([['urn:p', 'k'], ['', 'k']])
    const [c, pc] = r.children
    if (typeof c === 'string' || typeof pc === 'string' || c === undefined || pc === undefined) throw new Error('shape')
    expect(c.ns).toBe('urn:d')
    expect(pc.ns).toBe('urn:p')
    expect(children(pc, '', 'd')).toHaveLength(1)
    expect(c.parent).toBe(r)
  })

  test('line ends and attribute whitespace are normalized, character references are kept', () => {
    const r = root('<r a="x\r\ny\tz&#9;">l1\r\nl2\rl3&#13;</r>')
    expect(r.attrs[0]?.value).toBe('x y z\t')
    expect(textOf(r)).toBe('l1\nl2\nl3\r')
  })

  test('self-closing root', () => {
    expect(root('<r/>').children).toEqual([])
  })
})

describe('parseXml refuses everything else with saml_xml', () => {
  const cases: [string, string][] = [
    ['doctype', '<!DOCTYPE r><r/>'],
    ['comment', '<r><!-- c --></r>'],
    ['cdata', '<r><![CDATA[x]]></r>'],
    ['processing instruction', '<r><?pi x?></r>'],
    ['second declaration', '<?xml version="1.0"?><?xml version="1.0"?><r/>'],
    ['undeclared entity', '<r>&nbsp;</r>'],
    ['entity without semicolon', '<r>&amp</r>'],
    ['bad character reference', '<r>&#0;</r>'],
    ['duplicate attribute', '<r a="1" a="2"/>'],
    ['duplicate expanded attribute', '<r xmlns:p="u" xmlns:q="u" p:a="1" q:a="2"/>'],
    ['unbound prefix', '<p:r/>'],
    ['unbound attribute prefix', '<r p:a="1"/>'],
    ['mismatched tags', '<a><b></a></b>'],
    ['unclosed', '<a><b></b>'],
    ['content after root', '<a/><b/>'],
    ['text after root', '<a/>x'],
    ['text before root', 'x<a/>'],
    ['lt in attribute', '<a b="<"/>'],
    ['unquoted attribute', '<a b=1/>'],
    ['missing space between attributes', '<a b="1"c="2"/>'],
    ['empty input', ''],
    ['empty prefix binding', '<a xmlns:p=""/>'],
  ]
  test.each(cases)('%s', (_name, text) => {
    const parsed = parseXml(text)
    expect(parsed.ok).toBe(false)
    if (!parsed.ok) expect(parsed.code).toBe('saml_xml')
  })

  test('input above 256 KB', () => {
    const parsed = parseXml(`<r>${'a'.repeat(256 * 1024)}</r>`)
    expect(parsed.ok).toBe(false)
  })

  test('nesting limit is 64', () => {
    const nested = (n: number) => '<a>'.repeat(n) + '</a>'.repeat(n)
    expect(parseXml(nested(64)).ok).toBe(true)
    expect(parseXml(nested(65)).ok).toBe(false)
  })

  test('failure detail never repeats the document', () => {
    const parsed = parseXml('<r>&secret_value;</r>')
    expect(parsed.ok ? '' : parsed.detail).not.toContain('secret_value')
  })
})
