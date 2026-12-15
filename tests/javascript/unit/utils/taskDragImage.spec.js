import {
	buildTaskDragImage,
	clearTaskDragImage,
	cloneTaskDragItem,
	setTaskGroupDragImage,
	TASK_DRAG_IMAGE_ATTRIBUTE,
	TASK_DRAG_IMAGE_ITEM_CLASS,
	TASK_DRAG_IMAGE_PADDING,
} from '../../../../src/utils/taskDragImage.js'

import { afterEach, describe, expect, it, vi } from 'vitest'

const createRect = ({ width = 300, height = 44, left = 100, top = 50 } = {}) => {
	return {
		width,
		height,
		left,
		top,
		right: left + width,
		bottom: top + height,
		x: left,
		y: top,
		toJSON: () => {},
	}
}

const createTaskItem = (key) => {
	const item = document.createElement('li')
	item.className = 'task-item task-item--selected'
	item.dataset.taskKey = key
	item.id = `task-${key}`
	item.setAttribute('data-v-test', '')
	const body = document.createElement('div')
	body.className = 'task-item__body'
	body.id = `body-${key}`
	const summary = document.createElement('span')
	summary.textContent = `Task ${key}`
	body.appendChild(summary)
	item.appendChild(body)
	const subtasks = document.createElement('div')
	subtasks.className = 'task-item__subtasks'
	const input = document.createElement('div')
	input.className = 'task-item__input'
	subtasks.appendChild(input)
	item.appendChild(subtasks)
	return item
}

const createTaskItems = (keys, rect = createRect()) => {
	return keys.map(key => {
		const item = createTaskItem(key)
		vi.spyOn(item, 'getBoundingClientRect').mockReturnValue(rect)
		document.body.appendChild(item)
		return item
	})
}

const createDataTransfer = () => {
	return {
		setDragImage: vi.fn(),
	}
}

describe('utils/taskDragImage.js', () => {
	'use strict'

	afterEach(() => {
		clearTaskDragImage()
		document.body.innerHTML = ''
		vi.restoreAllMocks()
	})

	describe('cloneTaskDragItem', () => {
		it('removes ids, subtasks and sortable classes from the clone', () => {
			const item = createTaskItem('a')
			item.classList.add('sortable-chosen', 'sortable-ghost', 'task-item--subtasks-visible')

			const clone = cloneTaskDragItem(item, 320)

			expect(clone.id).toBe('')
			expect(clone.querySelector('#body-a')).toBeNull()
			expect(clone.querySelector('.task-item__subtasks')).toBeNull()
			expect(clone.querySelector('.task-item__input')).toBeNull()
			expect(clone.classList.contains('sortable-chosen')).toBe(false)
			expect(clone.classList.contains('sortable-ghost')).toBe(false)
			expect(clone.classList.contains('task-item--subtasks-visible')).toBe(false)
			expect(clone.classList.contains('task-item--selected')).toBe(true)
			expect(clone.classList.contains(TASK_DRAG_IMAGE_ITEM_CLASS)).toBe(true)
			expect(clone.hasAttribute('draggable')).toBe(false)
			expect(clone.getAttribute('data-v-test')).toBe('')
			expect(clone.style.width).toBe('320px')
			expect(clone.querySelector('.task-item__body')).not.toBeNull()
		})
	})

	describe('buildTaskDragImage', () => {
		it('builds an unscaled drag image with all selected tasks', () => {
			const items = createTaskItems(['a', 'b', 'c'])

			const ghost = buildTaskDragImage(items, { draggedItem: items[1] })

			expect(ghost.scale).toBe(1)
			expect(ghost.rows).toHaveLength(3)
			expect(ghost.content.children).toHaveLength(3)
			expect(ghost.content.style.transform).toBe('')
			expect(ghost.element.getAttribute(TASK_DRAG_IMAGE_ATTRIBUTE)).toBe('')
			expect(ghost.element.getAttribute('aria-hidden')).toBe('true')
			expect(ghost.element.style.position).toBe('fixed')
			expect(ghost.element.style.top).toBe('0px')
			expect(ghost.element.style.left).toBe('0px')
			expect(ghost.element.style.pointerEvents).toBe('none')
			expect(ghost.element.style.padding).toBe(`${TASK_DRAG_IMAGE_PADDING}px`)
			expect(ghost.element.style.width).toBe(`${300 + TASK_DRAG_IMAGE_PADDING * 2}px`)
			expect(ghost.element.style.height).toBe(`${132 + TASK_DRAG_IMAGE_PADDING * 2}px`)
			expect(ghost.draggedRow.taskItem).toBe(items[1])
		})

		it('scales the drag image proportionally to the maximum height', () => {
			const items = createTaskItems(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'])
			const expectedScale = (400 - TASK_DRAG_IMAGE_PADDING * 2) / (12 * 44)

			const ghost = buildTaskDragImage(items, { draggedItem: items[0] })

			expect(ghost.scale).toBeCloseTo(expectedScale)
			expect(ghost.rows).toHaveLength(12)
			expect(ghost.element.style.height).toBe('400px')
			expect(parseFloat(ghost.element.style.width))
				.toBeCloseTo(300 * expectedScale + TASK_DRAG_IMAGE_PADDING * 2)
			expect(ghost.content.style.transform).toBe(`scale(${expectedScale})`)
			expect(ghost.content.style.transformOrigin).toBe('top left')
		})

		it('returns null without task items', () => {
			expect(buildTaskDragImage([])).toBeNull()
			expect(buildTaskDragImage(null)).toBeNull()
		})
	})

	describe('setTaskGroupDragImage', () => {
		it('sets all selected tasks as drag image and cleans up on dragend', () => {
			const items = createTaskItems(['a', 'b', 'c'])
			const dataTransfer = createDataTransfer()

			const result = setTaskGroupDragImage(dataTransfer, items, {
				draggedElement: items[1],
				pointerX: 130,
				pointerY: 60,
			})

			expect(result).toBe(true)
			expect(dataTransfer.setDragImage).toHaveBeenCalledTimes(1)
			const [element, offsetX, offsetY] = dataTransfer.setDragImage.mock.calls[0]
			expect(element.getAttribute(TASK_DRAG_IMAGE_ATTRIBUTE)).toBe('')
			expect(document.body.contains(element)).toBe(true)
			expect(element.querySelectorAll('.task-item')).toHaveLength(3)
			// Pointer (130, 60) is 30px from the left and 10px inside the second row,
			// both shifted by the padding of the drag image.
			expect(offsetX).toBe(TASK_DRAG_IMAGE_PADDING + 30)
			expect(offsetY).toBe(TASK_DRAG_IMAGE_PADDING + 44 + 10)

			document.dispatchEvent(new Event('dragend'))
			expect(document.querySelector(`[${TASK_DRAG_IMAGE_ATTRIBUTE}]`)).toBeNull()
		})

		it('scales the drag image offsets proportionally', () => {
			const items = createTaskItems(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'])
			const dataTransfer = createDataTransfer()
			const expectedScale = (400 - TASK_DRAG_IMAGE_PADDING * 2) / (12 * 44)

			setTaskGroupDragImage(dataTransfer, items, {
				draggedElement: items[1],
				pointerX: 130,
				pointerY: 60,
			})

			const [, offsetX, offsetY] = dataTransfer.setDragImage.mock.calls[0]
			expect(offsetX).toBe(Math.round(TASK_DRAG_IMAGE_PADDING + 30 * expectedScale))
			expect(offsetY).toBe(Math.round(TASK_DRAG_IMAGE_PADDING + (44 + 10) * expectedScale))
		})

		it('falls back to default offsets when the pointer is unknown', () => {
			const items = createTaskItems(['a', 'b', 'c'])
			const dataTransfer = createDataTransfer()

			setTaskGroupDragImage(dataTransfer, items, { draggedElement: items[1] })

			const [, offsetX, offsetY] = dataTransfer.setDragImage.mock.calls[0]
			expect(offsetX).toBe(TASK_DRAG_IMAGE_PADDING + 16)
			expect(offsetY).toBe(TASK_DRAG_IMAGE_PADDING + 44 + 22)
		})

		it('removes the drag image after the browser took the snapshot', async () => {
			const items = createTaskItems(['a', 'b'])
			setTaskGroupDragImage(createDataTransfer(), items, { draggedElement: items[0] })
			expect(document.querySelector(`[${TASK_DRAG_IMAGE_ATTRIBUTE}]`)).not.toBeNull()

			await new Promise(resolve => requestAnimationFrame(resolve))

			expect(document.querySelector(`[${TASK_DRAG_IMAGE_ATTRIBUTE}]`)).toBeNull()
		})

		it('removes a previous drag image before creating a new one', () => {
			const items = createTaskItems(['a', 'b', 'c'])

			setTaskGroupDragImage(createDataTransfer(), items, { draggedElement: items[0] })
			setTaskGroupDragImage(createDataTransfer(), items, { draggedElement: items[0] })

			expect(document.querySelectorAll(`[${TASK_DRAG_IMAGE_ATTRIBUTE}]`)).toHaveLength(1)
		})

		it('returns false for a single task or without a usable dataTransfer', () => {
			const items = createTaskItems(['a', 'b'])

			expect(setTaskGroupDragImage(createDataTransfer(), [items[0]])).toBe(false)
			expect(setTaskGroupDragImage(null, items)).toBe(false)
			expect(setTaskGroupDragImage({}, items)).toBe(false)
			expect(document.querySelector(`[${TASK_DRAG_IMAGE_ATTRIBUTE}]`)).toBeNull()
		})

		it('returns false and cleans up if setDragImage throws', () => {
			const items = createTaskItems(['a', 'b'])
			const dataTransfer = {
				setDragImage: vi.fn(() => {
					throw new Error('Not implemented.')
				}),
			}

			expect(setTaskGroupDragImage(dataTransfer, items, { draggedElement: items[0] })).toBe(false)
			expect(document.querySelector(`[${TASK_DRAG_IMAGE_ATTRIBUTE}]`)).toBeNull()
		})
	})

	describe('clearTaskDragImage', () => {
		it('removes the current drag image from the DOM', () => {
			const items = createTaskItems(['a', 'b'])
			setTaskGroupDragImage(createDataTransfer(), items, { draggedElement: items[0] })
			expect(document.querySelector(`[${TASK_DRAG_IMAGE_ATTRIBUTE}]`)).not.toBeNull()

			clearTaskDragImage()

			expect(document.querySelector(`[${TASK_DRAG_IMAGE_ATTRIBUTE}]`)).toBeNull()
		})
	})
})
