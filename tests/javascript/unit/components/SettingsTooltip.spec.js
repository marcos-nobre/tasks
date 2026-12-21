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
 * along with this program. If not, see <http://www.gnu.org/licenses/>.
 *
 */

import SettingsTooltip from '../../../../src/components/SettingsTooltip.vue'

import NcPopover from '@nextcloud/vue/components/NcPopover'
import { shallowMount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

describe('SettingsTooltip.vue', () => {
	it('renders the description inside a hover and focus popover', () => {
		const description = 'Explains what the setting does'
		const wrapper = shallowMount(SettingsTooltip, {
			props: { description },
			global: { renderStubDefaultSlot: true },
		})

		expect(wrapper.findComponent(NcPopover).exists()).toBe(true)
		expect(wrapper.text()).toContain(description)
		wrapper.unmount()
	})
})
