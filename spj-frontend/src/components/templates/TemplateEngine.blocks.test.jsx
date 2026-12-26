import { describe, it, expect } from 'vitest'
import React from 'react'
import { renderToString } from 'react-dom/server'
import TemplateEngine, { KNOWN_BLOCK_TYPES } from './TemplateEngine'

describe('TemplateEngine blocks/safeData defined', () => {
  it('renders templateConfig.blocks without ReferenceError', () => {
    const cfg = { id: 't', orientation: 'portrait', blocks: [{ type: 'header', title: 'HALO' }] }
    const html = renderToString(<TemplateEngine templateConfig={cfg} data={{ a: 1 }} mode="print" />)
    expect(typeof html).toBe('string'); expect(html.length).toBeGreaterThan(0)
  })
  it('empty blocks ok + missing template ok', () => {
    expect(renderToString(<TemplateEngine templateConfig={{ id:'x', blocks: [] }} data={{}} mode="print" />)).toBeTruthy()
    expect(renderToString(<TemplateEngine templateConfig={null} />)).toContain('Template tidak ditemukan')
    expect(KNOWN_BLOCK_TYPES.length).toBeGreaterThan(0)
  })
})
