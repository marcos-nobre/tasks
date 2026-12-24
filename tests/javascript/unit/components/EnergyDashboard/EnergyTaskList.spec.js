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
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

import EnergyTaskList from '../../../../../src/components/EnergyDashboard/EnergyTaskList.vue'
import { formatEnergy } from '../../../../../src/utils/energy.js'

import moment from '@nextcloud/moment'
import { RouterLinkStub, shallowMount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

const mountList = (props) => shallowMount(EnergyTaskList, {
	props,
	global: {
		stubs: {
			RouterLink: RouterLinkStub,
		},
	},
})

describe('EnergyDashboard/EnergyTaskList.vue', () => {
	it('links tasks with a route and renders the energy and meta', () => {
		const wrapper = mountList({
			items: [{
				key: 'task',
				summary: 'Write report',
				energy: 2.5,
				meta: 'Today',
				to: { name: 'calendarsTask', params: { calendarId: 'work', taskId: 'task.ics' } },
			}],
			emptyText: 'Empty',
		})
		const link = wrapper.findComponent(RouterLinkStub)
		expect(link.exists()).toBe(true)
		expect(link.props('to')).toEqual({
			name: 'calendarsTask',
			params: { calendarId: 'work', taskId: 'task.ics' },
		})
		expect(wrapper.text()).toContain('Write report')
		expect(wrapper.text()).toContain(`${formatEnergy(2.5)} points`)
		expect(wrapper.text()).toContain('Today')
	})

	it('renders unrated items without an energy label and without a link', () => {
		const wrapper = mountList({
			items: [{ key: 'unrated', summary: 'Unrated task', energy: null, meta: 'No rating', to: null }],
		})
		expect(wrapper.findComponent(RouterLinkStub).exists()).toBe(false)
		expect(wrapper.find('.energy-task-list__summary').text()).toBe('Unrated task')
		expect(wrapper.find('.energy-task-list__energy').exists()).toBe(false)
		expect(wrapper.text()).toContain('No rating')
	})

	it('shows the empty text when there are no items', () => {
		const wrapper = mountList({ items: [], emptyText: 'No tasks completed today' })
		expect(wrapper.find('.energy-task-list').exists()).toBe(false)
		expect(wrapper.find('.energy-task-list__empty').text()).toBe('No tasks completed today')
	})

	it('renders the reschedule button with a tooltip for open dated tasks', async () => {
		const task = {
			completed: false,
			class: 'PUBLIC',
			calendar: {},
			startMoment: moment.invalid(),
			dueMoment: moment('2019-01-02T09:30:00'),
		}
		const item = { key: 'timed', summary: 'Timed task', energy: 2, meta: null, to: null, task }
		const wrapper = mountList({ items: [item] })
		const button = wrapper.find('.energy-task-list__reschedule')
		expect(button.exists()).toBe(true)
		expect(button.attributes('aria-label')).toBe('Change task date')
		expect(button.attributes('data-tooltip')).toBe('Change task date')

		await button.trigger('click')
		expect(wrapper.emitted('reschedule')).toHaveLength(1)
		expect(wrapper.emitted('reschedule')[0][0]).toMatchObject({ key: 'timed', summary: 'Timed task' })
	})

	it('hides the reschedule button for completed, read-only or undated tasks', () => {
		const base = {
			completed: false,
			class: 'PUBLIC',
			calendar: {},
			startMoment: moment.invalid(),
			dueMoment: moment('2019-01-02T09:30:00'),
		}
		const wrapper = mountList({
			items: [
				{ key: 'done', summary: 'Done', energy: 1, meta: null, to: null, task: { ...base, completed: true } },
				{ key: 'readonly', summary: 'Read only', energy: 1, meta: null, to: null, task: { ...base, calendar: { readOnly: true } } },
				{ key: 'undated', summary: 'Undated', energy: 1, meta: null, to: null, task: { ...base, dueMoment: moment.invalid() } },
			],
		})
		expect(wrapper.find('.energy-task-list__reschedule').exists()).toBe(false)
	})

	it('renders an optional row icon with its tone', () => {
		const wrapper = mountList({
			items: [{ key: 'done', summary: 'Done task', energy: 2, meta: null, to: null }],
			icon: { template: '<span class="row-icon" />' },
			iconTone: 'success',
		})
		const icon = wrapper.find('.energy-task-list__icon')
		expect(icon.exists()).toBe(true)
		expect(icon.classes()).toContain('energy-task-list__icon--success')
		expect(icon.attributes('aria-hidden')).toBe('true')
	})
})
