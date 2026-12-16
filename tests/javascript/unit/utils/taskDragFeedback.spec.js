import {
	beginTaskDragFeedback,
	claimTaskDragDrop,
	clearTaskDragFeedback,
	disableNativeDragPreview,
	isTaskDragDropClaimed,
	revealTaskDragItems,
	TASK_DRAG_HIDDEN_CLASS,
	TASK_DRAG_TOOLTIP_ATTRIBUTE,
} from '../../../../src/utils/taskDragFeedback.js'

import { afterEach, describe, expect, it, vi } from 'vitest'

const createTaskItem = (uri) => {
	const item = document.createElement('li')
	item.classList.add('task-item')
	item.setAttribute('task-id', uri)
	document.body.appendChild(item)
	return item
}

const getTooltip = () => document.querySelector(`[${TASK_DRAG_TOOLTIP_ATTRIBUTE}]`)

describe('utils/taskDragFeedback.js', () => {
	'use strict'

	afterEach(() => {
		clearTaskDragFeedback()
		vi.useRealTimers()
		document.body.innerHTML = ''
	})

	describe('disableNativeDragPreview', () => {
		it('sets a transparent image as native drag image', () => {
			const dataTransfer = { setDragImage: vi.fn() }

			expect(disableNativeDragPreview(dataTransfer)).toBe(true)
			expect(dataTransfer.setDragImage).toHaveBeenCalledTimes(1)
			const [image, offsetX, offsetY] = dataTransfer.setDragImage.mock.calls[0]
			expect(image.tagName).toBe('IMG')
			expect(offsetX).toBe(0)
			expect(offsetY).toBe(0)
		})

		it('returns false without a usable dataTransfer or if setDragImage throws', () => {
			expect(disableNativeDragPreview(null)).toBe(false)
			expect(disableNativeDragPreview({})).toBe(false)
			const failing = {
				setDragImage: vi.fn(() => {
					throw new Error('Not implemented.')
				}),
			}
			expect(disableNativeDragPreview(failing)).toBe(false)
		})
	})

	describe('beginTaskDragFeedback', () => {
		it('hides the selected tasks and shows the tooltip below the pointer', () => {
			const elements = [createTaskItem('a.ics'), createTaskItem('b.ics')]

			expect(beginTaskDragFeedback({ elements, count: 2, x: 120, y: 80 })).toBe(true)

			elements.forEach(element => {
				expect(element.classList.contains(TASK_DRAG_HIDDEN_CLASS)).toBe(true)
			})
			const tooltip = getTooltip()
			expect(tooltip).not.toBeNull()
			expect(tooltip.textContent).toContain('2')
			expect(parseFloat(tooltip.style.left)).toBe(120)
			expect(parseFloat(tooltip.style.top)).toBe(80 + 16)
			expect(tooltip.style.pointerEvents).toBe('none')
		})

		it('moves the tooltip with the pointer', () => {
			const elements = [createTaskItem('a.ics'), createTaskItem('b.ics')]
			beginTaskDragFeedback({ elements, count: 2, x: 120, y: 80 })

			document.dispatchEvent(new MouseEvent('dragover', { clientX: 300, clientY: 200 }))

			const tooltip = getTooltip()
			expect(parseFloat(tooltip.style.left)).toBe(300)
			expect(parseFloat(tooltip.style.top)).toBe(200 + 16)

			// Coordinates (0, 0) from Firefox's drag event are ignored.
			document.dispatchEvent(new MouseEvent('dragover', { clientX: 0, clientY: 0 }))
			expect(parseFloat(tooltip.style.left)).toBe(300)
			expect(parseFloat(tooltip.style.top)).toBe(200 + 16)
		})

		it('clears a previous drag feedback before starting a new one', () => {
			const first = [createTaskItem('a.ics'), createTaskItem('b.ics')]
			beginTaskDragFeedback({ elements: first, count: 2, x: 10, y: 20 })

			const second = [createTaskItem('c.ics'), createTaskItem('d.ics')]
			beginTaskDragFeedback({ elements: second, count: 2, x: 30, y: 40 })

			expect(first[0].classList.contains(TASK_DRAG_HIDDEN_CLASS)).toBe(false)
			expect(second[0].classList.contains(TASK_DRAG_HIDDEN_CLASS)).toBe(true)
			expect(document.querySelectorAll(`[${TASK_DRAG_TOOLTIP_ATTRIBUTE}]`)).toHaveLength(1)
		})
	})

	describe('drag end handling', () => {
		it('removes the tooltip and reveals the tasks again if no drop claimed the drag', async () => {
			vi.useFakeTimers()
			const elements = [createTaskItem('a.ics'), createTaskItem('b.ics')]
			beginTaskDragFeedback({ elements, count: 2, x: 10, y: 20 })

			document.dispatchEvent(new Event('dragend'))

			expect(getTooltip()).toBeNull()
			expect(elements[0].classList.contains(TASK_DRAG_HIDDEN_CLASS)).toBe(true)

			await vi.advanceTimersByTimeAsync(1)

			expect(elements[0].classList.contains(TASK_DRAG_HIDDEN_CLASS)).toBe(false)
			expect(elements[1].classList.contains(TASK_DRAG_HIDDEN_CLASS)).toBe(false)
		})

		it('keeps the tasks hidden after dragend when a drop target claimed the drag', () => {
			const elements = [createTaskItem('a.ics'), createTaskItem('b.ics')]
			beginTaskDragFeedback({ elements, count: 2, x: 10, y: 20 })

			expect(claimTaskDragDrop()).toBe(true)
			expect(isTaskDragDropClaimed()).toBe(true)

			document.dispatchEvent(new Event('dragend'))

			expect(getTooltip()).toBeNull()
			expect(elements[0].classList.contains(TASK_DRAG_HIDDEN_CLASS)).toBe(true)
		})

		it('reports false when claiming without an active drag', () => {
			expect(claimTaskDragDrop()).toBe(false)
			expect(isTaskDragDropClaimed()).toBe(false)
		})
	})

	describe('revealTaskDragItems', () => {
		it('removes the hidden class of the existing task items', () => {
			const elements = [createTaskItem('a.ics'), createTaskItem('b.ics')]
			beginTaskDragFeedback({ elements, count: 2, x: 10, y: 20 })

			expect(revealTaskDragItems(['a.ics', 'b.ics'])).toBe(true)

			elements.forEach(element => {
				expect(element.classList.contains(TASK_DRAG_HIDDEN_CLASS)).toBe(false)
			})
			expect(getTooltip()).toBeNull()
			expect(isTaskDragDropClaimed()).toBe(false)
		})

		it('fades in newly rendered task items in the target list', async () => {
			const elements = [createTaskItem('a.ics'), createTaskItem('b.ics')]
			beginTaskDragFeedback({ elements, count: 2, x: 10, y: 20 })
			document.body.innerHTML = ''
			const targetElements = [createTaskItem('a.ics'), createTaskItem('b.ics')]

			revealTaskDragItems(['a.ics', 'b.ics'])

			targetElements.forEach(element => {
				expect(element.classList.contains(TASK_DRAG_HIDDEN_CLASS)).toBe(true)
			})

			await new Promise(resolve => requestAnimationFrame(resolve))

			targetElements.forEach(element => {
				expect(element.classList.contains(TASK_DRAG_HIDDEN_CLASS)).toBe(false)
			})
		})

		it('returns false without an active drag feedback', () => {
			expect(revealTaskDragItems(['a.ics'])).toBe(false)
		})
	})

	describe('clearTaskDragFeedback', () => {
		it('removes the tooltip and reveals the hidden tasks', () => {
			const elements = [createTaskItem('a.ics'), createTaskItem('b.ics')]
			beginTaskDragFeedback({ elements, count: 2, x: 10, y: 20 })

			clearTaskDragFeedback()

			expect(getTooltip()).toBeNull()
			expect(elements[0].classList.contains(TASK_DRAG_HIDDEN_CLASS)).toBe(false)
		})
	})
})
