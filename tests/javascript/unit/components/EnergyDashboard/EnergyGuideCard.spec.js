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

import EnergyGuideCard from '../../../../../src/components/EnergyDashboard/EnergyGuideCard.vue'
import EnergyWidgetCard from '../../../../../src/components/EnergyDashboard/EnergyWidgetCard.vue'

import { shallowMount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

const mountGuide = () => shallowMount(EnergyGuideCard, {
	global: {
		renderStubDefaultSlot: true,
	},
})

describe('EnergyDashboard/EnergyGuideCard.vue', () => {
	it('renders the guide widget header', () => {
		const wrapper = mountGuide()
		const widget = wrapper.findComponent(EnergyWidgetCard)
		expect(widget.exists()).toBe(true)
		expect(widget.props('title')).toBe('How energy works')
		expect(widget.props('icon')).toBeDefined()
		expect(widget.props('subtitle')).toContain('effort score')
	})

	it('lists the five duration and five complexity levels with numbered badges', () => {
		const wrapper = mountGuide()
		expect(wrapper.findAll('.energy-guide__scale')).toHaveLength(2)
		expect(wrapper.findAll('.energy-guide__scale-title').map(item => item.text())).toEqual(['Duration', 'Complexity'])
		expect(wrapper.findAll('.energy-guide__level-label').map(item => item.text())).toEqual([
			'Up to 15 min',
			'16–30 min',
			'31–60 min',
			'61–120 min',
			'More than 120 min',
			'Routine',
			'Simple',
			'Focused',
			'Deep analysis or creation',
			'New deep work',
		])
		expect(wrapper.findAll('.energy-guide__badge').map(item => item.text())).toEqual([
			'1', '2', '3', '4', '5', '1', '2', '3', '4', '5',
		])
		expect(wrapper.text()).toContain('~150–180 min · large project (split into subtasks)')
		expect(wrapper.text()).toContain('High uncertainty, novel problem')
	})

	it('shows the formula, limits and subtask rule with icons', () => {
		const wrapper = mountGuide()
		expect(wrapper.findAll('.energy-guide__fact')).toHaveLength(3)
		expect(wrapper.findAll('.energy-guide__fact-icon')).toHaveLength(3)
		expect(wrapper.text()).toContain('Energy = (duration + complexity) ÷ 2, from 1 to 5 points per task.')
		expect(wrapper.text()).toContain('Default limit: 15 points. Healthy band: 60–100% of the limit (9–15 points with the default limit).')
		expect(wrapper.text()).toContain('80% of the limit over five days (60 points with the default limit).')
		expect(wrapper.find('.energy-guide__note').exists()).toBe(true)
		expect(wrapper.find('.energy-guide__note-icon').exists()).toBe(true)
		expect(wrapper.text()).toContain('A rated parent task represents its whole subtree; an unrated parent counts the sum of its subtasks once.')
	})
})
