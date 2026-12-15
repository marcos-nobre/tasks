/**
 * Nextcloud - Tasks
 *
 * This library is free software; you can redistribute it and/or
 * modify it under the terms of the GNU AFFERO GENERAL PUBLIC LICENSE
 * License as published by the Free Software Foundation; either
 * version 3 of the License, or any later version.
 *
 * This library is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU AFFERO GENERAL PUBLIC LICENSE for more details.
 *
 * You should have received a copy of the GNU Affero General Public
 * License along with this library. If not, see <http://www.gnu.org/licenses/>.
 *
 */

export const TASK_DRAG_IMAGE_ATTRIBUTE = 'data-tasks-drag-image'
export const TASK_DRAG_IMAGE_MAX_HEIGHT = 400
export const TASK_DRAG_IMAGE_PADDING = 6
export const TASK_DRAG_IMAGE_ITEM_CLASS = 'task-item--drag-image'

const FALLBACK_WIDTH = 300
const FALLBACK_ROW_HEIGHT = 44
const REMOVED_CLASSES = [
	'task-item--subtasks-visible',
	'task-item--input-visible',
	'sortable-chosen',
	'sortable-ghost',
	'sortable-drag',
	'sortable-fallback',
]

let currentDragImage = null
let dragEndListener = null
let removalFrame = null

/**
 * Clamps a number between a minimum and a maximum.
 *
 * @param {number} value The value to clamp
 * @param {number} min The minimum value
 * @param {number} max The maximum value
 * @return {number} The clamped value
 */
function clamp(value, min, max) {
	return Math.min(Math.max(value, min), max)
}

/**
 * Returns the layout rectangle of an element with safe fallbacks.
 *
 * @param {HTMLElement} element The element
 * @return {{ width: number, height: number, left: number, top: number }} The rectangle
 */
function getRect(element) {
	const rect = element?.getBoundingClientRect?.()
	return {
		width: rect?.width ?? 0,
		height: rect?.height ?? 0,
		left: rect?.left ?? 0,
		top: rect?.top ?? 0,
	}
}

/**
 * Removes ids, draggable attributes, subtasks and SortableJS classes from a
 * cloned task item, so the drag image only contains the visible task rows.
 *
 * @param {HTMLElement} clone The cloned task item
 */
function cleanTaskDragItem(clone) {
	clone.removeAttribute('id')
	clone.removeAttribute('draggable')
	clone.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'))
	clone.querySelectorAll('[draggable]').forEach(element => element.removeAttribute('draggable'))
	clone.querySelectorAll('.task-item__subtasks, .task-item__input').forEach(element => element.remove())
	clone.classList.remove(...REMOVED_CLASSES)
	clone.querySelectorAll(`.${REMOVED_CLASSES.join(', .')}`).forEach(element => {
		element.classList.remove(...REMOVED_CLASSES)
	})
}

/**
 * Clones a rendered task item for the drag image.
 *
 * @param {HTMLElement} taskItem The rendered task item
 * @param {number|null} width The width of the drag image
 * @return {HTMLElement} The cloned task item
 */
export function cloneTaskDragItem(taskItem, width = null) {
	const clone = taskItem.cloneNode(true)
	cleanTaskDragItem(clone)
	clone.classList.add(TASK_DRAG_IMAGE_ITEM_CLASS)
	clone.style.position = 'relative'
	clone.style.margin = '0'
	if (width) {
		clone.style.width = `${width}px`
	}
	return clone
}

/**
 * Builds the element used as drag image for a group of selected tasks.
 *
 * The element contains a clone of every selected task row. If the image would
 * be taller than `maxHeight`, its content is scaled proportionally to fit.
 *
 * @param {Array<HTMLElement>} taskItems The rendered task items in display order
 * @param {object} [options] The options
 * @param {HTMLElement|null} [options.draggedItem] The dragged task item
 * @param {number} [options.maxHeight] The maximum height of the drag image
 * @return {object|null} The drag image description or null without items
 */
export function buildTaskDragImage(taskItems, { draggedItem = null, maxHeight = TASK_DRAG_IMAGE_MAX_HEIGHT } = {}) {
	const items = Array.isArray(taskItems) ? taskItems.filter(item => item) : []
	if (items.length === 0) {
		return null
	}
	const referenceItem = draggedItem && items.includes(draggedItem) ? draggedItem : items[0]
	const referenceRect = getRect(referenceItem)
	const width = referenceRect.width || FALLBACK_WIDTH
	const rowHeight = referenceRect.height || FALLBACK_ROW_HEIGHT
	const naturalHeight = items.length * rowHeight
	const padding = TASK_DRAG_IMAGE_PADDING
	const maxContentHeight = maxHeight > 0 ? Math.max(maxHeight - padding * 2, 0) : 0
	const scale = maxContentHeight > 0 && naturalHeight > maxContentHeight
		? maxContentHeight / naturalHeight
		: 1
	const contentHeight = scale === 1 ? naturalHeight : maxContentHeight
	const height = contentHeight + padding * 2

	const element = document.createElement('div')
	element.setAttribute(TASK_DRAG_IMAGE_ATTRIBUTE, '')
	element.setAttribute('aria-hidden', 'true')
	// The browser ignores drag images which are hidden or positioned outside of
	// the viewport, so the element has to be rendered inside the viewport while
	// the browser takes the snapshot. It is removed again before the next paint.
	element.style.position = 'fixed'
	element.style.top = '0'
	element.style.left = '0'
	element.style.zIndex = '2147483647'
	element.style.boxSizing = 'border-box'
	element.style.width = `${width * scale + padding * 2}px`
	element.style.height = `${height}px`
	element.style.padding = `${padding}px`
	element.style.overflow = 'hidden'
	element.style.pointerEvents = 'none'
	element.style.borderRadius = 'var(--border-radius-large)'
	element.style.background = 'var(--color-main-background)'
	element.style.boxShadow = '0 2px 8px var(--color-box-shadow)'

	const content = document.createElement('div')
	content.style.position = 'relative'
	content.style.width = `${width}px`
	content.style.transformOrigin = 'top left'
	if (scale !== 1) {
		content.style.transform = `scale(${scale})`
	}
	element.appendChild(content)

	const rows = items.map(taskItem => {
		const clone = cloneTaskDragItem(taskItem, width)
		content.appendChild(clone)
		return { taskItem, clone }
	})
	const draggedRow = rows.find(row => row.taskItem === draggedItem) ?? null

	return {
		element,
		content,
		scale,
		rows,
		draggedRow,
		width,
		rowHeight,
		padding,
		height,
	}
}

/**
 * Returns true if the pointer position of a drag event is usable.
 *
 * @param {number} pointerX The x coordinate
 * @param {number} pointerY The y coordinate
 * @return {boolean} If the pointer position is known
 */
function isPointerKnown(pointerX, pointerY) {
	return Number.isFinite(pointerX)
		&& Number.isFinite(pointerY)
		&& (pointerX !== 0 || pointerY !== 0)
}

/**
 * Registers the one time cleanup of the drag image after the drag ended.
 */
function watchDragEnd() {
	if (dragEndListener) {
		return
	}
	dragEndListener = () => clearTaskDragImage()
	document.addEventListener('dragend', dragEndListener, { once: true })
}

/**
 * Removes a drag image element from the DOM.
 *
 * @param {HTMLElement} element The drag image element
 */
function removeDragImageElement(element) {
	if (element?.parentNode) {
		element.parentNode.removeChild(element)
	}
	if (currentDragImage === element) {
		currentDragImage = null
	}
}

/**
 * Cancels the scheduled removal of the drag image.
 */
function cancelScheduledRemoval() {
	if (removalFrame === null) {
		return
	}
	if (typeof cancelAnimationFrame === 'function') {
		cancelAnimationFrame(removalFrame)
	} else {
		clearTimeout(removalFrame)
	}
	removalFrame = null
}

/**
 * Removes the drag image after the browser took the snapshot for the drag.
 *
 * @param {HTMLElement} element The drag image element
 */
function scheduleDragImageRemoval(element) {
	cancelScheduledRemoval()
	const remove = () => {
		removalFrame = null
		removeDragImageElement(element)
	}
	if (typeof requestAnimationFrame === 'function') {
		removalFrame = requestAnimationFrame(remove)
	} else {
		removalFrame = setTimeout(remove, 0)
	}
}

/**
 * Removes the current drag image from the DOM.
 */
export function clearTaskDragImage() {
	cancelScheduledRemoval()
	if (currentDragImage?.parentNode) {
		currentDragImage.parentNode.removeChild(currentDragImage)
	}
	currentDragImage = null
	if (typeof document === 'undefined') {
		return
	}
	if (dragEndListener) {
		document.removeEventListener('dragend', dragEndListener)
		dragEndListener = null
	}
	document.querySelectorAll(`[${TASK_DRAG_IMAGE_ATTRIBUTE}]`).forEach(element => element.remove())
}

/**
 * Sets the drag image of a multi-selection drag to all selected task rows.
 *
 * @param {DataTransfer} dataTransfer The dataTransfer object of the drag event
 * @param {Array<HTMLElement>} taskItems The rendered task items in display order
 * @param {object} [options] The options
 * @param {HTMLElement|null} [options.draggedElement] The dragged task item
 * @param {number} [options.pointerX] The pointer x coordinate
 * @param {number} [options.pointerY] The pointer y coordinate
 * @param {number} [options.maxHeight] The maximum height of the drag image
 * @return {boolean} If the drag image was set
 */
export function setTaskGroupDragImage(dataTransfer, taskItems, {
	draggedElement = null,
	pointerX = 0,
	pointerY = 0,
	maxHeight = TASK_DRAG_IMAGE_MAX_HEIGHT,
} = {}) {
	if (typeof document === 'undefined'
		|| !dataTransfer
		|| typeof dataTransfer.setDragImage !== 'function') {
		return false
	}
	const items = Array.isArray(taskItems) ? taskItems.filter(item => item) : []
	if (items.length < 2) {
		return false
	}
	clearTaskDragImage()
	const ghost = buildTaskDragImage(items, { draggedItem: draggedElement, maxHeight })
	if (!ghost) {
		return false
	}
	document.body.appendChild(ghost.element)

	const referenceItem = draggedElement && items.includes(draggedElement) ? draggedElement : items[0]
	const referenceRect = getRect(referenceItem)
	const rowHeight = referenceRect.height || ghost.rowHeight
	const pointerKnown = isPointerKnown(pointerX, pointerY)
	const pointerInRow = pointerKnown
		? clamp(pointerY - referenceRect.top, 0, rowHeight)
		: rowHeight / 2
	const offsetX = clamp(
		pointerKnown ? pointerX - referenceRect.left : Math.min(16, ghost.width),
		0,
		ghost.width,
	)
	const draggedRowIndex = Math.max(
		ghost.rows.findIndex(row => row.taskItem === draggedElement),
		0,
	)
	const offsetY = clamp(
		draggedRowIndex * rowHeight + pointerInRow,
		0,
		ghost.rows.length * rowHeight,
	)

	try {
		dataTransfer.setDragImage(
			ghost.element,
			Math.round(ghost.padding + offsetX * ghost.scale),
			Math.round(ghost.padding + offsetY * ghost.scale),
		)
	} catch {
		clearTaskDragImage()
		return false
	}

	currentDragImage = ghost.element
	watchDragEnd()
	scheduleDragImageRemoval(ghost.element)
	return true
}
