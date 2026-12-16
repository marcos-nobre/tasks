import { updateSelection, getDraggedTaskUris, TASK_SELECTION_MIME } from '../../../../src/utils/taskSelection.js'

import { describe, expect, it } from 'vitest'

describe('utils/taskSelection.js', () => {
	'use strict'

	describe('updateSelection', () => {
		const visibleKeys = ['a', 'b', 'c', 'd', 'e']

		it('replaces the selection on a plain click', () => {
			const result = updateSelection({
				visibleKeys,
				selectedKeys: ['a', 'c'],
				anchorKey: 'a',
				clickedKey: 'c',
				mode: 'replace',
			})
			expect(result.selectedKeys).toEqual(['c'])
			expect(result.anchorKey).toBe('c')
		})

		it('adds the clicked task on a toggle click', () => {
			const result = updateSelection({
				visibleKeys,
				selectedKeys: ['a'],
				anchorKey: 'a',
				clickedKey: 'c',
				mode: 'toggle',
			})
			expect(result.selectedKeys).toEqual(['a', 'c'])
			expect(result.anchorKey).toBe('c')
		})

		it('removes the clicked task on a toggle click when it is selected', () => {
			const result = updateSelection({
				visibleKeys,
				selectedKeys: ['a', 'c'],
				anchorKey: 'a',
				clickedKey: 'c',
				mode: 'toggle',
			})
			expect(result.selectedKeys).toEqual(['a'])
			expect(result.anchorKey).toBe('c')
		})

		it('selects the range from the anchor downwards', () => {
			const result = updateSelection({
				visibleKeys,
				selectedKeys: ['a'],
				anchorKey: 'b',
				clickedKey: 'd',
				mode: 'range',
			})
			expect(result.selectedKeys).toEqual(['b', 'c', 'd'])
			expect(result.anchorKey).toBe('b')
		})

		it('selects the range from the anchor upwards', () => {
			const result = updateSelection({
				visibleKeys,
				selectedKeys: ['e'],
				anchorKey: 'd',
				clickedKey: 'b',
				mode: 'range',
			})
			expect(result.selectedKeys).toEqual(['b', 'c', 'd'])
			expect(result.anchorKey).toBe('d')
		})

		it('selects only the clicked task when the anchor is outside of the list', () => {
			const result = updateSelection({
				visibleKeys,
				selectedKeys: ['a', 'b'],
				anchorKey: 'unknown',
				clickedKey: 'c',
				mode: 'range',
			})
			expect(result.selectedKeys).toEqual(['c'])
			expect(result.anchorKey).toBe('c')
		})

		it('keeps the selection when selecting a range additively', () => {
			const result = updateSelection({
				visibleKeys,
				selectedKeys: ['a'],
				anchorKey: 'c',
				clickedKey: 'e',
				mode: 'range',
				additive: true,
			})
			expect(result.selectedKeys).toEqual(['a', 'c', 'd', 'e'])
			expect(result.anchorKey).toBe('c')
		})

		it('selects the clicked task when Shift+clicking the anchor itself', () => {
			const result = updateSelection({
				visibleKeys,
				selectedKeys: ['b', 'c'],
				anchorKey: 'b',
				clickedKey: 'b',
				mode: 'range',
			})
			expect(result.selectedKeys).toEqual(['b'])
		})
	})

	describe('getDraggedTaskUris', () => {
		const createDataTransfer = (data) => {
			return {
				getData: (type) => data[type] ?? '',
			}
		}

		it('returns the multi selection payload', () => {
			const dataTransfer = createDataTransfer({
				[TASK_SELECTION_MIME]: JSON.stringify(['a.ics', 'b.ics']),
				'text/uri': 'a.ics',
			})
			expect(getDraggedTaskUris(dataTransfer)).toEqual(['a.ics', 'b.ics'])
		})

		it('falls back to the single task uri', () => {
			const dataTransfer = createDataTransfer({
				'text/uri': 'a.ics',
			})
			expect(getDraggedTaskUris(dataTransfer)).toEqual(['a.ics'])
		})

		it('falls back to the single task uri when the selection payload is malformed', () => {
			const dataTransfer = createDataTransfer({
				[TASK_SELECTION_MIME]: 'not-json',
				'text/uri': 'a.ics',
			})
			expect(getDraggedTaskUris(dataTransfer)).toEqual(['a.ics'])
		})

		it('returns an empty array without dataTransfer', () => {
			expect(getDraggedTaskUris(null)).toEqual([])
		})
	})
})
