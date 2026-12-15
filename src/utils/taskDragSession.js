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

/**
 * Holds the state of the current drag operation. This is intentionally a
 * plain (non-reactive) singleton, because only one drag can happen at a time
 * and the target TaskDragContainer needs to access the source selection.
 */
let session = createEmptySession()

/**
 * Creates an empty drag session.
 *
 * @return {object} The empty session
 */
function createEmptySession() {
	return {
		active: false,
		sourceId: null,
		sourceVm: null,
		tasks: [],
		draggedKey: null,
		draggedUri: null,
	}
}

/**
 * Sets the active drag session.
 *
 * @param {object} data The session data
 */
export function setDragSession(data) {
	session = {
		...createEmptySession(),
		...data,
		active: true,
	}
}

/**
 * Returns the active drag session.
 *
 * @return {object} The drag session
 */
export function getDragSession() {
	return session
}

/**
 * Clears the active drag session.
 */
export function clearDragSession() {
	session = createEmptySession()
}
