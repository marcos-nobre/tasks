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

export const TASK_SELECTION_MIME = 'application/x-tasks-selection'

/**
 * Updates the task selection according to the click modifiers.
 *
 * @param {object} data Destructuring object
 * @param {Array<string>} data.visibleKeys The keys of the tasks currently visible, in display order
 * @param {Array<string>} data.selectedKeys The currently selected task keys
 * @param {string|null} data.anchorKey The key of the selection anchor
 * @param {string} data.clickedKey The key of the clicked task
 * @param {'replace'|'toggle'|'range'} data.mode The selection mode
 * @param {boolean} [data.additive] Whether a range selection should be added to the current selection
 * @return {{ selectedKeys: Array<string>, anchorKey: string|null }}
 */
export function updateSelection({
	visibleKeys,
	selectedKeys,
	anchorKey,
	clickedKey,
	mode,
	additive = false,
}) {
	if (!clickedKey) {
		return { selectedKeys: [...selectedKeys], anchorKey }
	}

	switch (mode) {
	case 'toggle': {
		const nextSelection = selectedKeys.includes(clickedKey)
			? selectedKeys.filter(key => key !== clickedKey)
			: [...selectedKeys, clickedKey]
		return { selectedKeys: nextSelection, anchorKey: clickedKey }
	}
	case 'range': {
		const anchorIndex = visibleKeys.indexOf(anchorKey)
		const clickedIndex = visibleKeys.indexOf(clickedKey)
		if (anchorIndex === -1 || clickedIndex === -1) {
			return { selectedKeys: [clickedKey], anchorKey: clickedKey }
		}
		const start = Math.min(anchorIndex, clickedIndex)
		const end = Math.max(anchorIndex, clickedIndex)
		const rangeKeys = visibleKeys.slice(start, end + 1)
		if (additive) {
			return { selectedKeys: [...new Set([...selectedKeys, ...rangeKeys])], anchorKey }
		}
		return { selectedKeys: rangeKeys, anchorKey }
	}
	case 'replace':
	default:
		return { selectedKeys: [clickedKey], anchorKey: clickedKey }
	}
}

/**
 * Returns the task uris which are part of a drag event.
 *
 * It prefers the multi-selection payload set by TaskBody and falls back
 * to the single `text/uri` entry set for single task drags.
 *
 * @param {DataTransfer|null} dataTransfer The dataTransfer object of the drag event
 * @return {Array<string>} The dragged task uris
 */
export function getDraggedTaskUris(dataTransfer) {
	if (!dataTransfer) {
		return []
	}
	const selection = dataTransfer.getData(TASK_SELECTION_MIME)
	if (selection) {
		try {
			const uris = JSON.parse(selection)
			if (Array.isArray(uris)) {
				const validUris = uris.filter(uri => typeof uri === 'string' && uri !== '')
				if (validUris.length) {
					return validUris
				}
			}
		} catch {
			// Ignore malformed selection data and fall back to the single task uri.
		}
	}
	const uri = dataTransfer.getData('text/uri')
	return uri ? [uri] : []
}
