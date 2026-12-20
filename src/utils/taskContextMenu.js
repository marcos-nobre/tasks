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

import { isTaskBulkEditable } from './taskBulkActions.js'

/**
 * Returns the coordinates the context menu should open at.
 *
 * The position follows the pointer. Keyboard triggered context menus (e.g.
 * the context menu key or Shift+F10) report zero coordinates, so the menu is
 * anchored to the top left corner of the task row instead.
 *
 * @param {object} event The contextmenu event
 * @param {object|null} [fallbackRect] The bounding rect of the task row
 * @return {{ x: number, y: number }} The coordinates
 */
export function getContextMenuCoordinates(event, fallbackRect = null) {
	const clientX = Number(event?.clientX) || 0
	const clientY = Number(event?.clientY) || 0
	if (clientX !== 0 || clientY !== 0) {
		return { x: clientX, y: clientY }
	}
	if (fallbackRect) {
		return {
			x: Number(fallbackRect.left) || 0,
			y: Number(fallbackRect.top) || 0,
		}
	}
	return { x: 0, y: 0 }
}

/**
 * Clamps the context menu position so the menu stays inside the viewport.
 *
 * @param {object} data Destructuring object
 * @param {number} data.x The requested horizontal position
 * @param {number} data.y The requested vertical position
 * @param {number} [data.width] The width of the menu
 * @param {number} [data.height] The height of the menu
 * @param {number} data.viewportWidth The width of the viewport
 * @param {number} data.viewportHeight The height of the viewport
 * @param {number} [data.margin] The distance to keep from the viewport edges
 * @return {{ left: number, top: number }} The clamped position
 */
export function clampContextMenuPosition({
	x,
	y,
	width = 0,
	height = 0,
	viewportWidth,
	viewportHeight,
	margin = 8,
}) {
	const maxLeft = (Number(viewportWidth) || 0) - (Number(width) || 0) - margin
	const maxTop = (Number(viewportHeight) || 0) - (Number(height) || 0) - margin
	return {
		left: Math.max(margin, Math.min(Number(x) || 0, maxLeft)),
		top: Math.max(margin, Math.min(Number(y) || 0, maxTop)),
	}
}

/**
 * Checks whether the context menu has any option for the task.
 *
 * Tasks in read-only calendars and tasks which are not PUBLIC in calendars
 * shared with me cannot be edited, so their context menu would be empty.
 *
 * @param {object} task The task to check
 * @return {boolean} If the context menu should be shown
 */
export function hasContextMenuOptions(task) {
	return isTaskBulkEditable(task)
}

/**
 * Checks whether the bulk context menu has any option for the selection.
 *
 * Only tasks which can be edited are processed by the bulk actions, so a
 * selection of read-only tasks would have an empty context menu.
 *
 * @param {Array<object>} tasks The selected tasks
 * @return {boolean} If the context menu should be shown
 */
export function hasBulkContextMenuOptions(tasks) {
	return (Array.isArray(tasks) ? tasks : []).some(isTaskBulkEditable)
}
