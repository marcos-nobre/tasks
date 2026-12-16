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

import { translatePlural as n } from '@nextcloud/l10n'

export const TASK_DRAG_HIDDEN_CLASS = 'task-item--drag-hidden'
export const TASK_DRAG_TOOLTIP_ATTRIBUTE = 'data-tasks-drag-tooltip'

const TOOLTIP_OFFSET_Y = 16
const VIEWPORT_MARGIN = 8
const TRANSPARENT_IMAGE = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw=='

let state = createEmptyState()

/**
 * Creates the empty drag feedback state.
 *
 * @return {object} The empty state
 */
function createEmptyState() {
	return {
		active: false,
		claimed: false,
		elements: [],
		tooltip: null,
		dragOverListener: null,
		dragEndListener: null,
		fallbackTimer: null,
	}
}

/**
 * Creates the tiny transparent image used to hide the native drag preview.
 *
 * @return {HTMLImageElement|null} The image or null without a document
 */
function createTransparentImage() {
	if (typeof document === 'undefined') {
		return null
	}
	const image = document.createElement('img')
	image.src = TRANSPARENT_IMAGE
	image.width = 1
	image.height = 1
	image.alt = ''
	return image
}

const transparentImage = createTransparentImage()

/**
 * Hides the native drag preview, so only the drag tooltip is visible.
 *
 * @param {DataTransfer} dataTransfer The dataTransfer of the drag event
 * @return {boolean} If the native preview was hidden
 */
export function disableNativeDragPreview(dataTransfer) {
	if (!transparentImage
		|| !dataTransfer
		|| typeof dataTransfer.setDragImage !== 'function') {
		return false
	}
	try {
		dataTransfer.setDragImage(transparentImage, 0, 0)
		return true
	} catch {
		return false
	}
}

/**
 * Returns true if the pointer coordinates are usable.
 *
 * @param {number} x The x coordinate
 * @param {number} y The y coordinate
 * @return {boolean} If the pointer is known
 */
function isUsablePointer(x, y) {
	return Number.isFinite(x) && Number.isFinite(y) && (x !== 0 || y !== 0)
}

/**
 * Positions the tooltip below the pointer, clamped to the viewport.
 *
 * @param {HTMLElement} tooltip The tooltip element
 * @param {number} x The pointer x coordinate
 * @param {number} y The pointer y coordinate
 */
function positionTooltip(tooltip, x, y) {
	let left = x
	let top = y + TOOLTIP_OFFSET_Y
	if (typeof window !== 'undefined') {
		const viewportWidth = window.innerWidth || 0
		const viewportHeight = window.innerHeight || 0
		if (viewportWidth > 0) {
			const width = tooltip.offsetWidth || tooltip.getBoundingClientRect().width || 0
			const halfWidth = width / 2
			const minLeft = Math.min(halfWidth + VIEWPORT_MARGIN, viewportWidth / 2)
			const maxLeft = Math.max(viewportWidth - halfWidth - VIEWPORT_MARGIN, viewportWidth / 2)
			left = Math.min(Math.max(left, minLeft), maxLeft)
		}
		if (viewportHeight > 0) {
			const height = tooltip.offsetHeight || tooltip.getBoundingClientRect().height || 0
			const maxTop = Math.max(viewportHeight - height - VIEWPORT_MARGIN, VIEWPORT_MARGIN)
			top = Math.min(Math.max(top, VIEWPORT_MARGIN), maxTop)
		}
	}
	tooltip.style.left = `${left}px`
	tooltip.style.top = `${top}px`
}

/**
 * Creates the tooltip shown below the pointer while dragging tasks.
 *
 * @param {number} count The number of tasks being moved
 * @return {HTMLElement} The tooltip element
 */
function createTooltip(count) {
	const tooltip = document.createElement('div')
	tooltip.setAttribute(TASK_DRAG_TOOLTIP_ATTRIBUTE, '')
	tooltip.setAttribute('role', 'status')
	tooltip.style.position = 'fixed'
	tooltip.style.zIndex = '2147483647'
	tooltip.style.pointerEvents = 'none'
	tooltip.style.transform = 'translateX(-50%)'
	tooltip.style.padding = '4px 10px'
	tooltip.style.borderRadius = 'var(--border-radius-pill, 16px)'
	tooltip.style.background = 'var(--color-primary-element)'
	tooltip.style.color = 'var(--color-primary-element-text, #fff)'
	tooltip.style.boxShadow = '0 2px 6px var(--color-box-shadow, rgba(0, 0, 0, .3))'
	tooltip.style.fontSize = '12px'
	tooltip.style.lineHeight = '1.4'
	tooltip.style.whiteSpace = 'nowrap'
	tooltip.textContent = n(
		'tasks',
		'One task being moved',
		'{count} tasks being moved',
		count,
		{ count },
	)
	return tooltip
}

/**
 * Removes the tooltip from the DOM.
 */
function removeTooltip() {
	if (state.tooltip?.parentNode) {
		state.tooltip.parentNode.removeChild(state.tooltip)
	}
	state.tooltip = null
}

/**
 * Removes the document listeners of the feedback.
 */
function removeListeners() {
	if (typeof document === 'undefined') {
		return
	}
	if (state.dragOverListener) {
		document.removeEventListener('dragover', state.dragOverListener, true)
		state.dragOverListener = null
	}
	if (state.dragEndListener) {
		document.removeEventListener('dragend', state.dragEndListener)
		state.dragEndListener = null
	}
}

/**
 * Cancels the pending fallback reveal.
 */
function cancelFallbackTimer() {
	if (state.fallbackTimer !== null) {
		clearTimeout(state.fallbackTimer)
		state.fallbackTimer = null
	}
}

/**
 * Handles the end of a drag if no drop target claimed it.
 */
function handleDragEnd() {
	if (!state.active) {
		return
	}
	removeTooltip()
	removeListeners()
	if (state.claimed) {
		return
	}
	state.fallbackTimer = setTimeout(() => {
		state.fallbackTimer = null
		if (state.active && !state.claimed) {
			revealTaskDragItems()
		}
	}, 0)
}

/**
 * Shows the drag feedback for a group of selected tasks.
 *
 * @param {object} data The feedback data
 * @param {Array<HTMLElement>} data.elements The selected task items
 * @param {number} data.count The number of tasks being moved
 * @param {number} [data.x] The pointer x coordinate
 * @param {number} [data.y] The pointer y coordinate
 * @return {boolean} If the feedback was started
 */
export function beginTaskDragFeedback({ elements, count, x = 0, y = 0 }) {
	if (typeof document === 'undefined') {
		return false
	}
	clearTaskDragFeedback()
	const items = Array.isArray(elements) ? elements.filter(element => element) : []
	items.forEach(element => element.classList.add(TASK_DRAG_HIDDEN_CLASS))

	const tooltip = createTooltip(count)
	document.body.appendChild(tooltip)
	positionTooltip(tooltip, x, y)

	state = {
		...createEmptyState(),
		active: true,
		elements: items,
		tooltip,
	}
	state.dragOverListener = (event) => {
		if (isUsablePointer(event.clientX, event.clientY)) {
			positionTooltip(tooltip, event.clientX, event.clientY)
		}
	}
	state.dragEndListener = () => handleDragEnd()
	document.addEventListener('dragover', state.dragOverListener, true)
	document.addEventListener('dragend', state.dragEndListener)
	return true
}

/**
 * Marks the active drag as handled by a drop target.
 *
 * @return {boolean} If an active drag was claimed
 */
export function claimTaskDragDrop() {
	if (!state.active) {
		return false
	}
	state.claimed = true
	return true
}

/**
 * Returns whether a drop target already claimed the active drag.
 *
 * @return {boolean} If the drag was claimed
 */
export function isTaskDragDropClaimed() {
	return state.active && state.claimed
}

/**
 * Finds the rendered task items which belong to the given task uris.
 *
 * @param {Set<string>} uris The task uris
 * @return {Array<HTMLElement>} The task items
 */
function findTaskItems(uris) {
	if (uris.size === 0 || typeof document === 'undefined') {
		return []
	}
	const items = []
	document.querySelectorAll('.task-item').forEach(element => {
		if (uris.has(element.getAttribute('task-id'))) {
			items.push(element)
		}
	})
	return items
}

/**
 * Removes the hidden class of an element in the next frame, so it fades in.
 *
 * @param {HTMLElement} element The task item
 */
function scheduleFadeIn(element) {
	element.classList.add(TASK_DRAG_HIDDEN_CLASS)
	// Force a style flush, so removing the class triggers the opacity transition.
	element.getBoundingClientRect()
	const show = () => element.classList.remove(TASK_DRAG_HIDDEN_CLASS)
	if (typeof requestAnimationFrame === 'function') {
		requestAnimationFrame(show)
	} else {
		setTimeout(show, 0)
	}
}

/**
 * Ends the drag feedback and fades the moved task items back in.
 *
 * @param {Array<string>} [uris] The task uris which were moved
 * @return {boolean} If an active drag feedback was ended
 */
export function revealTaskDragItems(uris = []) {
	if (!state.active) {
		return false
	}
	cancelFallbackTimer()
	const hiddenElements = new Set(state.elements)
	state.elements.forEach(element => element.classList.remove(TASK_DRAG_HIDDEN_CLASS))

	const movedUris = new Set(Array.isArray(uris) ? uris : [])
	findTaskItems(movedUris).forEach(element => {
		if (!hiddenElements.has(element)) {
			scheduleFadeIn(element)
		}
	})

	removeTooltip()
	removeListeners()
	state = createEmptyState()
	return true
}

/**
 * Removes all drag feedback and restores the hidden task items.
 */
export function clearTaskDragFeedback() {
	if (typeof document !== 'undefined') {
		cancelFallbackTimer()
		removeTooltip()
		removeListeners()
	}
	state.elements.forEach(element => element.classList.remove(TASK_DRAG_HIDDEN_CLASS))
	state = createEmptyState()
}
