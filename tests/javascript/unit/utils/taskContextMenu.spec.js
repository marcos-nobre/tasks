/**
 * @license AGPL-3.0-or-later
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as
 * published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 *
 */

import {
	clampContextMenuPosition,
	getContextMenuCoordinates,
	hasBulkContextMenuOptions,
	hasContextMenuOptions,
} from '../../../../src/utils/taskContextMenu.js'

import { describe, expect, it } from 'vitest'

describe('utils/taskContextMenu.js', () => {
	'use strict'

	describe('getContextMenuCoordinates', () => {
		it('uses the pointer coordinates of the event', () => {
			expect(getContextMenuCoordinates({ clientX: 40, clientY: 60 })).toEqual({ x: 40, y: 60 })
		})

		it('anchors keyboard triggered menus to the task row', () => {
			expect(getContextMenuCoordinates(
				{ clientX: 0, clientY: 0 },
				{ left: 12, top: 34 },
			)).toEqual({ x: 12, y: 34 })
		})

		it('falls back to the origin without a task row', () => {
			expect(getContextMenuCoordinates({ clientX: 0, clientY: 0 })).toEqual({ x: 0, y: 0 })
			expect(getContextMenuCoordinates({})).toEqual({ x: 0, y: 0 })
		})
	})

	describe('clampContextMenuPosition', () => {
		it('keeps the position when the menu fits into the viewport', () => {
			expect(clampContextMenuPosition({
				x: 100,
				y: 50,
				width: 200,
				height: 150,
				viewportWidth: 1024,
				viewportHeight: 768,
			})).toEqual({ left: 100, top: 50 })
		})

		it('moves the menu up and left when it would overflow the viewport', () => {
			expect(clampContextMenuPosition({
				x: 1000,
				y: 700,
				width: 200,
				height: 150,
				viewportWidth: 1024,
				viewportHeight: 768,
			})).toEqual({ left: 816, top: 610 })
		})

		it('keeps the menu inside the viewport with a custom margin', () => {
			expect(clampContextMenuPosition({
				x: 2,
				y: 2,
				width: 200,
				height: 150,
				viewportWidth: 1024,
				viewportHeight: 768,
				margin: 16,
			})).toEqual({ left: 16, top: 16 })
		})

		it('keeps the margin when the menu is larger than the viewport', () => {
			expect(clampContextMenuPosition({
				x: 100,
				y: 100,
				width: 500,
				height: 500,
				viewportWidth: 320,
				viewportHeight: 300,
			})).toEqual({ left: 8, top: 8 })
		})
	})

	describe('hasContextMenuOptions', () => {
		const createTask = ({
			readOnly = false,
			isSharedWithMe = false,
			class: taskClass = 'PUBLIC',
		} = {}) => ({
			calendar: { readOnly, isSharedWithMe },
			class: taskClass,
		})

		it('offers the options for tasks of writable calendars', () => {
			expect(hasContextMenuOptions(createTask())).toBe(true)
		})

		it('offers no options for tasks of read-only calendars', () => {
			expect(hasContextMenuOptions(createTask({ readOnly: true }))).toBe(false)
		})

		it('offers no options for private tasks in shared calendars', () => {
			expect(hasContextMenuOptions(createTask({
				isSharedWithMe: true,
				class: 'PRIVATE',
			}))).toBe(false)
		})

		it('offers the options for public tasks in shared calendars', () => {
			expect(hasContextMenuOptions(createTask({
				isSharedWithMe: true,
				class: 'PUBLIC',
			}))).toBe(true)
		})

		it('offers no options without a task', () => {
			expect(hasContextMenuOptions(null)).toBe(false)
		})
	})

	describe('hasBulkContextMenuOptions', () => {
		const createTask = ({
			readOnly = false,
			isSharedWithMe = false,
			class: taskClass = 'PUBLIC',
		} = {}) => ({
			calendar: { readOnly, isSharedWithMe },
			class: taskClass,
		})

		it('offers the options when at least one selected task is editable', () => {
			expect(hasBulkContextMenuOptions([
				createTask({ readOnly: true }),
				createTask(),
			])).toBe(true)
		})

		it('offers no options for read-only selections', () => {
			expect(hasBulkContextMenuOptions([
				createTask({ readOnly: true }),
				createTask({ readOnly: true }),
			])).toBe(false)
		})

		it('offers no options for private tasks in shared calendars', () => {
			expect(hasBulkContextMenuOptions([
				createTask({ isSharedWithMe: true, class: 'PRIVATE' }),
			])).toBe(false)
		})

		it('offers no options for empty or missing selections', () => {
			expect(hasBulkContextMenuOptions([])).toBe(false)
			expect(hasBulkContextMenuOptions(null)).toBe(false)
			expect(hasBulkContextMenuOptions(undefined)).toBe(false)
		})
	})
})
