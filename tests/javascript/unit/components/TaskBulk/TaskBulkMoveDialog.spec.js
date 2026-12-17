import TaskBulkMoveDialog from '../../../../../src/components/TaskBulk/TaskBulkMoveDialog.vue'

import { shallowMount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

const stubs = {
	NcDialog: { template: '<div><slot /><slot name="actions" /></div>' },
	NcButton: {
		props: ['disabled'],
		emits: ['click'],
		template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
	},
}

const calendars = [
	{ id: 'calendar-1', url: 'calendar-1', displayName: 'Calendar 1', color: '#123456', owner: 'user', isSharedWithMe: false },
	{ id: 'calendar-2', url: 'calendar-2', displayName: 'Calendar 2', color: '#654321', owner: 'user', isSharedWithMe: false },
]

const mountDialog = (props = {}) => shallowMount(TaskBulkMoveDialog, {
	props: { calendars, ...props },
	global: { stubs },
})

describe('TaskBulkMoveDialog.vue', () => {
	'use strict'

	it('emits the selected target calendar', () => {
		const wrapper = mountDialog()
		wrapper.vm.setCalendar(calendars[1])
		wrapper.vm.apply()

		expect(wrapper.emitted('apply')).toHaveLength(1)
		expect(wrapper.emitted('apply')[0][0]).toEqual(calendars[1])
	})

	it('does not emit without a selected calendar', () => {
		const wrapper = mountDialog()
		wrapper.vm.apply()
		expect(wrapper.emitted('apply')).toBeUndefined()
	})

	it('shows an empty state when there is no writable list', () => {
		const wrapper = mountDialog({ calendars: [] })
		expect(wrapper.find('.task-bulk-move__empty').exists()).toBe(true)
		expect(wrapper.find('nc-select-stub').exists()).toBe(false)
	})

	it('emits close and applies from the action buttons', async () => {
		const wrapper = mountDialog()
		const buttons = wrapper.findAll('button')
		expect(buttons).toHaveLength(2)
		expect(buttons[1].attributes('disabled')).toBeDefined()

		await buttons[0].trigger('click')
		expect(wrapper.emitted('close')).toHaveLength(1)

		wrapper.vm.setCalendar(calendars[0])
		await wrapper.vm.$nextTick()
		expect(wrapper.findAll('button')[1].attributes('disabled')).toBeUndefined()
		await wrapper.findAll('button')[1].trigger('click')
		expect(wrapper.emitted('apply')).toHaveLength(1)
	})
})
