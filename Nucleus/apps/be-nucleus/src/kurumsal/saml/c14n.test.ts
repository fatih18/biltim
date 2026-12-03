import { describe, expect, test } from 'bun:test'
import { canonicalize } from './c14n'
import { childElements } from './dom'
import { parseXml, type XmlElement } from './xml'

function root(text: string): XmlElement {
  const parsed = parseXml(text)
  if (!parsed.ok) throw new Error(parsed.detail)
  return parsed.root
}

function first(element: XmlElement, index = 0): XmlElement {
  const child = childElements(element)[index]
  if (child === undefined) throw new Error('no child')
  return child
}

describe('exclusive canonicalization', () => {
  test('specification section 2.2 style example: only visibly used declarations', () => {
    const doc = root(
      '<n0:local xmlns:n0="foo:bar" xmlns:n3="ftp://example.org">\n  <n1:elem2 xmlns:n1="http://example.net" xml:lang="en">\n    <n3:stuff xmlns:n3="ftp://example.org"/>\n  </n1:elem2>\n</n0:local>',
    )
    expect(canonicalize(first(doc))).toBe(
      '<n1:elem2 xmlns:n1="http://example.net" xml:lang="en">\n    <n3:stuff xmlns:n3="ftp://example.org"></n3:stuff>\n  </n1:elem2>',
    )
    expect(canonicalize(doc)).toBe(
      '<n0:local xmlns:n0="foo:bar">\n  <n1:elem2 xmlns:n1="http://example.net" xml:lang="en">\n    <n3:stuff xmlns:n3="ftp://example.org"></n3:stuff>\n  </n1:elem2>\n</n0:local>',
    )
  })

  test('declarations are written where first used; subtree apex inherits from ancestors', () => {
    const doc = root('<a:x xmlns:a="urn:a" xmlns:b="urn:b"><a:y b:k="1" xmlns:c="urn:c"><c:z/></a:y></a:x>')
    expect(canonicalize(doc)).toBe('<a:x xmlns:a="urn:a"><a:y xmlns:b="urn:b" b:k="1"><c:z xmlns:c="urn:c"></c:z></a:y></a:x>')
    expect(canonicalize(first(doc))).toBe('<a:y xmlns:a="urn:a" xmlns:b="urn:b" b:k="1"><c:z xmlns:c="urn:c"></c:z></a:y>')
  })

  test('default namespace, including xmlns=""', () => {
    const doc = root('<root xmlns="urn:d"><child xmlns=""><g xmlns="urn:e"/></child><h/></root>')
    expect(canonicalize(doc)).toBe('<root xmlns="urn:d"><child xmlns=""><g xmlns="urn:e"></g></child><h></h></root>')
  })

  test('redundant redeclaration is dropped, a changed binding is kept', () => {
    expect(canonicalize(root('<p:a xmlns:p="urn:p"><p:b xmlns:p="urn:p"/></p:a>'))).toBe('<p:a xmlns:p="urn:p"><p:b></p:b></p:a>')
    expect(canonicalize(root('<p:a xmlns:p="urn:p"><p:b xmlns:p="urn:q"/></p:a>'))).toBe('<p:a xmlns:p="urn:p"><p:b xmlns:p="urn:q"></p:b></p:a>')
  })

  test('declarations sorted default first then by prefix; attributes by namespace then local name', () => {
    const doc = root('<e xmlns:z="urn:z" xmlns:b="urn:b" xmlns="urn:d" z:p="1" b:q="2" a="3" z:a="4"><z:i/><b:i/></e>')
    expect(canonicalize(doc)).toBe(
      '<e xmlns="urn:d" xmlns:b="urn:b" xmlns:z="urn:z" a="3" b:q="2" z:a="4" z:p="1"><z:i></z:i><b:i></b:i></e>',
    )
  })

  test('escaping in text and attribute values', () => {
    const doc = root('<e a="&lt;&gt;&amp;&quot;&#9;&#10;&#13;\'" >text &amp; &lt; &gt; &#13; "q"</e>')
    expect(canonicalize(doc)).toBe('<e a="&lt;>&amp;&quot;&#x9;&#xA;&#xD;\'">text &amp; &lt; &gt; &#xD; "q"</e>')
  })

  test('the xml prefix is never declared', () => {
    expect(canonicalize(root('<a xml:lang="en"/>'))).toBe('<a xml:lang="en"></a>')
  })

  test('omit leaves out one descendant and keeps the surrounding text', () => {
    const doc = root('<r><k/>t<s Id="1"/>u</r>')
    expect(canonicalize(doc, { omit: first(doc, 1) })).toBe('<r><k></k>tu</r>')
  })

  test('inclusive prefixes are written when in scope', () => {
    const doc = root('<a xmlns:p="urn:p" xmlns:q="urn:q"><b/></a>')
    expect(canonicalize(doc, { inclusivePrefixes: ['q'] })).toBe('<a xmlns:q="urn:q"><b></b></a>')
    expect(canonicalize(doc, { inclusivePrefixes: ['#default', 'p', 'q', 'missing'] })).toBe(
      '<a xmlns:p="urn:p" xmlns:q="urn:q"><b></b></a>',
    )
  })

  test('empty elements are written as start and end tag', () => {
    expect(canonicalize(root('<a><b/><c></c></a>'))).toBe('<a><b></b><c></c></a>')
  })
})
