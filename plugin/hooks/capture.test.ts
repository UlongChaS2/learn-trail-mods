import { expect, test } from 'claude-code/testing'

import type { Trail, Trails } from '../types'
import { captureAnswer } from './register'

const trail = (id: string, over: Partial<Trail> = {}): Trail => ({
  title: `주제 ${id}`,
  id,
  slug: id,
  items: ['가', '나', '다'],
  cursor: 0,
  done: [],
  notes: {},
  touchedAt: 0,
  ...over,
})

/** 부모 1번의 1번 항목에서 갈라진 곁가지 1a. 지금 주제는 부모다 — 답을 줍는 훅이 본 옛 화면 */
const stale = (over: Partial<Trails> = {}): Trails => ({
  on: true,
  current: '1',
  nextNo: 2,
  collapsed: [],
  kept: [],
  byTopic: {
    '1': trail('1', { notes: { '0': '부모 1번 본문', '1': '부모 2번 본문' } }),
    '1a': trail('1a', { items: ['목적', '스레드'], parent: { id: '1', at: 0 } }),
  },
  ...over,
})

const body = (head: string) => `${head}\n${'설명 문장이 이어진다. '.repeat(8)}`

test('곁가지에 담은 답은 곁가지 항목별 본문이 되고 부모 본문은 그대로다', () => {
  const all = stale()
  const text = [body('## 1. 목적'), body('## 2. 스레드')].join('\n')

  const next = captureAnswer(all, '1a', text)

  expect(next?.byTopic['1a']?.notes['0']).toContain('## 1. 목적')
  expect(next?.byTopic['1a']?.notes['1']).toContain('## 2. 스레드')
  expect(next?.byTopic['1a']?.cursor).toBe(1)
  expect(next?.byTopic['1a']?.done).toEqual([0])
  expect(next?.byTopic['1']).toEqual(all.byTopic['1'])
  expect(next?.current).toBe('1')
})

test('머리말 없는 답은 그 주제의 지금 항목 하나에 담는다', () => {
  const all = stale()
  const text = body('머리말 없이 한 덩어리로 쓴 답')

  const next = captureAnswer(all, '1a', text)

  expect(next?.byTopic['1a']?.notes).toEqual({ '0': text })
  expect(next?.byTopic['1']).toEqual(all.byTopic['1'])
})

test('꺼져 있거나 목차가 끝났거나 짧은 답이면 담지 않는다', () => {
  const text = body('## 1. 목적')
  expect(captureAnswer(stale({ on: false }), '1a', text)).toBeUndefined()
  expect(captureAnswer(stale(), '없는주제', text)).toBeUndefined()
  const ended = stale()
  ended.byTopic['1a'] = trail('1a', { cursor: -1 })
  expect(captureAnswer(ended, '1a', text)).toBeUndefined()
  // 한두 줄짜리 맞장구는 본문이 아니다
  expect(captureAnswer(stale(), '1a', '네, 맞습니다.')).toBeUndefined()
})

test('focus 로 짚은 항목에 다시 답하면 그 항목에만 덧붙고 다른 항목은 그대로다', () => {
  const all = stale()
  const text = [body('**1) 첫 질문**'), body('**2) 둘째 질문**'), body('**3) 셋째 질문**')].join('\n')

  const next = captureAnswer(all, '1', text, 0)

  expect(next?.byTopic['1']?.notes['0']).toBe(`부모 1번 본문\n\n---\n\n${text}`)
  expect(next?.byTopic['1']?.notes['1']).toBe('부모 2번 본문')
  expect(next?.byTopic['1']?.notes['2']).toBeUndefined()
})
